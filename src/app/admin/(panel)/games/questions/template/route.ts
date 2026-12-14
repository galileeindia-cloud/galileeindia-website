import { requireSuperadmin } from "@/lib/adminAuth";
import { toCsv } from "@/lib/csv";
import { QUESTION_CSV_COLUMNS, QUESTION_CSV_EXAMPLES } from "@/lib/quizCsv";

// Blank CSV for adding questions, with two example rows to copy.
export async function GET() {
  await requireSuperadmin();
  return new Response(toCsv([[...QUESTION_CSV_COLUMNS], ...QUESTION_CSV_EXAMPLES]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="quiz-questions-template.csv"',
    },
  });
}
