"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const LIST = "/admin/baptisms";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const tidy = (value: FormDataEntryValue | null) => String(value ?? "").replace(/\s+/g, " ").trim();

/** Reads and checks the form; returns the row to save or a problem to show. */
function readBaptism(formData: FormData) {
  const date = tidy(formData.get("baptism_date"));
  const row = {
    baptism_date: date,
    name: tidy(formData.get("name")),
    parents_name: tidy(formData.get("parents_name")) || null,
    address: tidy(formData.get("address")) || null,
    baptized_by: tidy(formData.get("baptized_by")) || null,
    place: tidy(formData.get("place")) || null,
  };
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    return { problem: "Enter the date of baptism" } as const;
  if (parsed.getUTCFullYear() < 1900 || parsed.getTime() > Date.now() + 366 * 86_400_000)
    return { problem: "Check the date of baptism" } as const;
  if (!row.name) return { problem: "Enter the name" } as const;
  if (row.name.length > 100) return { problem: "Keep the name to 100 characters" } as const;
  if ((row.parents_name?.length ?? 0) > 150) return { problem: "Keep the parents' names to 150 characters" } as const;
  if ((row.address?.length ?? 0) > 200) return { problem: "Keep the address to 200 characters" } as const;
  if ((row.baptized_by?.length ?? 0) > 100) return { problem: "Keep 'Baptized by' to 100 characters" } as const;
  if ((row.place?.length ?? 0) > 100) return { problem: "Keep the place to 100 characters" } as const;
  return { row } as const;
}

const withError = (path: string, message: string) => `${path}?error=${encodeURIComponent(message)}`;

export async function saveBaptismAction(formData: FormData) {
  await requireAdmin({ edit: true });
  const id = tidy(formData.get("id"));
  if (id && !UUID.test(id)) redirect(LIST);
  const back = id ? `${LIST}/${id}` : LIST;

  const result = readBaptism(formData);
  if ("problem" in result) redirect(withError(back, result.problem!));

  const { error } = id
    ? await supabaseAdmin
        .from("baptisms")
        .update({ ...result.row, updated_at: new Date().toISOString() })
        .eq("id", id)
    : await supabaseAdmin.from("baptisms").insert(result.row);
  if (error) {
    console.error("Saving baptism failed:", error);
    redirect(withError(back, "Couldn't save. Please try again."));
  }
  revalidatePath(LIST);
  redirect(`${LIST}?saved=${id ? "updated" : "added"}`);
}

export async function deleteBaptismAction(formData: FormData) {
  await requireAdmin({ edit: true });
  const id = tidy(formData.get("id"));
  if (!UUID.test(id)) redirect(LIST);
  const { error } = await supabaseAdmin.from("baptisms").delete().eq("id", id);
  if (error) {
    console.error("Deleting baptism failed:", error);
    redirect(withError(`${LIST}/${id}`, "Couldn't delete. Please try again."));
  }
  revalidatePath(LIST);
  redirect(`${LIST}?saved=deleted`);
}
