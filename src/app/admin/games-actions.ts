"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAdmin, requireSuperadmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { advanceGame, closeQuestion, createGame, deleteGame, finishGame, QuizError } from "@/lib/quiz";
import { CATEGORY_MAX } from "@/lib/quizTypes";
import { parseCsv } from "@/lib/csv";
import { QUESTION_CSV_COLUMNS } from "@/lib/quizCsv";

const err = (message: string) => `error=${encodeURIComponent(message)}`;
const ALL_CATEGORIES = "__all__";

/** Category names already in the bank, so "psalms" and "Psalms" end up as one category. */
async function knownCategories() {
  const { data } = await supabaseAdmin.from("quiz_questions").select("category");
  return [...new Set((data ?? []).map((q) => String(q.category)))];
}

/** Tidy a typed category and reuse the spelling of an existing one if it matches. */
function canonicalCategory(raw: unknown, known: string[]) {
  const name = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!name) return "";
  const match = known.find((k) => k.toLowerCase() === name.toLowerCase());
  if (match) return match;
  known.push(name);
  return name;
}

// ---------- games ----------

export async function createGameAction(formData: FormData) {
  const admin = await requireSuperadmin();
  const title = String(formData.get("title") ?? "").trim().slice(0, 60) || "Christmas Bible Quiz";
  const picked = String(formData.get("category") ?? "");
  const count = Number(formData.get("count"));
  const seconds = Number(formData.get("seconds"));
  const category = picked === ALL_CATEGORIES ? null : (await knownCategories()).find((c) => c === picked);
  if (category === undefined) redirect(`/admin/games?${err("Choose the questions to use")}`);
  if (!Number.isInteger(count) || count < 1 || count > 30) redirect(`/admin/games?${err("Choose 1 to 30 questions")}`);
  if (![10, 15, 20, 30].includes(seconds)) redirect(`/admin/games?${err("Choose the time per question")}`);

  let id: string;
  try {
    id = await createGame({ title, category, count, seconds, hostUuid: admin.memberUuid });
  } catch (e) {
    if (e instanceof QuizError) redirect(`/admin/games?${err(e.message)}`);
    throw e;
  }
  redirect(`/admin/host/${id}`);
}

export async function finishGameAction(formData: FormData) {
  await requireSuperadmin();
  await finishGame(String(formData.get("id")));
  revalidatePath("/admin/games");
}

export async function deleteGameAction(formData: FormData) {
  await requireSuperadmin();
  await deleteGame(String(formData.get("id")));
  revalidatePath("/admin/games");
}

// Called from the host screen. They return instead of redirecting, so the
// screen just carries on polling.
async function hostOnly() {
  const admin = await getAdmin();
  if (!admin?.isSuperadmin) throw new Error("Only a Superadmin can host games.");
}

export async function advanceAction(id: string, fromIndex: number) {
  await hostOnly();
  await advanceGame(id, fromIndex);
}

export async function closeQuestionAction(id: string, index: number) {
  await hostOnly();
  await closeQuestion(id, index);
}

export async function endGameAction(id: string) {
  await hostOnly();
  await finishGame(id);
}

// ---------- question bank ----------

const BANK = "/admin/games/questions";

async function readQuestion(formData: FormData) {
  const category = canonicalCategory(formData.get("category"), await knownCategories());
  const question = String(formData.get("question") ?? "").replace(/\s+/g, " ").trim();
  const options = [0, 1, 2, 3].map((i) => String(formData.get(`option${i}`) ?? "").replace(/\s+/g, " ").trim());
  const correct = Number(formData.get("correct"));
  const reference = String(formData.get("reference") ?? "").trim().slice(0, 60) || null;
  const question_te = tidy(formData.get("question_te"));
  const options_te = [0, 1, 2, 3].map((i) => tidy(formData.get(`option_te${i}`)));
  return checkQuestion({ category, question, options, correct, reference, question_te, options_te });
}

const tidy = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

