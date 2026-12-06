import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CalendarDay } from "@/lib/occasions";

// 1920x1080 slides for the church LED screens: "Happy Birthday" with each
// name, or "Happy Anniversary" with each couple, plus the day and month
// (", 24 Nov") -- never the year.

export type SlideKind = "birthday" | "anniversary";

const SLIDE_TEXT: Record<SlideKind, { title: string; empty: string; verse: string }> = {
  birthday: {
    title: "Happy Birthday",
    empty: "God bless every member this week!",
    verse: "“The Lord bless you and keep you.” — Numbers 6:24",
  },
  anniversary: {
    title: "Happy Anniversary",
    empty: "God bless every family this week!",
    verse:
      "“Owe no one anything, except to love each other,\nfor the one who loves another has fulfilled the law.” — Romans\u00a013:8",
  },
};

const [greatVibes, notoBold, notoMedium, logo] = await Promise.all([
  readFile(join(process.cwd(), "src/fonts/GreatVibes-Regular.ttf")),
  readFile(join(process.cwd(), "src/fonts/NotoSans-Bold.ttf")),
  readFile(join(process.cwd(), "src/fonts/NotoSans-Medium.ttf")),
  readFile(join(process.cwd(), "public/images/logo.png")),
]);
const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

const NBSP = String.fromCharCode(160);
const GOLD = "#ffd35c";
const SOFT = "#e8eeff";

/** "25 – 31 October 2026", or "29 November – 5 December 2026" across months. */
function weekLabel(days: CalendarDay[]) {
  const first = days[0];
  const last = days[days.length - 1];
  const month = (d: CalendarDay) => new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(d.date);
  if (first.year !== last.year) {
    return `${first.day} ${month(first)} ${first.year} – ${last.day} ${month(last)} ${last.year}`;
  }
  if (first.month !== last.month) {
    return `${first.day} ${month(first)} – ${last.day} ${month(last)} ${last.year}`;
  }
  return `${first.day} – ${last.day} ${month(last)} ${last.year}`;
}

/**
 * Picks the largest text size (and fewest columns) at which every
 * "name  DD/MM" line fits its column and all rows fit the names area.
 * Widths are estimated generously (0.52 em per character; Noto Sans Bold averages about 0.46) since the
 * renderer can't measure text in advance.
 */
function layoutFor(labels: string[], entryCount = labels.length, linesPerEntry = 1) {
  const AREA_WIDTH = 1640;
  const AREA_HEIGHT = 450;
  const longest = Math.max(0, ...labels.map((l) => l.length));
  for (let fontSize = 110; fontSize >= 20; fontSize -= 2) {
    for (let columns = 1; columns <= 3; columns++) {
      const rows = Math.ceil(entryCount / columns) * linesPerEntry;
      const fitsWide = longest * 0.52 * fontSize <= AREA_WIDTH / columns - 30;
      const fitsTall = rows * (fontSize * 1.36 + 18) <= AREA_HEIGHT;
      if (fitsWide && fitsTall) return { columns, fontSize };
    }
  }
  return { columns: 3, fontSize: 20 };
}

const SHORT_MONTH = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  timeZone: "UTC",
});
/** "24 Nov" -- day and month only, never the year. */
const dateLabel = (on: CalendarDay) => `${on.day}${NBSP}${SHORT_MONTH.format(on.date)}`;

/**
 * PNG bytes of the slide for `people` (names, or couples for an anniversary
 * slide) in the week `days`.
 */
