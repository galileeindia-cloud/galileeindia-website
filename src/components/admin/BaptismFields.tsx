import type { Baptism } from "@/lib/baptisms";
import { adminInput, adminLabel } from "@/components/admin/MemberFields";

/** The form fields shared by "Add a baptism" and the edit page. */
export default function BaptismFields({
  value,
  addresses,
  ministers,
  places,
}: {
  value?: Baptism | null;
  addresses: string[];
  ministers: string[];
  places: string[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div>
        <label htmlFor="baptism_date" className={adminLabel}>Date of baptism *</label>
        <input id="baptism_date" name="baptism_date" type="date" required defaultValue={value?.baptism_date} className={adminInput} />
      </div>
      <div>
        <label htmlFor="name" className={adminLabel}>Name *</label>
        <input id="name" name="name" required maxLength={100} defaultValue={value?.name} className={adminInput} />
      </div>
      <div>
        <label htmlFor="parents_name" className={adminLabel}>Parents&rsquo; name</label>
        <input id="parents_name" name="parents_name" maxLength={150} defaultValue={value?.parents_name ?? ""} className={adminInput} />
      </div>
      <div>
        <label htmlFor="address" className={adminLabel}>Address</label>
        <input id="address" name="address" list="baptism-addresses" maxLength={200} defaultValue={value?.address ?? ""} className={adminInput} />
        <datalist id="baptism-addresses">{addresses.map((a) => <option key={a} value={a} />)}</datalist>
      </div>
      <div>
        <label htmlFor="baptized_by" className={adminLabel}>Baptized by</label>
        <input id="baptized_by" name="baptized_by" list="baptism-ministers" maxLength={100} defaultValue={value?.baptized_by ?? ""} className={adminInput} />
        <datalist id="baptism-ministers">{ministers.map((a) => <option key={a} value={a} />)}</datalist>
      </div>
      <div>
        <label htmlFor="place" className={adminLabel}>Place of baptism</label>
        <input id="place" name="place" list="baptism-places" maxLength={100} defaultValue={value?.place ?? ""} className={adminInput} />
        <datalist id="baptism-places">{places.map((a) => <option key={a} value={a} />)}</datalist>
      </div>
    </div>
  );
}
