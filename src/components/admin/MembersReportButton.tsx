"use client";

import { useEffect, useState } from "react";
import { FileText, X } from "lucide-react";

/**
 * "Members Report" button: asks which titles to include (any of Mr., Mrs.,
 * Miss), then opens the printable report in a new tab.
 */
export default function MembersReportButton({ counts }: { counts: { label: string; value: string; count: number }[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(() => counts.map((c) => c.value));
  const toggle = (value: string) =>
    setPicked((now) => (now.includes(value) ? now.filter((v) => v !== value) : [...now, value]));
  const total = counts.filter((c) => picked.includes(c.value)).reduce((n, c) => n + c.count, 0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 bg-blue-900 hover:bg-blue-800 text-white font-semibold px-4 py-2 rounded-lg"
      >
        <FileText size={16} />
        Members Report
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-6"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div role="dialog" aria-modal="true" aria-label="Members report" className="w-full max-w-sm bg-white rounded-2xl shadow-2xl animate-pop-in">
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
              <h3 className="font-bold text-blue-900">Members Report</h3>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-gray-500 hover:text-gray-800">
                <X size={18} />
              </button>
            </div>
            {/* Opens the report in a new tab; this window then closes, a moment
                later, since removing the form straight away cancels the submit. */}
            <form
              action="/admin/members-report"
              method="get"
              target="_blank"
              onSubmit={() => setTimeout(() => setOpen(false), 0)}
              className="p-5 space-y-4"
            >
              <fieldset>
                <legend className="text-sm font-medium text-gray-700 mb-2">Include</legend>
                <div className="space-y-2">
                  {counts.map((c) => (
                    <label key={c.value} className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2 cursor-pointer hover:bg-gray-50 has-[:checked]:border-blue-900 has-[:checked]:bg-blue-50">
                      <input
                        type="checkbox"
                        name="title"
                        value={c.value}
                        checked={picked.includes(c.value)}
                        onChange={() => toggle(c.value)}
                        className="size-4 accent-blue-900"
                      />
                      <span className="font-semibold text-gray-900">{c.label}</span>
                      <span className="ml-auto text-sm text-gray-500">{c.count}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-sm text-gray-600">
                  {picked.length === 0 ? "Tick at least one." : `${total} member${total === 1 ? "" : "s"} selected`}
                </p>
              </fieldset>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg py-2.5 font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={picked.length === 0}
                  className="disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 rounded-lg py-2.5 font-semibold bg-blue-900 text-white hover:bg-blue-800">
                  <FileText size={16} />
                  Show Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
