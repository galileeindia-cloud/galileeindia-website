import { normalizeCode, QuizError, submitAnswer } from "@/lib/quiz";

export async function POST(request: Request, ctx: RouteContext<"/api/games/[code]/answer">) {
  const code = normalizeCode((await ctx.params).code);
  if (!code) return Response.json({ error: "Game codes are 6 digits." }, { status: 400 });
  try {
    const body = await request.json().catch(() => ({}));
    await submitAnswer(code, body?.playerId, body?.token, body?.index, body?.choice);
    return Response.json({ ok: true });
  } catch (err) {
    if (err instanceof QuizError) return Response.json({ error: err.message }, { status: 400 });
    console.error("Quiz answer failed:", err);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
