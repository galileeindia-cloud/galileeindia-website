import QuizBackdrop from "@/components/quiz/QuizBackdrop";

export const metadata = {
  title: "Christmas Bible Quiz",
  description: "Join the Galilee Prayer Fellowship live Christmas Bible quiz with your game code.",
};

export default function GamesLayout({ children }: LayoutProps<"/games">) {
  return <QuizBackdrop>{children}</QuizBackdrop>;
}
