import "server-only";
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "./supabaseAdmin";
import type { LeaderRow, QuizCategory, QuizPhase, QuizState, ReviewItem } from "./quizTypes";

/**
 * The live quiz at galileeindia.com/games.
 *
 * A Superadmin creates a game (a copy of N random questions, options
 * shuffled) and gets a 6-digit code. Players join with the code and a name,
 * then their screens poll /api/games/<code> about once a second. Timing is
 * decided on the server: each question opens READY_MS after the host moves
 * on, and closes after the game's seconds per question, or as soon as every
 * player has answered. Each right answer scores 1 point; players with equal
 * points are ranked by total time taken (see standings).
 */

export const READY_MS = 3000;
export const MAX_PLAYERS = 300;
const CACHE_MS = 700;

export interface GameQuestion {
  question: string;
  options: string[];
  correct: number;
  category: QuizCategory;
  reference: string | null;
  /** Telugu, in the same option order as `options`. Absent in games made before Telugu was added. */
  question_te?: string | null;
  options_te?: string[] | null;
}

export interface GameRow {
  id: string;
  join_code: string;
  title: string;
  questions: GameQuestion[];
  seconds_per_question: number;
  status: "lobby" | "live" | "finished";
  current_index: number;
  question_started_at: string | null;
  created_at: string;
  finished_at: string | null;
}

interface PlayerRow {
  id: string;
  name: string;
  joined_at: string;
}

interface AnswerRow {
  player_id: string;
  question_index: number;
  choice: number;
  correct: boolean;
  points: number;
  answer_ms: number;
}

interface Snapshot {
  game: GameRow;
  players: PlayerRow[];
  answers: AnswerRow[];
}

export class QuizError extends Error {}

const GAME_COLUMNS =
  "id, join_code, title, questions, seconds_per_question, status, current_index, question_started_at, created_at, finished_at";

export function normalizeCode(value: unknown) {
  const code = String(value ?? "").replace(/\D/g, "");
  return code.length === 6 ? code : null;
}

// ---------- reading ----------

// Every player polls, so the game, players and answers are read at most once
// per CACHE_MS per server instance and shared by all requests.
const cache = new Map<string, { at: number; snapshot: Promise<Snapshot | null> }>();

async function readSnapshot(by: { code: string } | { id: string }): Promise<Snapshot | null> {
  let query = supabaseAdmin.from("quiz_games").select(GAME_COLUMNS);
  query = "code" in by ? query.eq("join_code", by.code).neq("status", "finished") : query.eq("id", by.id);
  let { data: game, error } = await query.maybeSingle<GameRow>();
  if (error) throw error;
  // A finished game keeps its code until another game reuses it, so players
  // can still see the final results.
  if (!game && "code" in by) {
    ({ data: game, error } = await supabaseAdmin
      .from("quiz_games")
      .select(GAME_COLUMNS)
      .eq("join_code", by.code)
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle<GameRow>());
    if (error) throw error;
  }
  if (!game) return null;

  const [players, answers] = await Promise.all([
    supabaseAdmin.from("quiz_players").select("id, name, joined_at").eq("game_id", game.id).order("joined_at"),
    supabaseAdmin
      .from("quiz_answers")
      .select("player_id, question_index, choice, correct, points, answer_ms")
      .eq("game_id", game.id),
  ]);
  if (players.error) throw players.error;
  if (answers.error) throw answers.error;
  return { game, players: players.data as PlayerRow[], answers: answers.data as AnswerRow[] };
}

function snapshotOf(by: { code: string } | { id: string }, fresh = false) {
  const key = "code" in by ? `c:${by.code}` : `i:${by.id}`;
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.snapshot;
  const snapshot = readSnapshot(by);
  cache.set(key, { at: Date.now(), snapshot });
  snapshot.catch(() => cache.delete(key));
  if (cache.size > 200) for (const [k, v] of cache) if (Date.now() - v.at > 60_000) cache.delete(k);
  return snapshot;
}

function forget(game: Pick<GameRow, "id" | "join_code">) {
  cache.delete(`c:${game.join_code}`);
  cache.delete(`i:${game.id}`);
}

