import JoinCodeForm from "@/components/quiz/JoinCodeForm";
import { Card } from "@/components/quiz/QuizBits";

export default function GamesPage() {
  return (
    <div className="w-full max-w-md">
      <Card className="text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-amber-200">A live quiz</p>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl">Christmas Bible Quiz</h1>
        <p className="mt-3 text-white/80">Answer each question before the timer runs out. One point for each right answer; if there&rsquo;s a tie, the quickest overall wins.</p>
        <JoinCodeForm />
      </Card>
    </div>
  );
}
