import "server-only";
import type { CalendarDay } from "@/lib/occasions";
import { getWeeklyOccasions } from "@/lib/weeklyOccasions";
import { buildWeeklyReportEmail } from "@/lib/weeklyReportEmail";
import { renderBirthdaySlide } from "@/lib/birthdaySlide";
import { sendEmail } from "@/lib/mailer";

const SLIDE_CID = "birthday-slide@galileeindia.com";
const ANNIVERSARY_CID = "anniversary-slide@galileeindia.com";

/**
 * Emails the birthdays and anniversaries on `days`, with the LED slide
 * embedded and attached, to REPORT_RECIPIENTS from GMAIL_USER. Used by the
 * Sunday cron job and the admin page's "Email now" button.
 */
export async function sendOccasionsReport(days: CalendarDay[]) {
  const to = process.env.REPORT_RECIPIENTS;
  if (!to) throw new Error("REPORT_RECIPIENTS must be set");

  const { birthdays, anniversaries } = await getWeeklyOccasions(days);
  const slide = await renderBirthdaySlide(
    birthdays,
    days
  );
  // The anniversary slide is only made when there's a couple to greet.
  const anniversarySlide = anniversaries.length
    ? await renderBirthdaySlide(anniversaries.map((a) => ({ name: a.couple, on: a.on })), days, "anniversary")
    : null;
  const email = buildWeeklyReportEmail(
    days,
    birthdays,
    anniversaries,
    `cid:${SLIDE_CID}`,
    anniversarySlide ? `cid:${ANNIVERSARY_CID}` : undefined
  );

  const first = days[0];
  const stamp = `${first.year}-${String(first.month).padStart(2, "0")}-${String(first.day).padStart(2, "0")}`;

  await sendEmail({
    to,
    subject: email.subject,
    html: email.html,
    text: email.text,
    attachments: [
      { filename: `happy-birthday-${stamp}.png`, content: slide, contentType: "image/png", cid: SLIDE_CID },
      ...(anniversarySlide
        ? [{ filename: `happy-anniversary-${stamp}.png`, content: anniversarySlide, contentType: "image/png", cid: ANNIVERSARY_CID }]
        : []),
    ],
  });

  return { to, subject: email.subject, birthdays: birthdays.length, anniversaries: anniversaries.length };
}