function timing(game: GameRow) {
  if (game.status !== "live" || !game.question_started_at) return { startsAt: null, endsAt: null };
  const startsAt = Date.parse(game.question_started_at);
  return { startsAt, endsAt: startsAt + game.seconds_per_question * 1000 };
}

function phaseOf(snapshot: Snapshot, now: number): QuizPhase {
  const { game, players, answers } = snapshot;
  if (game.status === "lobby") return "lobby";
  if (game.status === "finished") return "finished";
  const { startsAt, endsAt } = timing(game);
  if (startsAt === null || endsAt === null) return "lobby";
  if (now < startsAt) return "ready";
  const answered = answers.filter((a) => a.question_index === game.current_index).length;
  if (now < endsAt && !(players.length > 0 && answered >= players.length)) return "question";
  return "reveal";
}

/**
 * 1 point per right answer. Equal points are decided by total time: the
 * seconds taken on every question shown so far, right or wrong, with a
 * question not answered counting as the full time allowed (so skipping
 * never helps). Still equal: whoever joined first.
 */
function standings(snapshot: Snapshot, now: number) {
  const { game } = snapshot;
  const limitMs = game.seconds_per_question * 1000;
  const { startsAt } = timing(game);
  // Questions players have seen: all before the current one, plus the
  // current one once it has opened (or once the game is over).
  const currentShown = game.status === "finished" || (startsAt !== null && now >= startsAt);
  const shown = game.current_index < 0 ? 0 : game.current_index + (currentShown ? 1 : 0);

  const totals = new Map(snapshot.players.map((p) => [p.id, { ...p, score: 0, correct: 0, ms: 0, answered: 0 }]));
  for (const a of snapshot.answers) {
    const t = totals.get(a.player_id);
    if (!t || a.question_index >= shown) continue;
    t.answered += 1;
    t.ms += Math.min(a.answer_ms, limitMs);
    if (a.correct) {
      t.score += 1;
      t.correct += 1;
    }
  }
  for (const t of totals.values()) t.ms += (shown - t.answered) * limitMs;
  return [...totals.values()].sort((a, b) => b.score - a.score || a.ms - b.ms || a.joined_at.localeCompare(b.joined_at));
}

/** What a player (by id) or the host sees right now. */
export async function quizState(
  by: { code: string } | { id: string },
  viewer: { playerId: string | null } | "host",
): Promise<QuizState | null> {
  const snapshot = await snapshotOf(by);
  if (!snapshot) return null;
  const now = Date.now();
  const { game, players, answers } = snapshot;
  const phase = phaseOf(snapshot, now);
  const { startsAt, endsAt } = timing(game);
  const q = game.current_index >= 0 ? game.questions[game.current_index] : undefined;
  const current = answers.filter((a) => a.question_index === game.current_index);
  const finished = phase === "finished";
  const showQuestion = !!q && (phase === "question" || phase === "reveal" || (viewer === "host" && phase === "ready"));
  const ranked = standings(snapshot, now);
  const toRow = (p: (typeof ranked)[number]): LeaderRow => ({ name: p.name, score: p.score, correct: p.correct, seconds: p.ms / 1000 });

  let me: QuizState["me"] = null;
  if (viewer !== "host" && viewer.playerId) {
    const rank = ranked.findIndex((p) => p.id === viewer.playerId);
    if (rank >= 0) {
      const mine = current.find((a) => a.player_id === viewer.playerId);
      me = {
        name: ranked[rank].name,
        score: finished ? ranked[rank].score : null,
        seconds: finished ? ranked[rank].ms / 1000 : null,
        rank: finished ? rank + 1 : null,
        choice: mine?.choice ?? null,
      };
    }
  }

  // The answer key, once the game is over: every question that was played.
  let review: ReviewItem[] | null = null;
  if (finished && game.current_index >= 0) {
    const playerId = viewer === "host" ? null : viewer.playerId;
    review = game.questions.slice(0, game.current_index + 1).map((gq, i) => {
      const here = answers.filter((a) => a.question_index === i);
      const item: ReviewItem = {
        text: gq.question,
        textTe: gq.question_te ?? null,
        right: gq.options[gq.correct],
        rightTe: gq.options_te?.[gq.correct] ?? null,
        reference: gq.reference,
      };
      if (viewer === "host") {
        item.rightCount = here.filter((a) => a.correct).length;
        item.answered = here.length;
      } else {
        const mine = here.find((a) => a.player_id === playerId);
        item.mine = mine
          ? { answer: gq.options[mine.choice], answerTe: gq.options_te?.[mine.choice] ?? null, correct: mine.correct }
          : null;
      }
      return item;
    });
  }

  return {
    now,
    code: game.join_code,
    title: game.title,
    phase,
    index: game.current_index,
    total: game.questions.length,
    seconds: game.seconds_per_question,
    startsAt,
    endsAt,
    playerCount: players.length,
    answeredCount: current.length,
    players: (viewer === "host" ? players : players.slice(-30)).map((p) => p.name),
    question: showQuestion
      ? {
          text: q.question,
          textTe: q.question_te ?? null,
          options: q.options,
          optionsTe: q.options_te?.length === 4 ? q.options_te : null,
          category: q.category,
        }
      : null,
    leaderboard: finished ? ranked.slice(0, viewer === "host" ? 50 : 10).map(toRow) : null,
    review,
    me,
  };
}

