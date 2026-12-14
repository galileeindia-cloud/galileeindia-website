import Link from "next/link";
import { BookOpen, MonitorPlay, Play, Trash2 } from "lucide-react";
import { requireSuperadmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { listGames } from "@/lib/quiz";
import { categoryLabel } from "@/lib/quizTypes";
import { adminInput, adminLabel } from "@/components/admin/MemberFields";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { createGameAction, deleteGameAction, finishGameAction } from "../../games-actions";

export const metadata = { title: "Games" };

const STATUS: Record<string, string> = { lobby: "Waiting to start", live: "Playing", finished: "Finished" };

function when(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default async function AdminGamesPage({ searchParams }: PageProps<"/admin/games">) {
  await requireSuperadmin();
  const { error } = await searchParams;
  const [games, bank] = await Promise.all([
    listGames(),
    supabaseAdmin.from("quiz_questions").select("category").eq("active", true),
  ]);
  const counts = new Map<string, number>();
  for (const q of bank.data ?? []) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
  const categories = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold text-blue-900">Live Quiz</h1>
        <Link
          href="/admin/games/questions"
          className="inline-flex items-center gap-2 rounded-lg border border-blue-900 px-4 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-50"
        >
          <BookOpen size={16} />
          Question bank
        </Link>
      </div>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{String(error)}</p>}

      <form action={createGameAction} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="font-bold text-blue-900">New game</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="title" className={adminLabel}>Title</label>
            <input id="title" name="title" defaultValue="Christmas Bible Quiz" maxLength={60} className={adminInput} />
          </div>
          <fieldset className="sm:col-span-2 lg:col-span-1 lg:row-span-2">
            <legend className={adminLabel}>Questions</legend>
            {!categories.length ? (
              <p className="text-sm text-gray-500">No active questions yet.</p>
            ) : (
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-gray-300 p-2">
                {categories.map(([name, n], i) => (
                  <label key={name} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-blue-50">
                    <input type="checkbox" name="category" value={name} defaultChecked={i === 0} className="h-4 w-4 accent-blue-900" />
                    <span className="text-gray-900">{categoryLabel(name)}</span>
                    <span className="text-gray-500">({n})</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          <div>
            <label htmlFor="count" className={adminLabel}>How many</label>
            <input id="count" name="count" type="number" min={1} max={30} defaultValue={10} className={adminInput} />
          </div>
          <div>
            <label htmlFor="seconds" className={adminLabel}>Seconds each</label>
            <select id="seconds" name="seconds" defaultValue="15" className={adminInput}>
              {[10, 15, 20, 30].map((s) => (
                <option key={s} value={s}>{s} seconds</option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-sm text-gray-500">
          Tick one or more categories. Questions are picked at random from the active ones in them, with the answers shuffled. You&rsquo;ll get a 6-digit
          code to show on the screen; players join at <b>galileeindia.com/games</b>.
        </p>
        <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
          <Play size={16} />
          Create game
        </button>
      </form>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <h2 className="border-b border-gray-100 px-4 py-3 font-bold text-blue-900 sm:px-6">Recent games</h2>
        {!games.length ? (
          <p className="px-4 py-6 text-sm text-gray-500 sm:px-6">None yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {games.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                <span className="font-mono text-lg font-bold tracking-wider text-blue-900">{g.code}</span>
                <div className="mr-auto min-w-0">
                  <p className="truncate font-semibold text-gray-900">{g.title}</p>
                  <p className="text-xs text-gray-500">
                    {when(g.createdAt)} · {g.total} questions · {g.players} {g.players === 1 ? "player" : "players"} ·{" "}
                    {g.status === "live" ? `Question ${g.index + 1} of ${g.total}` : STATUS[g.status]}
                  </p>
                </div>
                <Link
                  href={`/admin/host/${g.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  <MonitorPlay size={15} />
                  {g.status === "finished" ? "Results" : "Host screen"}
                </Link>
                {g.status !== "finished" && (
                  <form action={finishGameAction}>
                    <input type="hidden" name="id" value={g.id} />
                    <ConfirmButton message="End this game now?" className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                      End
                    </ConfirmButton>
                  </form>
                )}
                <form action={deleteGameAction}>
                  <input type="hidden" name="id" value={g.id} />
                  <ConfirmButton
                    message="Delete this game and its scores?"
                    className="inline-flex items-center rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                    label="Delete game"
                  >
                    <Trash2 size={16} />
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
