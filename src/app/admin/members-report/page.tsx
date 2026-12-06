import Link from "next/link";
import { ArrowLeft, Sheet } from "lucide-react";
import { requireAdmin } from "@/lib/adminAuth";
import { getMembersReport, pickTitles, reportFileName } from "@/lib/membersReport";
import PrintReportButton from "@/components/admin/PrintReportButton";

export const dynamic = "force-dynamic";

// The page title becomes the PDF's default file name.
export async function generateMetadata({ searchParams }: PageProps<"/admin/members-report">) {
  return { title: { absolute: reportFileName(pickTitles((await searchParams).title)) } };
}

/** Printable list of members with the chosen titles, grouped under their family head. */
export default async function MembersReportPage({ searchParams }: PageProps<"/admin/members-report">) {
  await requireAdmin();
  const titles = pickTitles((await searchParams).title);
  const { families, memberCount, heading, pulledAt } = await getMembersReport(titles);
  const exportHref = `/admin/members-report/export${titles ? `?${titles.map((t) => `title=${encodeURIComponent(t)}`).join("&")}` : ""}`;

  return (
    <div className="bg-white min-h-screen print:min-h-0">
      <style>{`@page { size: A4 portrait; margin: 10mm; }`}</style>

      <div className="print:hidden sticky top-0 z-10 border-b border-gray-200 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <Link href="/admin/members" className="inline-flex items-center gap-1 text-sm text-blue-900 hover:underline mr-auto">
            <ArrowLeft size={16} />
            Back to Members
          </Link>
          <a
            href={exportHref}
            className="inline-flex items-center gap-2 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-50"
          >
            <Sheet size={16} />
            Export to Excel
          </a>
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
              {memberCount} member{memberCount === 1 ? "" : "s"} in {families.length}{" "}
              {families.length === 1 ? "family" : "families"}
            </p>
          </div>
          <p className="text-sm">Report pulled on {pulledAt}</p>
        </header>

        {memberCount === 0 ? (
          <p>No members have this title.</p>
        ) : (
          <table className="w-full border-collapse [&_td]:border [&_td]:border-gray-400 [&_th]:border [&_th]:border-gray-400 [&_td]:px-2 [&_td]:py-1 [&_th]:px-2 [&_th]:py-1">
            <colgroup>
              <col className="w-[40%]" />
              <col />
              <col className="w-[12%]" />
            </colgroup>
            <thead>
              <tr className="bg-blue-900 text-white text-left [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
                <th>Family Head</th>
                <th>Name</th>
                <th>Family</th>
              </tr>
            </thead>
            {families.map((f) => (
              // One tbody per family keeps its merged cells on one page.
              <tbody key={f.familyUuid} className="break-inside-avoid">
                {f.members.map((m, i) => (
                  <tr key={m.id} className="align-top">
                    {i === 0 && (
                      <td rowSpan={f.members.length} className="font-semibold">
                        {f.head}
                      </td>
                    )}
                    <td>{m.name}</td>
                    {i === 0 && (
                      <td rowSpan={f.members.length} className="whitespace-nowrap font-mono text-sm">
                        {f.code}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        )}
      </article>
    </div>
  );
}
