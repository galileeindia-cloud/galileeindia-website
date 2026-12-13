import type { NextRequest } from "next/server";
import { normalizeCode, quizState } from "@/lib/quiz";

// Polled by each player's screen about once a second.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/games/[code]">) {
  const code = normalizeCode((await ctx.params).code);
  if (!code) return Response.json({ error: "Game codes are 6 digits." }, { status: 400 });
  const playerId = request.nextUrl.searchParams.get("player");
  const state = await quizState({ code }, { playerId: playerId && /^[0-9a-f-]{36}$/.test(playerId) ? playerId : null });
  if (!state) return Response.json({ error: "No game is open with that code." }, { status: 404 });
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
