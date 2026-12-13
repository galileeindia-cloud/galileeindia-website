"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function JoinCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const ok = code.length === 6;

  return (
    <form
      className="mt-6 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) router.push(`/games/${code}`);
      }}
    >
      <label htmlFor="code" className="sr-only">
        Game code
      </label>
      <input
        id="code"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Game code"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="w-full rounded-2xl border-2 border-white/30 bg-white px-4 py-4 text-center text-3xl font-extrabold tracking-[0.3em] text-emerald-950 placeholder:text-xl placeholder:tracking-widest placeholder:text-gray-400 focus:outline-none focus:ring-4 focus:ring-amber-300"
      />
      <button
        type="submit"
        disabled={!ok}
        className="w-full rounded-2xl bg-rose-600 py-4 text-xl font-bold shadow-lg hover:bg-rose-500 disabled:opacity-50"
      >
        Join the game
      </button>
    </form>
  );
}
