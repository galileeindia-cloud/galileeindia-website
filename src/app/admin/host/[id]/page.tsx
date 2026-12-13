import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requireSuperadmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import QuizBackdrop from "@/components/quiz/QuizBackdrop";
import HostScreen from "@/components/quiz/HostScreen";

export const metadata = { title: "Host Quiz" };

export default async function HostPage({ params }: PageProps<"/admin/host/[id]">) {
  await requireSuperadmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: game } = await supabaseAdmin.from("quiz_games").select("join_code").eq("id", id).maybeSingle();
  if (!game) notFound();

  // The QR opens this game's page directly, so players only type their name.
  // Uses the address the host is on (galileeindia.com live, localhost in testing).
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "galileeindia.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const joinUrl = `${proto}://${host}/games/${game.join_code}`;
  const qrSvg = await QRCode.toString(joinUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#08241bff", light: "#ffffffff" } });

  return (
    <QuizBackdrop compact>
      <HostScreen id={id} qrSvg={qrSvg} joinUrl={joinUrl} />
    </QuizBackdrop>
  );
}
