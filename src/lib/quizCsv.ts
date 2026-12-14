import type { QuizCategory } from "./quizTypes";

/**
 * Columns of the question bank CSV (template, export and import). The right
 * answer always comes first; the game shuffles the answers anyway.
 * Only category, question and the four English answers are required.
 */
export const QUESTION_CSV_COLUMNS = [
  "category",
  "question",
  "right_answer",
  "wrong_answer_1",
  "wrong_answer_2",
  "wrong_answer_3",
  "reference",
  "question_te",
  "right_answer_te",
  "wrong_answer_1_te",
  "wrong_answer_2_te",
  "wrong_answer_3_te",
  "active",
] as const;

export const QUESTION_CSV_EXAMPLES: string[][] = [
  [
    "Christmas",
    "In which town was Jesus born?",
    "Bethlehem",
    "Nazareth",
    "Jerusalem",
    "Capernaum",
    "Luke 2:4-7",
    "యేసు ఏ ఊరిలో జన్మించాడు?",
    "బేత్లెహేము",
    "నజరేతు",
    "యెరూషలేము",
    "కపెర్నహూము",
    "yes",
  ],
  ["Bible", "Who built the ark?", "Noah", "Abraham", "Moses", "Jacob", "Genesis 6:13-14", "", "", "", "", "", "yes"],
];

export interface BankQuestion {
  category: QuizCategory;
  question: string;
  options: string[];
  correct: number;
  reference: string | null;
  question_te: string | null;
  options_te: string[] | null;
  active: boolean;
}

/** A bank question as a CSV row, right answer first. */
export function questionToCsvRow(q: BankQuestion): string[] {
  const order = [q.correct, ...[0, 1, 2, 3].filter((i) => i !== q.correct)];
  return [
    q.category === "BIBLE" ? "Bible" : "Christmas",
    q.question,
    ...order.map((i) => q.options[i]),
    q.reference ?? "",
    q.question_te ?? "",
    ...order.map((i) => q.options_te?.[i] ?? ""),
    q.active ? "yes" : "no",
  ];
}
