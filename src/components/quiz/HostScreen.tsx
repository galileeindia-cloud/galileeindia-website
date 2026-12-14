"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Expand, Loader2, Users } from "lucide-react";
import { QUIZ_CATEGORY_LABELS, type QuizState } from "@/lib/quizTypes";
import { advanceAction, closeQuestionAction, endGameAction } from "@/app/admin/games-actions";
import { Card, formatSeconds, Leaderboard, OptionTile, TimerBar, useClock } from "./QuizBits";

const JOIN_AT = "galileeindia.com/games";

/** The big screen the host shows on the projector / LED wall, with the controls. */
export default function HostScreen({ id, qrSvg, joinUrl }: { id: string; qrSvg: string; joinUrl: string }) {
  const [state, setState] = useState<QuizState | null>(null);
  const [problem, setProblem] = useState("");
  const [offset, setOffset] = useState(0);
  const [pending, startTransition] = useTransition();
  const phaseRef = useRef("");
  const clock = useClock(200);

  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/admin/host/${id}/state`, { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) return setProblem(body.error ?? "Couldn't load the game.");
      setProblem("");
      setOffset(body.now - Date.now());
      phaseRef.current = body.phase;
      setState(body);
    } catch {
      // Keep the last state on a blip.
    }
  }, [id]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await poll();
      if (!stopped) timer = setTimeout(loop, phaseRef.current === "finished" ? 5000 : 1000);
    };
    loop();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [poll]);

  const act = (fn: () => Promise<void>) =>
    startTransition(async () => {
      try {
        await fn();
      } catch {
        setProblem("That didn't work. Please try again.");
      }
      await poll();
    });

  if (problem && !state) {
    return (
      <Card className="mt-20 max-w-md text-center">
        <p className="text-xl font-bold">{problem}</p>
        <Link href="/admin/games" className="mt-4 inline-block underline">
          Back to Games
        </Link>
      </Card>
    );
  }
  if (!state) return <Loader2 className="mt-24 animate-spin" size={48} aria-label="Loading" />;

  const now = clock + offset;
  const last = state.index + 1 >= state.total;
  const btn = "rounded-2xl px-8 py-4 text-2xl font-bold shadow-lg disabled:opacity-50";

  return (
    <div className="flex w-full max-w-6xl flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-black/25 px-4 py-2 text-sm">
        <Link href="/admin/games" className="inline-flex items-center gap-1 hover:text-amber-200">
          <ArrowLeft size={16} />
          Games
        </Link>
        <span className="mr-auto truncate font-semibold">{state.title}</span>
        <span>
          Join at <b>{JOIN_AT}</b> · code <b className="text-amber-200">{state.code}</b>
        </span>
        <span className="inline-flex items-center gap-1">
          <Users size={16} />
          {state.playerCount}
        </span>
        <button
          type="button"
          onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
          className="inline-flex items-center gap-1 hover:text-amber-200"
        >
          <Expand size={16} />
          Full screen
        </button>
        {state.phase !== "finished" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => confirm("End the game now and show the final results?") && act(() => endGameAction(id))}
            className="text-rose-200 hover:text-rose-100"
          >
            End game
          </button>
        )}
      </div>
      {problem && <p className="rounded-xl bg-rose-900/70 px-4 py-2 text-center">{problem}</p>}

      {state.phase === "lobby" && (
        <div className="grid flex-1 gap-6 lg:grid-cols-[3fr_2fr]">
          <Card className="flex flex-col items-center justify-center text-center">
            <div className="flex flex-wrap items-center justify-center gap-8">
              <div className="flex flex-col items-center">
                <div
                  role="img"
                  aria-label={`QR code for ${joinUrl}`}
                  className="h-56 w-56 rounded-2xl bg-white p-2 shadow-lg sm:h-64 sm:w-64 [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <p className="mt-2 text-lg font-semibold text-white/90">Scan to join</p>
              </div>
              <div>
                <p className="text-2xl text-white/90">or go to</p>
                <p className="mt-1 text-3xl font-extrabold text-amber-200 sm:text-4xl">{JOIN_AT}</p>
                <p className="mt-6 text-xl text-white/90">Game code</p>
                <p className="font-mono text-6xl font-extrabold tracking-[0.15em] sm:text-8xl">{state.code}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() => act(() => advanceAction(id, state.index))}
              className={`${btn} mt-10 bg-rose-600 hover:bg-rose-500`}
            >
              {pending ? "Starting…" : `Start the quiz (${state.total} questions)`}
            </button>
          </Card>
          <Card>
            <p className="text-center text-2xl font-bold">
              {state.playerCount} {state.playerCount === 1 ? "player" : "players"}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {state.players.map((n) => (
                <span key={n} className="animate-pop-in rounded-full bg-white/15 px-4 py-1.5 text-lg">
                  {n}
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}

      {state.phase !== "lobby" && state.phase !== "finished" && state.question && (
        <div className="flex flex-1 flex-col gap-5">
          <Card>
            <div className="flex items-center justify-between text-lg font-semibold text-amber-200">
              <span>
                Question {state.index + 1} of {state.total}
              </span>
              <span>{QUIZ_CATEGORY_LABELS[state.question.category]}</span>
            </div>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-5xl">{state.question.text}</h1>
            {state.question.textTe && (
              <p lang="te" className="mt-2 text-2xl font-bold leading-snug text-white/90 sm:text-4xl">
                {state.question.textTe}
              </p>
            )}
            {state.phase === "ready" && (
              <p className="mt-4 text-2xl text-white/80">
                Starting in {Math.max(1, Math.ceil(((state.startsAt ?? now) - now) / 1000))}…
              </p>
            )}
            {state.phase === "question" && state.endsAt !== null && (
              <div className="mt-5">
                <TimerBar endsAt={state.endsAt} seconds={state.seconds} now={now} />
              </div>
            )}
          </Card>

          {state.phase !== "ready" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {state.question.options.map((text, i) => (
                <OptionTile
                  key={i}
                  index={i}
                  text={text}
                  textTe={state.question!.optionsTe?.[i]}
                  big
                  state={state.phase === "reveal" ? (i === state.correct ? "right" : "dim") : "plain"}
                  count={state.distribution?.[i]}
                  total={state.phase === "reveal" ? state.answeredCount : undefined}
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-2xl font-semibold">
              {state.answeredCount} of {state.playerCount} answered
              {state.phase === "reveal" && state.reference && <span className="ml-4 text-amber-200">{state.reference}</span>}
            </p>
            {state.phase === "question" && (
              <button
                type="button"
                disabled={pending}
                onClick={() => act(() => closeQuestionAction(id, state.index))}
                className={`${btn} bg-white/20 text-xl hover:bg-white/30`}
              >
                Stop the timer
              </button>
            )}
            {state.phase === "reveal" && (
              <button
                type="button"
                disabled={pending}
                onClick={() => act(() => advanceAction(id, state.index))}
                className={`${btn} bg-rose-600 hover:bg-rose-500`}
              >
                {last ? "Show final results" : "Next question"}
              </button>
            )}
          </div>

          {state.phase === "reveal" && state.leaderboard && (
            <Card>
              <p className="mb-3 text-xl font-bold text-amber-200">Top 5</p>
              <Leaderboard rows={state.leaderboard.slice(0, 5)} big />
            </Card>
          )}
        </div>
      )}

      {state.phase === "finished" && (
        <div className="flex flex-1 flex-col items-center gap-6">
          <h1 className="text-center text-5xl font-extrabold">Final results</h1>
          <div className="grid w-full max-w-4xl grid-cols-3 items-end gap-4 text-center">
            {[1, 0, 2].map((place) => {
              const row = state.leaderboard?.[place];
              const heights = ["h-48", "h-36", "h-28"];
              return (
                <div key={place} className="flex flex-col items-center gap-2">
                  {row && (
                    <>
                      <p className="w-full truncate text-2xl font-bold sm:text-3xl">{row.name}</p>
                      <p className="text-xl text-amber-200">
                        {row.score} {row.score === 1 ? "pt" : "pts"} · {formatSeconds(row.seconds)}
                      </p>
                    </>
                  )}
                  <div
                    className={`flex w-full items-start justify-center rounded-t-2xl pt-3 text-5xl font-extrabold ${heights[place]} ${
                      place === 0 ? "bg-amber-400 text-emerald-950" : place === 1 ? "bg-slate-300 text-emerald-950" : "bg-orange-700"
                    }`}
                  >
                    {place + 1}
                  </div>
                </div>
              );
            })}
          </div>
          <Card className="max-w-4xl">
            <Leaderboard rows={state.leaderboard ?? []} />
          </Card>
        </div>
      )}
    </div>
  );
}
