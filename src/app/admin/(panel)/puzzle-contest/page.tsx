import { Trophy } from "lucide-react";
import { requireSuperadmin } from "@/lib/adminAuth";
import { CHURCH_TIME_ZONE } from "@/lib/occasions";
import { contestResult, formatMs, type ContestResult } from "@/lib/puzzleContest";
import { BIBLE_PUZZLES, isTeluguPuzzle } from "@/data/biblePuzzles";
import { adminInput, adminLabel } from "@/components/admin/MemberFields";
import PrintButton from "@/components/admin/PrintButton";

export const metadata = { title: "Puzzle Contest Winners" };
export const dynamic = "force-dynamic";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: CHURCH_TIME_ZONE,
});
const MEDALS = ["🥇", "🥈", "🥉"];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function PuzzleContestPage({ searchParams }: PageProps<"/admin/puzzle-contest">) {
  await requireSuperadmin();
  const params = await searchParams;
  const asList = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  const known = new Set(BIBLE_PUZZLES.map((p) => p.id));
  const picked = [...new Set(asList(params.p))].filter((id) => known.has(id));
  const from = DAY.test(String(params.from ?? "")) ? String(params.from) : null;
  const to = DAY.test(String(params.to ?? "")) ? String(params.to) : null;
  const result = picked.length
    ? await contestResult(picked, from ? `${from}T00:00:00+05:30` : null, to ? `${to}T23:59:59.999+05:30` : null)
    : null;

  // Newest first, Telugu and English side by side.
  const newest = [...BIBLE_PUZZLES].sort((a, b) => Number(b.number.slice(1)) - Number(a.number.slice(1)));
  const groups = [
    { label: "Telugu", puzzles: newest.filter(isTeluguPuzzle) },
    { label: "English", puzzles: newest.filter((p) => !isTeluguPuzzle(p)) },
  ];
  const range = [from && `from ${from}`, to && `up to ${to} (11:59 PM)`].filter(Boolean).join(" ");

  return (
    <div className="space-y-6 print:space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <p className="hidden text-sm font-semibold uppercase tracking-wide print:block">Galilee Prayer Fellowship</p>
          <h1 className="text-2xl font-bold text-blue-900 sm:text-3xl print:text-xl print:text-black">Bible Puzzle Contest — Winners</h1>
          <p className="mt-1 text-sm text-gray-600 print:text-xs print:text-black">
            Each person&rsquo;s <b>best time</b> on each chosen puzzle is added up. Only people who finished <b>all</b> the
            chosen puzzles can win; the lowest total wins. Names are matched ignoring capitals, spaces and dots.
            {range && ` Scores ${range}.`}
          </p>
        </div>
        {result && <PrintButton />}
      </div>

      <form className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 print:hidden">
        <h2 className="font-bold text-blue-900">Choose the puzzles</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <fieldset key={g.label}>
              <legend className={adminLabel}>{g.label}</legend>
              <div className="max-h-72 space-y-0.5 overflow-y-auto rounded-lg border border-gray-300 p-2">
                {g.puzzles.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-sm hover:bg-blue-50">
                    <input
                      type="checkbox"
                      name="p"
                      value={p.id}
                      defaultChecked={picked.includes(p.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-blue-900"
                    />
                    <span className="w-9 shrink-0 font-semibold text-blue-900">{p.number}</span>
                    <span className="text-gray-800">{p.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="from" className={adminLabel}>Scores from (optional)</label>
            <input id="from" name="from" type="date" defaultValue={from ?? ""} className={adminInput} />
          </div>
          <div>
            <label htmlFor="to" className={adminLabel}>Scores up to (optional)</label>
            <input id="to" name="to" type="date" defaultValue={to ?? ""} className={adminInput} />
          </div>
          <button type="submit" className="rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
            Show winners
          </button>
          {(picked.length > 0 || from || to) && (
            <a href="/admin/puzzle-contest" className="px-2 py-2.5 text-sm text-gray-600 underline">
              Clear
            </a>
          )}
        </div>
      </form>

      {result ? (
        <Contest result={result} />
      ) : (
        <p className="text-sm text-gray-500 print:hidden">Tick the puzzles in the contest, then press Show winners.</p>
      )}
    </div>
  );
}

function Contest({ result }: { result: ContestResult }) {
  const th = "px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 print:text-[10px] print:text-black";
  const td = "px-2 py-2 align-top text-sm text-gray-800 tabular-nums print:py-1 print:text-[11px] print:text-black";

  return (
    <section className="space-y-3">
      <p className="text-sm text-gray-600 print:text-xs print:text-black">
        <b>{result.puzzles.length} puzzles</b> · {result.finishers.length} finished all of them · {result.players} played at least one
      </p>
      <p className="text-xs text-gray-500 print:text-black">
        {result.puzzles.map((p) => `${p.number}: ${p.title}`).join(" · ")}
      </p>

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        {!result.finishers.length ? (
          <p className="px-4 py-6 text-sm text-gray-500">Nobody has finished all the chosen puzzles yet.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead className="border-b border-gray-200 bg-gray-50 print:bg-white">
              <tr>
                <th className={th}>Rank</th>
                <th className={th}>Name</th>
                {result.puzzles.map((p) => (
                  <th key={p.id} className={`${th} text-right`}>{p.number}</th>
                ))}
                <th className={`${th} text-right`}>Total</th>
                <th className={th}>First completed all</th>
                <th className={th}>Last attempt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 print:divide-gray-300">
              {result.finishers.map((e, i) => (
                <tr key={e.name} className={i < 3 ? "bg-amber-50/60 print:bg-white" : ""}>
                  <td className={`${td} whitespace-nowrap font-semibold`}>
                    {MEDALS[i] ?? ""} {i + 1}
                  </td>
                  <td className={`${td} font-semibold text-gray-900`}>{e.name}</td>
                  {result.puzzles.map((p) => (
                    <td key={p.id} className={`${td} text-right`}>{formatMs(e.best[p.id])}</td>
                  ))}
                  <td className={`${td} text-right font-bold text-blue-900 print:text-black`}>{formatMs(e.totalMs)}</td>
                  <td className={`${td} whitespace-nowrap text-xs text-gray-500`}>{WHEN.format(new Date(e.finishedAt))}</td>
                  <td className={`${td} whitespace-nowrap text-xs text-gray-500`}>{WHEN.format(new Date(e.lastAttemptAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {result.finishers[0] && (
        <p className="flex items-center gap-2 text-sm font-semibold text-amber-800 print:text-black">
          <Trophy size={16} />
          Winner: {result.finishers[0].name} — {formatMs(result.finishers[0].totalMs)} in total
        </p>
      )}

      {result.unfinished.length > 0 && (
        <details className="rounded-xl border border-gray-200 bg-white p-3 text-sm print:hidden">
          <summary className="cursor-pointer font-semibold text-gray-700">
            Not finished all of them ({result.unfinished.length}) — check for the same person under a different spelling
          </summary>
          <ul className="mt-2 divide-y divide-gray-100">
            {result.unfinished.map((e) => (
              <li key={e.name} className="flex flex-wrap gap-x-3 py-1.5">
                <span className="font-medium text-gray-900">{e.name}</span>
                <span className="text-gray-500">
                  {e.done} of {result.puzzles.length} · missing{" "}
                  {result.puzzles.filter((p) => e.best[p.id] === undefined).map((p) => p.number).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