export async function renderBirthdaySlide(
  people: { name: string; on: CalendarDay }[],
  days: CalendarDay[],
  kind: SlideKind = "birthday"
): Promise<Buffer> {
  const text = SLIDE_TEXT[kind];
  // Each line is the name plus about 7 characters of space and date.
  // Some stored names carry stray spaces, which would show before the comma.
  people = people.map((p) => ({
    ...p,
    name: p.name.replace(/\s+/g, " ").trim(),
  }));
  // A couple goes on two lines ("Mr. A &" / "Mrs. B, 10 Dec") so long names
  // stay large.
  const entries = people.map(({ name, on }) => {
    const parts = kind === "anniversary" ? name.split(" & ") : [name];
    return {
      on,
      lines: parts.map((part, i) => (i < parts.length - 1 ? `${part} &` : `${part},`)),
    };
  });
  const linesPerEntry = Math.max(1, ...entries.map((e) => e.lines.length));
  const { columns, fontSize } = layoutFor(
    entries.flatMap((e) => e.lines.map((l, i) => (i === e.lines.length - 1 ? `${l} ${dateLabel(e.on)}` : l))),
    entries.length,
    linesPerEntry
  );

  const image = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "radial-gradient(ellipse at 50% 0%, #16295e 0%, #08122e 55%, #030816 100%)",
        fontFamily: "Noto Sans",
        color: "#ffffff",
        padding: "70px 120px 70px",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 36,
          left: 36,
          right: 36,
          bottom: 36,
          border: "3px solid rgba(255,211,92,0.8)",
          borderRadius: 28,
        }}
      />

      {/* The logo sits in the top-left corner; everything else stays centred. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoSrc}
        width={170}
        height={170}
        alt=""
        style={{
          position: "absolute",
          top: 70,
          left: 80,
          borderRadius: 85,
          background: "#ffffff",
          padding: 8,
        }}
      />

      <div style={{ display: "flex", alignItems: "center", minHeight: 120 }}>
        <div
          style={{
            fontSize: 40,
            fontWeight: 700,
            letterSpacing: 2,
            color: GOLD,
          }}
        >
          GALILEE PRAYER FELLOWSHIP
        </div>
      </div>

      <div
        style={{
          fontFamily: "Great Vibes",
          fontSize: 170,
          lineHeight: 1.1,
          color: GOLD,
          marginTop: 10,
          marginBottom: 24,
        }}
      >
        {text.title}
      </div>

      <div
        style={{
          fontSize: 36,
          fontWeight: 500,
          letterSpacing: 5,
          color: SOFT,
          textTransform: "uppercase",
        }}
      >
        {weekLabel(days)}
      </div>

      {/* The outer box fills the free space and centres the names in it
            (a wrapping box alone leaves a single row at the top). */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            width: "100%",
            rowGap: kind === "anniversary" ? 40 : 18,
          }}
        >
          {entries.length === 0 ? (
            <div style={{ fontSize: 48, color: SOFT }}>{text.empty}</div>
          ) : (
            entries.map(({ lines, on }, i) => (
              <div
                key={i}
                style={{
                  width: `${100 / columns}%`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  color: "#ffffff",
                  textShadow: "0 4px 14px rgba(0,0,0,0.75)",
                }}
              >
                {lines.slice(0, -1).map((line, j) => (
                  <div key={j} style={{ display: "flex", fontSize, fontWeight: 700 }}>
                    {line.replaceAll(" ", NBSP)}
                  </div>
                ))}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "baseline",
                    fontSize,
                    fontWeight: 700,
                  }}
                >
                  {/* One unbreakable "word": the renderer kerns "r." in "Mr." when
                    drawing but not when measuring word widths, which leaves a
                    visible gap after whichever word contains it. */}
                  {/* The comma rides on the name, so any measuring gap after
                    "Mr." lands after the comma, where a space belongs. */}
                  {lines[lines.length - 1].replaceAll(" ", NBSP)}
                  <span
                    style={{
                      marginLeft: fontSize * 0.25,
                      fontSize: fontSize * 0.8,
                      fontWeight: 700,
                      color: GOLD,
                    }}
                  >
                    {dateLabel(on)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* One centred line per line break in the verse, each a direct child
          of the slide's column so the lines stack. */}
      {text.verse.split("\n").map((line, i) => (
        <div key={i} style={{ display: "flex", fontSize: 30, fontWeight: 500, color: SOFT }}>
          {line}
        </div>
      ))}
    </div>,
    {
      width: 1920,
      height: 1080,
      fonts: [
        { name: "Great Vibes", data: greatVibes, weight: 400, style: "normal" },
        { name: "Noto Sans", data: notoBold, weight: 700, style: "normal" },
        { name: "Noto Sans", data: notoMedium, weight: 500, style: "normal" },
      ],
    }
  );

  return Buffer.from(await image.arrayBuffer());
}
