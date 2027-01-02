import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getPuzzleById } from "@/data/biblePuzzles";

/*
 * Puzzle contest report: for the puzzles chosen, the winner is whoever
 * finishes all of them with the lowest total, using each person's best
 * (fastest) time on each puzzle.
 */

export interface ContestPuzzle {
  id: string;
  number: string;
  title: string;
}

export interface ContestEntry {
  name: string;
  /** Best time in ms per puzzle id; missing = not finished. */
  best: Record<string, number>;
  done: number;
  totalMs: number;
  /** When they first had every chosen puzzle completed (used as the tie-break). */
  finishedAt: string;
  /** When they last played any of the chosen puzzles (their most recent attempt). */
  lastAttemptAt: string;
}

export interface ContestResult {
  puzzles: ContestPuzzle[];
  finishers: ContestEntry[];
  unfinished: ContestEntry[];
  players: number;
}

/** "Sam Oguri", "sam  oguri", "R. Kumari" / "R.kumari": same person. Ignores capitals, spaces, dots and commas. */
export const nameKey = (name: string) => name.toLowerCase().replace(/[\s.,]+/g, "");

interface ScoreRow {
  puzzle_id: string;
  player_name: string;
  time_taken_ms: number;
  created_at: string;
}

async function fetchScores(puzzleIds: string[], fromIso: string | null, toIso: string | null) {
  const rows: ScoreRow[] = [];
  const PAGE = 1000;
  for (let start = 0; ; start += PAGE) {
    let query = supabaseAdmin
      .from("bible_puzzle_scores")
      .select("puzzle_id, player_name, time_taken_ms, created_at")
      .in("puzzle_id", puzzleIds)
      .order("created_at", { ascending: true })
      .range(start, start + PAGE - 1);
    if (fromIso) query = query.gte("created_at", fromIso);
    if (toIso) query = query.lte("created_at", toIso);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...((data ?? []) as ScoreRow[]));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function contestResult(puzzleIds: string[], fromIso: string | null, toIso: string | null): Promise<ContestResult> {
  const ids = [...new Set(puzzleIds)];
  const scores = await fetchScores(ids, fromIso, toIso);

  const people = new Map<string, { spellings: Map<string, number>; best: Record<string, number>; firstDone: Record<string, string>; last: string }>();
  for (const s of scores) {
    if (!(s.time_taken_ms > 0)) continue;
    const key = nameKey(s.player_name);
    if (!key) continue;
    let p = people.get(key);
    if (!p) people.set(key, (p = { spellings: new Map(), best: {}, firstDone: {}, last: "" }));
    const spelled = s.player_name.replace(/\s+/g, " ").trim();
    p.spellings.set(spelled, (p.spellings.get(spelled) ?? 0) + 1);
    if (p.best[s.puzzle_id] === undefined || s.time_taken_ms < p.best[s.puzzle_id]) p.best[s.puzzle_id] = s.time_taken_ms;
    p.firstDone[s.puzzle_id] ??= s.created_at;
    if (s.created_at > p.last) p.last = s.created_at;
  }

  const entries: ContestEntry[] = [...people.values()].map((p) => {
    const done = ids.filter((id) => p.best[id] !== undefined);
    return {
      // The spelling they used most often.
      name: [...p.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0],
      best: p.best,
      done: done.length,
      totalMs: done.reduce((sum, id) => sum + p.best[id], 0),
      finishedAt: done.map((id) => p.firstDone[id]).sort().at(-1) ?? "",
      lastAttemptAt: p.last,
    };
  });

  return {
    puzzles: ids.map((id) => {
      const puzzle = getPuzzleById(id);
      return { id, number: puzzle?.number ?? `#${id}`, title: puzzle?.title ?? "" };
    }),
    finishers: entries
      .filter((e) => e.done === ids.length)
      .sort((a, b) => a.totalMs - b.totalMs || a.finishedAt.localeCompare(b.finishedAt)),
    unfinished: entries
      .filter((e) => e.done < ids.length)
      .sort((a, b) => b.done - a.done || a.name.localeCompare(b.name)),
    players: entries.length,
  };
}

/** 83456 → "1:23.5"; 9456 → "9.5s". */
export function formatMs(ms: number) {
  const tenths = Math.round(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = (tenths % 600) / 10;
  return minutes ? `${minutes}:${seconds.toFixed(1).padStart(4, "0")}` : `${seconds.toFixed(1)}s`;
}
