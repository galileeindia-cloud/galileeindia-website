import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Save, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/adminAuth";
import { getBaptism, listBaptisms, suggestions } from "@/lib/baptisms";
import BaptismFields from "@/components/admin/BaptismFields";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { deleteBaptismAction, saveBaptismAction } from "../../../baptisms-actions";

export const metadata = { title: "Edit baptism" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditBaptismPage({ params, searchParams }: PageProps<"/admin/baptisms/[id]">) {
  await requireAdmin({ edit: true });
  const { id } = await params;
  const { error } = await searchParams;
  if (!UUID.test(id)) notFound();
  const [baptism, all] = await Promise.all([getBaptism(id), listBaptisms()]);
  if (!baptism) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/baptisms" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-900 hover:underline">
        <ArrowLeft size={16} />
        Baptism Register
      </Link>
      <h1 className="text-2xl font-bold text-blue-900">Edit: {baptism.name}</h1>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{String(error)}</p>}

      <form action={saveBaptismAction} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <input type="hidden" name="id" value={baptism.id} />
        <BaptismFields
          value={baptism}
          addresses={suggestions(all, "address")}
          ministers={suggestions(all, "baptized_by")}
          places={suggestions(all, "place")}
        />
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">
            <Save size={16} />
            Save changes
          </button>
          <Link href="/admin/baptisms" className="rounded-lg border border-gray-300 px-5 py-2.5 font-semibold text-gray-700 hover:bg-gray-50">
            Cancel
          </Link>
        </div>
      </form>

      <form action={deleteBaptismAction} className="rounded-2xl border border-red-200 bg-white p-4 sm:p-6">
        <input type="hidden" name="id" value={baptism.id} />
        <p className="mb-3 text-sm text-gray-600">Remove this entry from the register. This can&rsquo;t be undone.</p>
        <ConfirmButton
          message={`Delete the baptism entry for ${baptism.name}?`}
          className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
        >
          <Trash2 size={15} />
          Delete entry
        </ConfirmButton>
      </form>
    </div>
  );
}
