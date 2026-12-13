import Image from "next/image";

// Positions are worked out from the index (not Math.random) so the server and
// browser render the same flakes.
const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 4 + ((i * 7) % 6),
  duration: 9 + ((i * 13) % 11),
  delay: -((i * 29) % 17),
  opacity: 0.35 + ((i * 11) % 5) / 10,
}));

/** Festive night-sky background used by the player and host quiz screens. */
export default function QuizBackdrop({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  return (
    <div className="relative flex-1 min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_top,#1f5f46_0%,#0f3b2c_45%,#08241b_100%)] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {FLAKES.map((f, i) => (
          <span
            key={i}
            className="animate-snow absolute top-0 rounded-full bg-white"
            style={{
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
            }}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white/15 to-transparent" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col items-center px-4 py-6 sm:py-10">
        {!compact && (
          <header className="mb-6 flex flex-col items-center gap-2 text-center">
            <Image
              src="/images/logo.png"
              alt="Galilee Prayer Fellowship"
              width={72}
              height={72}
              className="h-16 w-16 rounded-full bg-white p-1 shadow-lg sm:h-[72px] sm:w-[72px]"
            />
            <p className="text-sm font-semibold tracking-wide text-amber-200">Galilee Prayer Fellowship</p>
          </header>
        )}
        {children}
      </div>
    </div>
  );
}
