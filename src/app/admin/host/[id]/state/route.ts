import { getAdmin } from "@/lib/adminAuth";
import { quizState } from "@/lib/quiz";

// Polled by the host screen. Lives under /admin so the admin login cookie is sent.
export const dynamic = "force-dynamic";

export async function GET(_request: Request, ctx: RouteContext<"/admin/host/[id]/state">) {
  const admin = await getAdmin();
  if (!admin?.isSuperadmin) return Response.json({ error: "Only a Superadmin can host games." }, { status: 403 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Not found" }, { status: 404 });
  const state = await quizState({ id }, "host");
  if (!state) return Response.json({ error: "That game no longer exists." }, { status: 404 });
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