function checkQuestion(q: {
  category: string;
  question: string;
  options: string[];
  correct: number;
  reference: string | null;
  question_te: string;
  options_te: string[];
}) {
  if (!q.category || q.category.length > CATEGORY_MAX)
    return { problem: `Give the question a category (up to ${CATEGORY_MAX} characters)` } as const;
  if (q.question.length < 5 || q.question.length > 300) return { problem: "Write a question of 5 to 300 characters" } as const;
  if (q.options.some((o) => !o || o.length > 100)) return { problem: "Fill in all four answers (up to 100 characters each)" } as const;
  if (new Set(q.options.map((o) => o.toLowerCase())).size < 4) return { problem: "The four answers must all be different" } as const;
  if (![0, 1, 2, 3].includes(q.correct)) return { problem: "Mark the right answer" } as const;
  // Telugu is optional, but if given it must be complete: the question and all four answers.
  const anyTe = q.question_te || q.options_te.some(Boolean);
  if (anyTe) {
    if (!q.question_te || q.question_te.length > 400) return { problem: "Write the Telugu question too (or leave all Telugu boxes empty)" } as const;
    if (q.options_te.some((o) => !o || o.length > 150)) return { problem: "Fill in all four Telugu answers (or leave all Telugu boxes empty)" } as const;
  }
  return {
    row: {
      category: q.category,
      question: q.question,
      options: q.options,
      correct: q.correct,
      reference: q.reference,
      question_te: anyTe ? q.question_te : null,
      options_te: anyTe ? q.options_te : null,
    },
  } as const;
}

export async function saveQuestionAction(formData: FormData) {
  await requireSuperadmin();
  const id = String(formData.get("id") ?? "");
  const checked = await readQuestion(formData);
  const back = id ? `${BANK}?edit=${id}&` : `${BANK}?`;
  if ("problem" in checked) redirect(`${back}${err(checked.problem!)}#editor`);
  const { error } = id
    ? await supabaseAdmin.from("quiz_questions").update(checked.row).eq("id", id)
    : await supabaseAdmin.from("quiz_questions").insert(checked.row);
  if (error?.code === "23505") redirect(`${back}${err("That question is already in the bank")}#editor`);
  if (error) redirect(`${back}${err("Couldn't save. Please try again.")}#editor`);
  revalidatePath(BANK);
  redirect(`${BANK}?saved=1`);
}

export async function toggleQuestionAction(formData: FormData) {
  await requireSuperadmin();
  await supabaseAdmin
    .from("quiz_questions")
    .update({ active: formData.get("active") === "true" })
    .eq("id", String(formData.get("id")));
  revalidatePath(BANK);
}

export async function deleteQuestionAction(formData: FormData) {
  await requireSuperadmin();
  await supabaseAdmin.from("quiz_questions").delete().eq("id", String(formData.get("id")));
  revalidatePath(BANK);
}

/**
 * Bulk add, one question per line:
 * Category | Question | Right answer | Wrong 1 | Wrong 2 | Wrong 3 | Reference | Telugu question | Telugu right | Telugu wrong 1 | Telugu wrong 2 | Telugu wrong 3
 * (reference and the Telugu parts are optional)
 */
