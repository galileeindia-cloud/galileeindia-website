import { joinGame, normalizeCode, QuizError } from "@/lib/quiz";

export async function POST(request: Request, ctx: RouteContext<"/api/games/[code]/join">) {
  const code = normalizeCode((await ctx.params).code);
  if (!code) return Response.json({ error: "Game codes are 6 digits." }, { status: 400 });
  try {
    const body = await request.json().catch(() => ({}));
    return Response.json(await joinGame(code, body?.name));
  } catch (err) {
    if (err instanceof QuizError) return Response.json({ error: err.message }, { status: 400 });
    console.error("Quiz join failed:", err);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
