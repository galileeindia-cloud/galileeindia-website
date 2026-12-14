"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getAdmin, requireSuperadmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { advanceGame, closeQuestion, createGame, deleteGame, finishGame, QuizError } from "@/lib/quiz";
import type { QuizCategory } from "@/lib/quizTypes";

const err = (message: string) => `error=${encodeURIComponent(message)}`;
const isCategory = (v: unknown): v is QuizCategory => v === "BIBLE" || v === "CHRISTMAS";

// ---------- games ----------

export async function createGameAction(formData: FormData) {
  const admin = await requireSuperadmin();
  const title = String(formData.get("title") ?? "").trim().slice(0, 60) || "Christmas Bible Quiz";
  const category = String(formData.get("category"));
  const count = Number(formData.get("count"));
  const seconds = Number(formData.get("seconds"));
  if (!(isCategory(category) || category === "MIXED")) redirect(`/admin/games?${err("Choose the questions to use")}`);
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

function readQuestion(formData: FormData) {
  const category = formData.get("category");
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
  category: unknown;
  question: string;
  options: string[];
  correct: number;
  reference: string | null;
  question_te: string;
  options_te: string[];
}) {
  if (!isCategory(q.category)) return { problem: "Choose Bible or Christmas" } as const;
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
  const checked = readQuestion(formData);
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
  for (const [n, line] of lines.entries()) {
    const parts = line.split("|").map((p) => p.replace(/\s+/g, " ").trim());
    const cat = (parts[0] ?? "").toUpperCase();
    const checked = checkQuestion({
      category: cat === "XMAS" ? "CHRISTMAS" : cat,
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