export async function importQuestionsAction(formData: FormData) {
  await requireSuperadmin();
  const lines = String(formData.get("lines") ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = [];
  const known = await knownCategories();
  for (const [n, line] of lines.entries()) {
    const parts = line.split("|").map((p) => p.replace(/\s+/g, " ").trim());
    const checked = checkQuestion({
      category: canonicalCategory(parts[0], known),
      question: parts[1] ?? "",
      options: parts.slice(2, 6),
      correct: 0,
      reference: parts[6] || null,
      question_te: parts[7] ?? "",
      options_te: [8, 9, 10, 11].map((i) => parts[i] ?? ""),
    });
    if ("problem" in checked) redirect(`${BANK}?${err(`Line ${n + 1}: ${checked.problem}. Nothing was added.`)}#import`);
    rows.push(checked.row);
  }
  if (!rows.length) redirect(`${BANK}?${err("Paste at least one line")}#import`);
  // Skip questions already in the bank (or repeated in the paste).
  const existing = await supabaseAdmin.from("quiz_questions").select("question");
  if (existing.error) redirect(`${BANK}?${err("Couldn't add them. Please try again.")}#import`);
  const seen = new Set((existing.data ?? []).map((q) => String(q.question).toLowerCase()));
  const fresh = rows.filter((r) => !seen.has(r.question.toLowerCase()) && seen.add(r.question.toLowerCase()));
  if (fresh.length) {
    const { error } = await supabaseAdmin.from("quiz_questions").insert(fresh);
    if (error) redirect(`${BANK}?${err("Couldn't add them. Please try again.")}#import`);
  }
  revalidatePath(BANK);
  redirect(`${BANK}?imported=${fresh.length}&of=${rows.length}`);
}

/**
 * Upload a CSV in the template's layout (see quizCsv.ts). Every row is
 * checked first and nothing is saved if any row has a problem. A row whose
 * English question is already in the bank updates that question; the rest
 * are added.
 */
export async function importCsvAction(formData: FormData) {
  await requireSuperadmin();
  const back = (msg: string) => redirect(`${BANK}?${err(msg)}#csv`);
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) back("Choose a CSV file to upload");
  if ((file as File).size > 900_000) back("That file is too big. Split it into smaller files.");

  const rows = parseCsv(await (file as File).text());
  if (rows.length < 2) back("The file has no questions. Fill in rows under the column names.");
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = Object.fromEntries(QUESTION_CSV_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<
    (typeof QUESTION_CSV_COLUMNS)[number],
    number
  >;
  const required = ["category", "question", "right_answer", "wrong_answer_1", "wrong_answer_2", "wrong_answer_3"] as const;
  const missing = required.filter((c) => col[c] < 0);
  if (missing.length) back(`The first row must have the template's column names. Missing: ${missing.join(", ")}`);

  const problems: string[] = [];
  const seen = new Set<string>();
  const parsed = [];
  const known = await knownCategories();
  for (const [n, r] of rows.slice(1).entries()) {
    const line = n + 2; // as numbered in a spreadsheet (row 1 = column names)
    const get = (c: (typeof QUESTION_CSV_COLUMNS)[number]) => (col[c] >= 0 ? tidy(r[col[c]]) : "");
    const activeText = get("active").toLowerCase();
    const checked = checkQuestion({
      category: canonicalCategory(get("category"), known),
      question: get("question"),
      options: [get("right_answer"), get("wrong_answer_1"), get("wrong_answer_2"), get("wrong_answer_3")],
      correct: 0,
      reference: get("reference").slice(0, 60) || null,
      question_te: get("question_te"),
      options_te: [get("right_answer_te"), get("wrong_answer_1_te"), get("wrong_answer_2_te"), get("wrong_answer_3_te")],
    });
    if ("problem" in checked) {
      problems.push(`Row ${line}: ${checked.problem}`);
      continue;
    }
    const key = checked.row.question.toLowerCase();
    if (seen.has(key)) {
      problems.push(`Row ${line}: the same question is in the file twice`);
      continue;
    }
    seen.add(key);
    parsed.push({ ...checked.row, active: !["no", "n", "false", "0", "off"].includes(activeText) });
  }
  if (problems.length) {
    back(`Nothing was saved. ${problems.slice(0, 5).join(" · ")}${problems.length > 5 ? ` · and ${problems.length - 5} more` : ""}`);
  }

  const existing = await supabaseAdmin.from("quiz_questions").select("id, question");
  if (existing.error) back("Couldn't read the question bank. Please try again.");
  const idByQuestion = new Map((existing.data ?? []).map((q) => [String(q.question).toLowerCase(), q.id as string]));
  const toAdd = parsed.filter((q) => !idByQuestion.has(q.question.toLowerCase()));
  const toUpdate = parsed.filter((q) => idByQuestion.has(q.question.toLowerCase()));

  if (toAdd.length) {
    const { error } = await supabaseAdmin.from("quiz_questions").insert(toAdd);
    if (error) back("Couldn't add the questions. Please try again.");
  }
  for (const q of toUpdate) {
    // Blank optional cells keep what the bank already has (so a file without
    // Telugu never wipes out Telugu typed in earlier).
    const { reference, question_te, options_te, ...rest } = q;
    const change = {
      ...rest,
      ...(reference ? { reference } : {}),
      ...(question_te ? { question_te, options_te } : {}),
    };
    const { error } = await supabaseAdmin.from("quiz_questions").update(change).eq("id", idByQuestion.get(q.question.toLowerCase())!);
    if (error) back(`Added ${toAdd.length}, but couldn't update "${q.question}". Please upload the file again.`);
  }
  revalidatePath(BANK);
  redirect(`${BANK}?csv_added=${toAdd.length}&csv_updated=${toUpdate.length}`);
}
