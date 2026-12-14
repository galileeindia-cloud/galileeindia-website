// Shapes shared by the quiz server code and the player / host screens.

/** Any name an admin gives a group of questions, e.g. "Christmas", "Psalms", "Youth". */
export type QuizCategory = string;

/** Older games stored "BIBLE" / "CHRISTMAS"; newer ones store the name as typed. */
export function categoryLabel(category: string) {
  return category === "BIBLE" ? "Bible" : category === "CHRISTMAS" ? "Christmas" : category;
}

export const CATEGORY_MAX = 40;

export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

/**
 * lobby: waiting for the host to start. ready: a short "get ready" count-in
 * before a question. question: answers open. reveal: time's up (or everyone
 * answered), the right answer and scores show. finished: final results.
 */
export type QuizPhase = "lobby" | "ready" | "question" | "reveal" | "finished";

export interface LeaderRow {
  name: string;
  /** 1 point per right answer. */
  score: number;
  correct: number;
  /** Total time taken, the tie-breaker (unanswered questions count as the full time). */
  seconds: number;
}

export interface QuizState {
  now: number;
  code: string;
  title: string;
  phase: QuizPhase;
  /** 0-based index of the current question, -1 before the first. */
  index: number;
  total: number;
  seconds: number;
  /** When the current question opens / closes (ms since epoch, server clock). */
  startsAt: number | null;
  endsAt: number | null;
  playerCount: number;
  answeredCount: number;
  /** Names of joined players: all of them for the host, the latest few for players. */
  players: string[];
  /** Telugu versions are null when the question has none. */
  question: { text: string; textTe: string | null; options: string[]; optionsTe: string[] | null; category: QuizCategory } | null;
  /**
   * Results are kept back until the game is finished: during the game nobody
   * (players or the projector) learns whether an answer was right.
   */
  leaderboard: LeaderRow[] | null;
  /** Each question played, with its right answer; only when finished. */
  review: ReviewItem[] | null;
  me: {
    name: string;
    /** Score, time and place: only when finished. */
    score: number | null;
    seconds: number | null;
    rank: number | null;
    /** The option this player picked for the current question, if any. */
    choice: number | null;
  } | null;
}

export interface ReviewItem {
  text: string;
  textTe: string | null;
  right: string;
  rightTe: string | null;
  reference: string | null;
  /** For a player: what they answered (null if they didn't). */
  mine?: { answer: string; answerTe: string | null; correct: boolean } | null;
  /** For the host: how many got it right, of how many answered. */
  rightCount?: number;
  answered?: number;
}
