import { supabaseAdmin } from "@/lib/supabaseAdmin";

export interface Baptism {
  id: string;
  baptism_date: string;
  name: string;
  parents_name: string | null;
  address: string | null;
  baptized_by: string | null;
  place: string | null;
}

const COLUMNS = "id, baptism_date, name, parents_name, address, baptized_by, place";

/** Newest first; entries on the same date stay in the order they were added. */
export async function listBaptisms(): Promise<Baptism[]> {
  const { data, error } = await supabaseAdmin
    .from("baptisms")
    .select(COLUMNS)
    .order("baptism_date", { ascending: false })
    .order("entry_no", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Baptism[];
}

export async function getBaptism(id: string): Promise<Baptism | null> {
  const { data, error } = await supabaseAdmin.from("baptisms").select(COLUMNS).eq("id", id).maybeSingle<Baptism>();
  if (error) throw error;
  return data;
}

const DATE = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** "2025-06-29" → "29 Jun 2025". */
export function formatBaptismDate(iso: string) {
  return DATE.format(new Date(`${iso}T00:00:00Z`));
}

/** Distinct values already used, for the form's suggestions. */
export function suggestions(rows: Baptism[], key: "address" | "baptized_by" | "place") {
  return [...new Set(rows.map((r) => r[key]).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b));
}
