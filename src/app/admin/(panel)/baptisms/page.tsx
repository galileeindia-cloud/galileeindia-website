import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/adminAuth";
import { formatBaptismDate, listBaptisms, suggestions } from "@/lib/baptisms";
import BaptismFields from "@/components/admin/BaptismFields";
import PrintButton from "@/components/admin/PrintButton";
import { saveBaptismAction } from "../../baptisms-actions";

export const metadata = { title: "Baptisms" };

const SAVED: Record<string, string> = {
  added: "The baptism was added.",
  updated: "The changes were saved.",
  deleted: "The entry was deleted.",
};

export default async function BaptismsPage({ searchParams }: PageProps<"/admin/baptisms">) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const all = await listBaptisms();

  const years = [...new Set(all.map((b) => b.baptism_date.slice(0, 4)))];
  const year = years.includes(String(params.year)) ? String(params.year) : null;
  const rows = year ? all.filter((b) => b.baptism_date.startsWith(year)) : all;
  const saved = SAVED[String(params.saved ?? "")];
  const error = params.error ? String(params.error) : null;

  const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 print:px-2 print:text-[10px] print:text-black";
  const td = "px-3 py-2 align-top text-sm text-gray-800 print:px-2 print:py-1 print:text-[11px] print:text-black";
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-blue-900 bg-blue-900 text-white" : "border-gray-300 text-gray-700 hover:bg-gray-100"}`;

  return (
    <div className="space-y-6 print:space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <p className="hidden text-sm font-semibold uppercase tracking-wide print:block">Galilee Prayer Fellowship</p>
          <h1 className="text-2xl font-bold text-blue-900 sm:text-3xl print:text-xl print:text-black">
            Baptism Register{year ? ` — ${year}` : ""}
          </h1>
          <p className="mt-1 text-gray-600 print:text-xs print:text-black">
            {rows.length} {rows.length === 1 ? "person" : "people"} baptized
          </p>
        </div>
        <PrintButton />
      </div>

      {saved && <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 print:hidden">{saved}</p>}
      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 print:hidden">{error}</p>}

      {years.length > 1 && (
        <nav className="flex flex-wrap gap-2 print:hidden" aria-label="Filter by year">
          <Link href="/admin/baptisms" className={chip(!year)}>All years</Link>
          {years.map((y) => (
            <Link key={y} href={`/admin/baptisms?year=${y}`} className={chip(year === y)}>{y}</Link>
          ))}
        </nav>
      )}

      <section className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
        {!rows.length ? (
          <p className="px-4 py-6 text-sm text-gray-500">No baptisms recorded yet.</p>
        ) : (
          <table className="w-full border-collapse print:text-black">
            <thead className="border-b border-gray-200 bg-gray-50 print:bg-white">
              <tr>
                <th className={th}>S.No</th>
                <th className={th}>Date of baptism</th>
                <th className={th}>Name</th>
                <th className={th}>Parents&rsquo; name</th>
                <th className={th}>Address</th>
                <th className={th}>Baptized by</th>
                <th className={th}>Place</th>
                {admin.canEdit && <th className={`${th} print:hidden`}><span className="sr-only">Edit</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 print:divide-gray-300">
              {rows.map((b, i) => (
                <tr key={b.id} className="break-inside-avoid">
                  <td className={`${td} tabular-nums`}>{i + 1}</td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>{formatBaptismDate(b.baptism_date)}</td>
                  <td className={`${td} font-semibold text-gray-900`}>{b.name}</td>
                  <td className={td}>{b.parents_name ?? ""}</td>
                  <td className={td}>{b.address ?? ""}</td>
                  <td className={td}>{b.baptized_by ?? ""}</td>
                  <td className={td}>{b.place ?? ""}</td>
                  {admin.canEdit && (
                    <td className={`${td} print:hidden`}>
                      <Link
                        href={`/admin/baptisms/${b.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50"
                      >
                        <Pencil size={13} />
                        Edit
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {admin.canEdit && (
        <form action={saveBaptismAction} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 print:hidden">
          <h2 className="font-bold text-blue-900">Add a baptism</h2>
          <BaptismFields
            addresses={suggestions(all, "address")}
            ministers={suggestions(all, "baptized_by")}
            places={suggestions(all, "place")}
          />
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
            <Plus size={16} />
            Add
          </button>
        </form>
      )}
    </div>
  );
}