// ---------- players ----------

export async function joinGame(code: string, rawName: unknown) {
  const name = String(rawName ?? "").replace(/\s+/g, " ").trim();
  if (!name) throw new QuizError("Please enter your name.");
  if (name.length > 24) throw new QuizError("Please keep your name to 24 characters.");

  const snapshot = await snapshotOf({ code }, true);
  if (!snapshot || snapshot.game.status === "finished") throw new QuizError("No game is open with that code.");
  if (snapshot.players.length >= MAX_PLAYERS) throw new QuizError("This game is full.");

  const token = randomBytes(18).toString("base64url");
  const { data, error } = await supabaseAdmin
    .from("quiz_players")
    .insert({ game_id: snapshot.game.id, name, token })
    .select("id")
    .single<{ id: string }>();
  if (error?.code === "23505") throw new QuizError("Someone in this game already has that name. Add an initial or surname.");
  if (error) throw error;
  forget(snapshot.game);
  return { playerId: data.id, token, name };
}

export async function submitAnswer(code: string, playerId: unknown, token: unknown, index: unknown, choice: unknown) {
  if (typeof playerId !== "string" || typeof token !== "string") throw new QuizError("Please join the game again.");
  if (!Number.isInteger(choice) || (choice as number) < 0 || (choice as number) > 3) throw new QuizError("Pick an answer.");

  const snapshot = await snapshotOf({ code }, true);
  if (!snapshot) throw new QuizError("No game is open with that code.");
  const { game } = snapshot;
  const now = Date.now();
  if (phaseOf(snapshot, now) !== "question" || index !== game.current_index) throw new QuizError("Time's up for that question.");

  const { data: player, error } = await supabaseAdmin
    .from("quiz_players")
    .select("id, token")
    .eq("id", playerId)
    .eq("game_id", game.id)
    .maybeSingle<{ id: string; token: string }>();
  if (error) throw error;
  if (!player || !sameToken(player.token, token)) throw new QuizError("Please join the game again.");

  const q = game.questions[game.current_index];
  const { startsAt } = timing(game);
  const limitMs = game.seconds_per_question * 1000;
  const answerMs = Math.max(0, Math.min(limitMs, now - (startsAt ?? now)));
  const correct = choice === q.correct;
  const points = correct ? 1 : 0;

  const insert = await supabaseAdmin.from("quiz_answers").insert({
    player_id: player.id,
    question_index: game.current_index,
    game_id: game.id,
    choice,
    correct,
    points,
    answer_ms: answerMs,
  });
  if (insert.error?.code === "23505") throw new QuizError("You've already answered this one.");
  if (insert.error) throw insert.error;
  forget(game);
}

