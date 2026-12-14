import { requireSuperadmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { toCsv } from "@/lib/csv";
import { QUESTION_CSV_COLUMNS, questionToCsvRow, type BankQuestion } from "@/lib/quizCsv";

// The whole question bank in the template's layout, so it can be edited and uploaded again.
export const dynamic = "force-dynamic";

export async function GET() {
  await requireSuperadmin();
  const { data, error } = await supabaseAdmin
    .from("quiz_questions")
    .select("category, question, options, correct, reference, question_te, options_te, active")
    .order("category", { ascending: false })
    .order("created_at");
  if (error) return new Response("Couldn't read the questions.", { status: 500 });
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return new Response(toCsv([[...QUESTION_CSV_COLUMNS], ...(data as BankQuestion[]).map(questionToCsvRow)]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="quiz-questions-${day}.csv"`,
    },
  });
}
