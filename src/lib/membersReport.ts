import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { CHURCH_TIME_ZONE, todayIn, toIsoDay } from "@/lib/occasions";
import { SALUTATIONS } from "@/types/familyRegistrationSchema";

// Shared by the printable Members Report and its Excel export, so both list
// exactly the same people.

interface Member {
  member_uuid: string;
  family_uuid: string;
  family_sequence_id: number;
  salutation: string | null;
  full_name: string;
  relationship: string;
}

export interface ReportFamily {
  familyUuid: string;
  code: string;
  head: string;
  members: { id: string; name: string }[];
}

const PULLED_AT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: CHURCH_TIME_ZONE,
});

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();
const withTitle = (m: Member) => tidy(m.salutation ? `${m.salutation} ${m.full_name}` : m.full_name);

/** The titles ticked (?title=Mr.&title=Mrs. ...), in the usual order; null means everyone. */
export function pickTitles(value: unknown) {
  const asked = ([] as unknown[]).concat(value ?? []);
  const titles = SALUTATIONS.filter((s) => asked.includes(s));
  return titles.length === 0 || titles.length === SALUTATIONS.length ? null : titles;
}

/** "Members-Mr-Mrs-2026-12-06": the PDF and Excel file name, without extension. */
export function reportFileName(titles: ReturnType<typeof pickTitles>) {
  const who = titles ? titles.map((t) => t.replace(".", "")).join("-") : "All";
  return `Members-${who}-${toIsoDay(todayIn())}`;
}

/** Members with the given titles, grouped by family (in family order) with each family's head. */
export async function getMembersReport(titles: ReturnType<typeof pickTitles>) {
  const res = await supabaseAdmin
    .from("members")
    .select("member_uuid, family_uuid, family_sequence_id, salutation, full_name, relationship")
    .order("family_sequence_id", { ascending: true })
    .order("sequence_id", { ascending: true });
  if (res.error) throw res.error;

  const members = (res.data ?? []) as Member[];
  const headOf = new Map(members.filter((m) => m.relationship === "head").map((m) => [m.family_uuid, m]));
  const rows = members.filter((m) => !titles || titles.includes(m.salutation as (typeof titles)[number]));

  // One group per family, so the head is shown once.
  const families: ReportFamily[] = [];
  for (const m of rows) {
    let group = families.at(-1);
    if (group?.familyUuid !== m.family_uuid) {
      const head = headOf.get(m.family_uuid);
      group = {
        familyUuid: m.family_uuid,
        code: `F-${String(m.family_sequence_id).padStart(4, "0")}`,
        head: head ? withTitle(head) : "—",
        members: [],
      };
      families.push(group);
    }
    group.members.push({ id: m.member_uuid, name: withTitle(m) });
  }

  return {
    families,
    memberCount: rows.length,
    heading: titles ? `Members: ${titles.join(", ")}` : "Members: Everyone",
    pulledAt: `${PULLED_AT.format(new Date()).replace(/\b(am|pm)\b/, (s) => s.toUpperCase())} IST`,
  };
}
