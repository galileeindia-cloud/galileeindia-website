import { notFound } from "next/navigation";
import { normalizeCode } from "@/lib/quiz";
import QuizPlayer from "@/components/quiz/QuizPlayer";

export const metadata = { title: "Christmas Bible Quiz" };

export default async function GamePlayPage({ params }: PageProps<"/games/[code]">) {
  const code = normalizeCode((await params).code);
  if (!code) notFound();
  return <QuizPlayer code={code} />;
}