function sameToken(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---------- host ----------

function shuffle<T>(items: T[]) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function createGame(input: {
  title: string;
  /** A category name, or null for questions from every category. */
  category: QuizCategory | null;
  count: number;
  seconds: number;
  hostUuid: string;
}) {
  let query = supabaseAdmin.from("quiz_questions").select("question, options, correct, category, reference, question_te, options_te")
    .eq("active", true);
  if (input.category) query = query.eq("category", input.category);
  const { data, error } = await query;
  if (error) throw error;
  const bank = (data ?? []) as GameQuestion[];
  if (!bank.length) throw new QuizError("There are no active questions in that category yet.");

  const questions = shuffle(bank)
    .slice(0, input.count)
    .map((q) => {
      const order = shuffle([0, 1, 2, 3]);
      return {
        ...q,
        options: order.map((i) => q.options[i]),
        options_te: q.options_te?.length === 4 ? order.map((i) => q.options_te![i]) : null,
        correct: order.indexOf(q.correct),
      };
    });

  for (let attempt = 0; attempt < 8; attempt++) {
    const join_code = String(randomInt(100000, 1000000));
    const { data: game, error: insertError } = await supabaseAdmin
      .from("quiz_games")
      .insert({
        join_code,
        title: input.title,
        questions,
        seconds_per_question: input.seconds,
        host_uuid: input.hostUuid,
      })
      .select("id")
      .single<{ id: string }>();
    if (insertError?.code === "23505") continue; // code in use by an open game
    if (insertError) throw insertError;
    return game.id;
  }
  throw new QuizError("Couldn't find a free game code. Please try again.");
}

async function loadGame(id: string) {
  const { data, error } = await supabaseAdmin.from("quiz_games").select(GAME_COLUMNS).eq("id", id).maybeSingle<GameRow>();
  if (error) throw error;
  if (!data) throw new QuizError("That game no longer exists.");
  return data;
}

/**
 * Start the game, or go on to the next question, or (after the last one) to
 * the final results. `fromIndex` is the question the host was looking at,
 * so a double click can't skip a question.
 */
export async function advanceGame(id: string, fromIndex: number) {
  const game = await loadGame(id);
  if (game.status === "finished" || game.current_index !== fromIndex) return;
  const next = game.current_index + 1;
  const update =
    next < game.questions.length
      ? { status: "live", current_index: next, question_started_at: new Date(Date.now() + READY_MS).toISOString() }
      : { status: "finished", finished_at: new Date().toISOString() };
  const { error } = await supabaseAdmin.from("quiz_games").update(update).eq("id", id).eq("current_index", fromIndex);
  if (error) throw error;
  forget(game);
}

/** Close the current question now instead of waiting for the timer. */
export async function closeQuestion(id: string, index: number) {
  const game = await loadGame(id);
  if (game.status !== "live" || game.current_index !== index) return;
  const closedStart = new Date(Date.now() - game.seconds_per_question * 1000).toISOString();
  const { error } = await supabaseAdmin
    .from("quiz_games")
    .update({ question_started_at: closedStart })
    .eq("id", id)
    .eq("current_index", index);
  if (error) throw error;
  forget(game);
}

export async function finishGame(id: string) {
  const game = await loadGame(id);
  if (game.status === "finished") return;
  const { error } = await supabaseAdmin
    .from("quiz_games")
    .update({ status: "finished", finished_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
  forget(game);
}

export async function deleteGame(id: string) {
  const game = await loadGame(id);
  const { error } = await supabaseAdmin.from("quiz_games").delete().eq("id", id);
  if (error) throw error;
  forget(game);
}

export async function listGames() {
  const { data, error } = await supabaseAdmin
    .from("quiz_games")
    .select("id, join_code, title, status, current_index, questions, created_at, finished_at, quiz_players(count)")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data ?? []).map((g) => ({
    id: g.id as string,
    code: g.join_code as string,
    title: g.title as string,
    status: g.status as GameRow["status"],
    index: g.current_index as number,
    total: (g.questions as unknown[]).length,
    createdAt: g.created_at as string,
    players: ((g.quiz_players as { count: number }[] | null)?.[0]?.count ?? 0) as number,
  }));
}
