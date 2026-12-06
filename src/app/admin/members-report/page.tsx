import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { CHURCH_TIME_ZONE, todayIn, toIsoDay } from "@/lib/occasions";
import { SALUTATIONS } from "@/types/familyRegistrationSchema";
import PrintReportButton from "@/components/admin/PrintReportButton";

export const dynamic = "force-dynamic";

/** The titles ticked (?title=Mr.&title=Mrs. ...), in the usual order; none means everyone. */
const pickTitles = (value: unknown) => {
  const asked = ([] as unknown[]).concat(value ?? []);
  const titles = SALUTATIONS.filter((s) => asked.includes(s));
  return titles.length === 0 || titles.length === SALUTATIONS.length ? null : titles;
};

// The page title becomes the PDF's default file name.
export async function generateMetadata({ searchParams }: PageProps<"/admin/members-report">) {
  const titles = pickTitles((await searchParams).title);
  const who = titles ? titles.map((t) => t.replace(".", "")).join("-") : "All";
  return { title: { absolute: `Members-${who}-${toIsoDay(todayIn())}` } };
}

interface Member {
  member_uuid: string;
  family_uuid: string;
  family_sequence_id: number;
  salutation: string | null;
  full_name: string;
  relationship: string;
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

/** Printable list of members with one title (or all), each with their family head. */
export default async function MembersReportPage({ searchParams }: PageProps<"/admin/members-report">) {
  await requireAdmin();
  const titles = pickTitles((await searchParams).title);

  const res = await supabaseAdmin
    .from("members")
    .select("member_uuid, family_uuid, family_sequence_id, salutation, full_name, relationship")
    .order("family_sequence_id", { ascending: true })
    .order("sequence_id", { ascending: true });
  if (res.error) throw res.error;

  const members = (res.data ?? []) as Member[];
  const headOf = new Map(members.filter((m) => m.relationship === "head").map((m) => [m.family_uuid, m]));
  const rows = members.filter((m) => !titles || titles.includes(m.salutation as (typeof titles)[number]));
  const pulledAt = `${PULLED_AT.format(new Date()).replace(/\b(am|pm)\b/, (s) => s.toUpperCase())} IST`;
  const heading = titles ? `Members: ${titles.join(", ")}` : "Members: Everyone";

  return (
    <div className="bg-white min-h-screen print:min-h-0">
      <style>{`@page { size: A4 portrait; margin: 10mm; }`}</style>

      <div className="print:hidden sticky top-0 z-10 border-b border-gray-200 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <Link href="/admin/members" className="inline-flex items-center gap-1 text-sm text-blue-900 hover:underline mr-auto">
            <ArrowLeft size={16} />
            Back to Members
          </Link>
          <PrintReportButton />
        </div>
        <p className="max-w-4xl mx-auto px-4 pb-3 text-xs text-gray-500">
          In the print window, choose <strong>Save as PDF</strong> (or your printer). On iPhone: Share → Print → pinch
          out the preview → Share → Save to Files.
        </p>
      </div>

      <article className="max-w-4xl mx-auto px-4 py-6 print:p-0 print:max-w-none text-black text-[15px] leading-snug">
        <header className="border-b-2 border-blue-900 pb-1 mb-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h1 className="text-xl font-bold">Galilee Prayer Fellowship · {heading}</h1>
            <p className="text-sm font-semibold">
              {rows.length} member{rows.length === 1 ? "" : "s"}
            </p>
          </div>
          <p className="text-sm">Report pulled on {pulledAt}</p>
        </header>

        {rows.length === 0 ? (
          <p>No members have this title.</p>
        ) : (
          <table className="w-full border-collapse [&_td]:border [&_td]:border-gray-400 [&_th]:border [&_th]:border-gray-400 [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_th]:py-1">
            <colgroup>
              <col className="w-[7%]" />
              <col className="w-[40%]" />
              <col />
              <col className="w-[11%]" />
            </colgroup>
            <thead>
              <tr className="bg-blue-900 text-white text-left [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
                <th>#</th>
                <th>Name</th>
                <th>Family Head</th>
                <th>Family</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const head = headOf.get(m.family_uuid);
                return (
                  <tr key={m.member_uuid} className="align-top break-inside-avoid">
                    <td className="text-right">{i + 1}</td>
                    <td className="font-semibold">{withTitle(m)}</td>
                    <td>{m.relationship === "head" ? <span className="text-gray-600">Self</span> : head ? withTitle(head) : "—"}</td>
                    <td className="whitespace-nowrap font-mono text-sm">F-{String(m.family_sequence_id).padStart(4, "0")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </article>
    </div>
  );
}
