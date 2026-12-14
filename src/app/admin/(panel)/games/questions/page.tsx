import Link from "next/link";
import { ArrowLeft, Download, FileSpreadsheet, Pencil, Trash2, Upload } from "lucide-react";
import { requireSuperadmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { CATEGORY_MAX, OPTION_LETTERS, categoryLabel, type QuizCategory } from "@/lib/quizTypes";
import { adminInput, adminLabel } from "@/components/admin/MemberFields";
import ConfirmButton from "@/components/admin/ConfirmButton";
import {
  deleteQuestionAction,
  importCsvAction,
  importQuestionsAction,
  saveQuestionAction,
  toggleQuestionAction,
} from "../../../games-actions";

export const metadata = { title: "Question Bank" };

interface Question {
  id: string;
  category: QuizCategory;
  question: string;
  options: string[];
  correct: number;
  reference: string | null;
  question_te: string | null;
  options_te: string[] | null;
  active: boolean;
}

export default async function QuestionBankPage({ searchParams }: PageProps<"/admin/games/questions">) {
  await requireSuperadmin();
  const params = await searchParams;
  const { data } = await supabaseAdmin
    .from("quiz_questions")
    .select("id, category, question, options, correct, reference, question_te, options_te, active")
    .order("category", { ascending: false })
    .order("created_at");
  const questions = (data ?? []) as Question[];
  const editing = questions.find((q) => q.id === params.edit);
  const categories = [...new Set(questions.map((q) => q.category))].sort((a, b) => a.localeCompare(b));
  const blank: Omit<Question, "id" | "active"> = {
    category: "",
    question: "",
    options: ["", "", "", ""],
    correct: 0,
    reference: null,
    question_te: null,
    options_te: null,
  };
  const form = editing ?? blank;

  const notice = params.saved
    ? "Saved."
    : params.csv_added !== undefined
      ? `From the CSV: ${params.csv_added} added, ${params.csv_updated} updated.`
    : params.imported !== undefined
      ? `Added ${params.imported} of ${params.of} questions${Number(params.imported) < Number(params.of) ? " (the rest were already in the bank)" : ""}.`
      : null;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/games" className="inline-flex items-center gap-1 text-sm text-blue-900 hover:underline">
          <ArrowLeft size={16} />
          Back to Games
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-blue-900">Question Bank</h1>
        <p className="text-sm text-gray-500">
          {questions.filter((q) => q.active).length} active of {questions.length}. Inactive questions are never picked for a game.
        </p>
      </div>

      {notice && <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}
      {params.error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{String(params.error)}</p>}

      <form
        id="editor"
        key={editing?.id ?? "new"}
        action={saveQuestionAction}
        className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <h2 className="font-bold text-blue-900">{editing ? "Edit question" : "Add a question"}</h2>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <div className="grid gap-4 sm:grid-cols-[1fr_3fr]">
          <div>
            <label htmlFor="category" className={adminLabel}>Category</label>
            <input
              id="category"
              name="category"
              list="category-names"
              required
              maxLength={CATEGORY_MAX}
              placeholder="e.g. Christmas"
              defaultValue={form.category}
              className={adminInput}
            />
            <datalist id="category-names">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="question" className={adminLabel}>Question</label>
            <input id="question" name="question" required maxLength={300} defaultValue={form.question} className={adminInput} />
          </div>
        </div>
        <fieldset>
          <legend className={adminLabel}>Answers (tick the right one)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correct"
                  value={i}
                  defaultChecked={form.correct === i}
                  aria-label={`${OPTION_LETTERS[i]} is the right answer`}
                  className="h-5 w-5 accent-green-700"
                />
                <span className="w-5 font-bold text-gray-500">{OPTION_LETTERS[i]}</span>
                <input name={`option${i}`} required maxLength={100} defaultValue={form.options[i]} aria-label={`Answer ${OPTION_LETTERS[i]}`} className={adminInput} />
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-3 rounded-xl border border-gray-200 p-3 sm:p-4">
          <legend className="px-1 text-sm font-semibold text-gray-700">Telugu (optional, shown under the English)</legend>
          <div>
            <label htmlFor="question_te" className={adminLabel}>Question in Telugu</label>
            <input id="question_te" name="question_te" lang="te" maxLength={400} defaultValue={form.question_te ?? ""} className={adminInput} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 font-bold text-gray-500">{OPTION_LETTERS[i]}</span>
                <input
                  name={`option_te${i}`}
                  lang="te"
                  maxLength={150}
                  defaultValue={form.options_te?.[i] ?? ""}
                  aria-label={`Answer ${OPTION_LETTERS[i]} in Telugu`}
                  className={adminInput}
                />
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500">Put each Telugu answer next to the same letter as its English answer.</p>
        </fieldset>
        <div className="max-w-xs">
          <label htmlFor="reference" className={adminLabel}>Bible reference (optional)</label>
          <input id="reference" name="reference" maxLength={60} placeholder="Luke 2:7" defaultValue={form.reference ?? ""} className={adminInput} />
        </div>
        <div className="flex gap-3">
          <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
            {editing ? "Save changes" : "Add question"}
          </button>
          {editing && (
            <Link href="/admin/games/questions" className="rounded-lg border border-gray-300 px-5 py-2.5 text-gray-700 hover:bg-gray-50">
              Cancel
            </Link>
          )}
        </div>
      </form>

      <section id="csv" className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 font-bold text-blue-900">
          <FileSpreadsheet size={18} />
          Add or update questions from a CSV file
        </h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-600">
          <li>
            Download the <b>template</b> (to add new questions) or <b>export</b> the current questions (to edit them).
          </li>
          <li>
            Fill it in with Excel or Google Sheets, one question per row, <b>right answer first</b>. Category is any
            name you choose (e.g. Christmas, Psalms, Youth); games are made from one category or all of them. Reference
            and the Telugu columns are optional. Active is{" "}
            <code>yes</code> or <code>no</code>.
          </li>
          <li>
            Save as <b>CSV UTF-8</b> (in Excel: File → Save As → &ldquo;CSV UTF-8 (Comma delimited)&rdquo;), otherwise
            Telugu turns into question marks.
          </li>
          <li>
            Upload it. A question already in the bank (same English wording) is updated, and blank reference or Telugu
            cells keep what&rsquo;s already there. The others are added. If any row has a mistake, nothing is saved and
            you&rsquo;re told which row.
          </li>
        </ol>
        <div className="flex flex-wrap gap-3">
          <a
            href="/admin/games/questions/template"
            className="inline-flex items-center gap-2 rounded-lg border border-blue-900 px-4 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-50"
          >
            <Download size={16} />
            Download template
          </a>
          <a
            href="/admin/games/questions/export"
            className="inline-flex items-center gap-2 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-50"
          >
            <Download size={16} />
            Export current questions
          </a>
        </div>
        <form action={importCsvAction} className="flex flex-wrap items-center gap-3">
          <label htmlFor="csv-file" className="sr-only">
            CSV file
          </label>
          <input
            id="csv-file"
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
            className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:font-semibold file:text-gray-700 hover:file:bg-gray-200"
          />
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
            <Upload size={16} />
            Upload CSV
          </button>
        </form>
      </section>

      <details id="import" className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <summary className="cursor-pointer font-bold text-blue-900">Or paste many at once (one per line)</summary>
        <form action={importQuestionsAction} className="mt-3 space-y-3">
          <p className="text-sm text-gray-600">
            One question per line, parts separated by <code>|</code>, with the <b>right answer first</b>:
            <br />
            <code className="text-xs">Category | Question | Right answer | Wrong 1 | Wrong 2 | Wrong 3 | Reference</code>
            <br />
            and, if you have it, Telugu after that, also right answer first:
            <br />
            <code className="text-xs">… | Reference | Telugu question | Telugu right | Telugu wrong 1 | Telugu wrong 2 | Telugu wrong 3</code>
            <br />
            Category is any name you choose; the reference and Telugu are optional. Leave the reference
            empty (<code>| |</code>) if you add Telugu without one.
          </p>
          <textarea
            name="lines"
            rows={6}
            placeholder="Christmas | Where was Jesus born? | Bethlehem | Nazareth | Jerusalem | Capernaum | Luke 2:4-7"
            className={`${adminInput} font-mono text-sm`}
          />
          <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
            Add questions
          </button>
        </form>
      </details>

      {categories.map((cat) => {
        const list = questions.filter((q) => q.category === cat);
        return (
          <section key={cat} className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <h2 className="border-b border-gray-100 px-4 py-3 font-bold text-blue-900 sm:px-6">
              {categoryLabel(cat)} ({list.length})
            </h2>
            <ul className="divide-y divide-gray-100">
              {list.map((q) => (
                <li key={q.id} className={`flex flex-wrap items-start gap-3 px-4 py-3 sm:px-6 ${q.active ? "" : "bg-gray-50 text-gray-400"}`}>
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="font-semibold">{q.question}</p>
                    <p className="mt-1 text-sm">
                      {q.options.map((o, i) => (
                        <span key={i} className={i === q.correct ? "font-semibold text-green-700" : "text-gray-500"}>
                          {i > 0 && " · "}
                          {o}
                        </span>
                      ))}
                      {q.reference && <span className="text-gray-400"> — {q.reference}</span>}
                    </p>
                    {q.question_te ? (
                      <p lang="te" className="mt-1 text-sm">
                        <span className="font-medium">{q.question_te}</span>
                        {q.options_te && (
                          <span>
                            {" "}
                            {q.options_te.map((o, i) => (
                              <span key={i} className={i === q.correct ? "font-semibold text-green-700" : "text-gray-500"}>
                                {i > 0 && " · "}
                                {o}
                              </span>
                            ))}
                          </span>
                        )}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-amber-700">No Telugu yet</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <form action={toggleQuestionAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <input type="hidden" name="active" value={String(!q.active)} />
                      <button type="submit" className="rounded-lg border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-100">
                        {q.active ? "Turn off" : "Turn on"}
                      </button>
                    </form>
                    <Link
                      href={`/admin/games/questions?edit=${q.id}#editor`}
                      className="rounded-lg border border-gray-300 p-1.5 text-gray-700 hover:bg-gray-100"
                      aria-label="Edit"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </Link>
                    <form action={deleteQuestionAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <ConfirmButton
                        message="Delete this question? Games already played keep their copy."
                        className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                        label="Delete"
                      >
                        <Trash2 size={16} />
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
