"use client";

import { useEffect, useState } from "react";
import { Check, Crown, X } from "lucide-react";
import { OPTION_LETTERS, type LeaderRow } from "@/lib/quizTypes";

export const OPTION_STYLES = [
  "bg-rose-600 border-rose-400",
  "bg-sky-600 border-sky-400",
  "bg-amber-500 border-amber-300",
  "bg-emerald-600 border-emerald-400",
];

/** The local time, refreshed every `ms` so countdowns move between polls. */
export function useClock(ms = 200) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function OptionTile({
  index,
  text,
  textTe,
  big = false,
  state = "plain",
  count,
  total,
  onClick,
  disabled,
}: {
  index: number;
  text: string;
  /** Telugu, shown under the English. */
  textTe?: string | null;
  big?: boolean;
  /** plain, picked (my locked-in answer), right, wrong (revealed), dim */
  state?: "plain" | "picked" | "right" | "wrong" | "dim";
  count?: number;
  total?: number;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const faded = state === "dim" || state === "wrong";
  const content = (
    <>
      <span
        className={`flex shrink-0 items-center justify-center rounded-lg bg-black/25 font-extrabold ${big ? "h-14 w-14 text-3xl" : "h-10 w-10 text-xl"}`}
      >
        {OPTION_LETTERS[index]}
      </span>
      <span className="flex-1 text-left leading-snug">
        <span className={`block font-bold ${big ? "text-3xl" : "text-lg"}`}>{text}</span>
        {textTe && <span lang="te" className={`mt-0.5 block font-semibold opacity-90 ${big ? "text-2xl" : "text-base"}`}>{textTe}</span>}
      </span>
      {state === "right" && <Check className="shrink-0" size={big ? 40 : 28} strokeWidth={3} />}
      {state === "wrong" && <X className="shrink-0" size={big ? 40 : 28} strokeWidth={3} />}
      {count !== undefined && (
        <span className={`shrink-0 rounded-full bg-black/30 px-3 py-1 font-bold ${big ? "text-2xl" : "text-sm"}`}>
          {count}
          {total ? <span className="font-normal opacity-80"> · {Math.round((count / total) * 100)}%</span> : null}
        </span>
      )}
    </>
  );
  const cls = `flex w-full items-center gap-3 rounded-2xl border-b-4 p-3 text-white shadow-lg transition ${OPTION_STYLES[index]} ${
    faded ? "opacity-40" : ""
  } ${state === "picked" || state === "right" ? "ring-4 ring-white" : ""} ${big ? "min-h-24 p-5" : "min-h-16"}`;

  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} className={`${cls} active:translate-y-0.5 disabled:cursor-default`}>
      {content}
    </button>
  ) : (
    <div className={cls}>{content}</div>
  );
}

export function TimerBar({ endsAt, seconds, now }: { endsAt: number; seconds: number; now: number }) {
  const left = Math.max(0, endsAt - now);
  const pct = Math.min(100, (left / (seconds * 1000)) * 100);
  return (
    <div className="flex w-full items-center gap-3">
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/20">
        <div
          className={`h-full rounded-full transition-[width] duration-200 ease-linear ${pct < 30 ? "bg-rose-400" : "bg-amber-300"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-8 text-right text-xl font-extrabold tabular-nums">{Math.ceil(left / 1000)}</span>
    </div>
  );
}

export function Leaderboard({ rows, highlight, big = false }: { rows: LeaderRow[]; highlight?: string; big?: boolean }) {
  if (!rows.length) return <p className="text-center text-white/70">No players yet.</p>;
  return (
    <ol className="w-full space-y-2">
      {rows.map((r, i) => (
        <li
          key={r.name}
          className={`flex items-center gap-3 rounded-xl px-4 py-2 ${
            r.name === highlight ? "bg-amber-300 text-emerald-950" : i < 3 ? "bg-white/20" : "bg-white/10"
          } ${big ? "text-2xl py-3" : ""}`}
        >
          <span className="w-8 text-center font-extrabold">{i === 0 ? <Crown className="mx-auto text-amber-300" size={big ? 30 : 22} /> : i + 1}</span>
          <span className="flex-1 truncate font-semibold">{r.name}</span>
          <span className="text-sm tabular-nums opacity-80">{formatSeconds(r.seconds)}</span>
          <span className="w-16 text-right font-extrabold tabular-nums">
            {r.score} <span className="text-sm font-semibold opacity-80">{r.score === 1 ? "pt" : "pts"}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** 83.4 → "1:23.4", 9.25 → "9.3s" */
export function formatSeconds(total: number) {
  const s = Math.round(total * 10) / 10;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`w-full rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-md sm:p-7 ${className}`}>
      {children}
    </div>
  );
}
