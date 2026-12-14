"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, PartyPopper, Trophy } from "lucide-react";
import { QUIZ_CATEGORY_LABELS, type QuizState } from "@/lib/quizTypes";
import { Card, formatSeconds, Leaderboard, OptionTile, TimerBar, useClock } from "./QuizBits";

interface Saved {
  playerId: string;
  token: string;
  name: string;
  at: number;
}

// The player's id and token live in localStorage, so a refresh or a dropped
// connection rejoins as the same person.
const STORAGE_EVENT = "gpf-quiz-storage";
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}
function writeSaved(key: string, value: Saved | null) {
  if (value) localStorage.setItem(key, JSON.stringify(value));
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export default function QuizPlayer({ code }: { code: string }) {
  const key = `gpf-quiz-${code}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => undefined,
  );
  const saved = useMemo<Saved | null | undefined>(() => {
    if (raw === undefined) return undefined;
    try {
      return raw ? (JSON.parse(raw) as Saved) : null;
    } catch {
      return null;
    }
  }, [raw]);

  const [state, setState] = useState<QuizState | null>(null);
  const [missing, setMissing] = useState(false);
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<{ index: number; choice: number } | null>(null);
  const [error, setError] = useState("");
  const phaseRef = useRef<string>("");
  const clock = useClock(200);

  const playerId = saved?.playerId;
  const poll = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/${code}${playerId ? `?player=${playerId}` : ""}`, { cache: "no-store" });
      if (res.status === 404) return setMissing(true);
      if (!res.ok) return;
      const s = (await res.json()) as QuizState;
      setMissing(false);
      setOffset(s.now - Date.now());
      phaseRef.current = s.phase;
      setState(s);
    } catch {
      // Offline for a moment: keep showing the last state and try again.
    }
  }, [code, playerId]);

  useEffect(() => {
    if (saved === undefined) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await poll();
      if (!stopped) timer = setTimeout(loop, phaseRef.current === "lobby" || phaseRef.current === "finished" ? 2000 : 1000);
    };
    loop();
    const onVisible = () => document.visibilityState === "visible" && poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [saved, poll]);

  // Saved from an older game that used the same code: start afresh.
  useEffect(() => {
    if (saved && state && !state.me && Date.now() - saved.at > 8000) writeSaved(key, null);
  }, [saved, state, key]);

  const now = clock + offset;

  if (saved === undefined || (!state && !missing)) {
    return <Loader2 className="mt-16 animate-spin text-white/80" size={40} aria-label="Loading" />;
  }

  if (missing || !state) {
    return (
      <Card className="max-w-md text-center">
        <h1 className="text-2xl font-bold">No game with code {code}</h1>
        <p className="mt-2 text-white/80">Check the code on the screen and try again.</p>
        <Link href="/games" className="mt-5 inline-block rounded-2xl bg-rose-600 px-6 py-3 font-bold hover:bg-rose-500">
          Enter another code
        </Link>
      </Card>
    );
  }

  // Just joined: the server may take a moment to list the new player.
  if (saved && !state.me && clock - saved.at <= 8000) {
    return <Loader2 className="mt-16 animate-spin text-white/80" size={40} aria-label="Joining" />;
  }

  if (!saved || !state.me) {
    if (state.phase === "finished") {
      return (
        <Card className="max-w-md">
          <h1 className="text-center text-2xl font-bold">{state.title} has finished</h1>
          <p className="mb-4 mt-1 text-center text-white/80">Final results</p>
          <Leaderboard rows={state.leaderboard ?? []} />
        </Card>
      );
    }
    return <NameForm code={code} title={state.title} players={state.playerCount} onJoined={(s) => writeSaved(key, s)} />;
  }

  const me = state.me;
  const myChoice = me.answer?.choice ?? (picked?.index === state.index ? picked.choice : null);
  const timeUp = state.endsAt !== null && now >= state.endsAt;

  async function answer(choice: number) {
    if (!saved || myChoice !== null || timeUp) return;
    const index = state!.index;
    setPicked({ index, choice });
    setError("");
    const res = await fetch(`/api/games/${code}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: saved.playerId, token: saved.token, index, choice }),
    }).catch(() => null);
    if (res?.ok) return poll();
    const body = res ? await res.json().catch(() => ({})) : {};
    setError(body.error ?? "Couldn't send your answer. Check your internet.");
    if (!/already answered/i.test(body.error ?? "")) setPicked(null);
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex items-center justify-between rounded-2xl bg-black/25 px-4 py-2 text-sm font-semibold">
        <span className="truncate">{me.name}</span>
        {state.index >= 0 && state.phase !== "finished" && (
          <span className="text-white/80">
            Question {state.index + 1} of {state.total}
          </span>
        )}
        <span className="text-amber-200">
          {me.score} {me.score === 1 ? "pt" : "pts"}
        </span>
      </div>

      {state.phase === "lobby" && (
        <Card className="text-center">
          <PartyPopper className="mx-auto text-amber-300" size={44} />
          <h1 className="mt-2 text-3xl font-extrabold">You&rsquo;re in!</h1>
          <p className="mt-2 text-white/80">Waiting for the host to start {state.title}…</p>
          <p className="mt-5 text-sm font-semibold text-amber-200">
            {state.playerCount} {state.playerCount === 1 ? "player" : "players"} joined
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {state.players.map((n) => (
              <span key={n} className={`rounded-full px-3 py-1 text-sm ${n === me.name ? "bg-amber-300 text-emerald-950 font-bold" : "bg-white/15"}`}>
                {n}
              </span>
            ))}
          </div>
        </Card>
      )}

      {state.phase === "ready" && (
        <Card className="py-12 text-center">
          <p className="text-lg font-semibold text-amber-200">
            Question {state.index + 1} of {state.total}
          </p>
          <p className="mt-2 text-7xl font-extrabold tabular-nums">{Math.max(1, Math.ceil(((state.startsAt ?? now) - now) / 1000))}</p>
          <p className="mt-2 text-white/80">Get ready…</p>
        </Card>
      )}

      {(state.phase === "question" || state.phase === "reveal") && state.question && (
        <>
          <Card>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-200">{QUIZ_CATEGORY_LABELS[state.question.category]}</p>
            <h1 className="mt-1 text-xl font-bold leading-snug sm:text-2xl">{state.question.text}</h1>
            {state.question.textTe && (
              <p lang="te" className="mt-1 text-lg font-semibold leading-snug text-white/90 sm:text-xl">
                {state.question.textTe}
              </p>
            )}
            {state.phase === "question" && state.endsAt !== null && (
              <div className="mt-4">
                <TimerBar endsAt={state.endsAt} seconds={state.seconds} now={now} />
              </div>
            )}
          </Card>

          {state.phase === "reveal" && (
            <Card className="text-center">
              <p className="text-3xl font-extrabold">
                {me.answer?.correct ? "Correct! +1" : me.answer ? "Not this time" : "No answer"}
              </p>
              {!me.answer?.correct && state.correct !== null && (
                <p className="mt-1 text-white/90">
                  The answer: <b>{state.question.options[state.correct]}</b>
                  {state.question.optionsTe && <b lang="te"> / {state.question.optionsTe[state.correct]}</b>}
                </p>
              )}
              {state.reference && <p className="mt-1 text-sm text-amber-200">{state.reference}</p>}
              <p className="mt-3 text-white/90">
                You&rsquo;re <b>{ordinal(me.rank)}</b> of {state.playerCount} with <b>{me.score}</b> {me.score === 1 ? "point" : "points"}
              </p>
              <p className="mt-2 text-sm text-white/70">Waiting for the next question…</p>
            </Card>
          )}

          <div className="grid gap-3">
            {state.question.options.map((text, i) => {
              let look: "plain" | "picked" | "right" | "wrong" | "dim" = "plain";
              if (state.phase === "reveal") look = i === state.correct ? "right" : i === myChoice ? "wrong" : "dim";
              else if (myChoice !== null) look = i === myChoice ? "picked" : "dim";
              else if (timeUp) look = "dim";
              return (
                <OptionTile
                  key={i}
                  index={i}
                  text={text}
                  textTe={state.question!.optionsTe?.[i]}
                  state={look}
                  onClick={state.phase === "question" ? () => answer(i) : undefined}
                  disabled={myChoice !== null || timeUp}
                />
              );
            })}
          </div>

          {state.phase === "question" && (
            <p className="text-center font-semibold text-white/90" aria-live="polite">
              {myChoice !== null ? "Answer locked in. Waiting for the others…" : timeUp ? "Time's up!" : "Tap your answer"}
            </p>
          )}
          {error && <p className="rounded-xl bg-rose-900/70 px-4 py-2 text-center text-sm">{error}</p>}

        </>
      )}

      {state.phase === "finished" && (
        <Card>
          <div className="text-center">
            <Trophy className="mx-auto text-amber-300" size={48} />
            <h1 className="mt-2 text-3xl font-extrabold">{me.rank <= 3 ? "Well done!" : "Thanks for playing!"}</h1>
            <p className="mt-1 text-white/90">
              You finished <b>{ordinal(me.rank)}</b> of {state.playerCount} with <b>{me.score}</b>{" "}
              {me.score === 1 ? "point" : "points"} in {formatSeconds(me.seconds)}
            </p>
          </div>
          <div className="mt-5">
            <Leaderboard rows={state.leaderboard ?? []} highlight={me.name} />
          </div>
        </Card>
      )}
    </div>
  );
}

function NameForm({
  code,
  title,
  players,
  onJoined,
}: {
  code: string;
  title: string;
  players: number;
  onJoined: (s: Saved) => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <Card className="max-w-md text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-amber-200">Game {code}</p>
      <h1 className="mt-1 text-3xl font-extrabold">{title}</h1>
      <p className="mt-1 text-sm text-white/70">
        {players} {players === 1 ? "player has" : "players have"} joined
      </p>
      <form
        className="mt-5 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const res = await fetch(`/api/games/${code}/join`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
          }).catch(() => null);
          const body = res ? await res.json().catch(() => ({})) : {};
          setBusy(false);
          if (res?.ok) onJoined({ ...body, at: Date.now() });
          else setError(body.error ?? "Couldn't join. Check your internet.");
        }}
      >
        <label htmlFor="name" className="sr-only">
          Your name
        </label>
        <input
          id="name"
          autoComplete="name"
          maxLength={24}
          required
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-2xl border-2 border-white/30 bg-white px-4 py-4 text-center text-2xl font-bold text-emerald-950 placeholder:text-gray-400 focus:outline-none focus:ring-4 focus:ring-amber-300"
        />
        {error && <p className="rounded-xl bg-rose-900/70 px-4 py-2 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="w-full rounded-2xl bg-rose-600 py-4 text-xl font-bold shadow-lg hover:bg-rose-500 disabled:opacity-50"
        >
          {busy ? "Joining…" : "Join"}
        </button>
      </form>
    </Card>
  );
}
