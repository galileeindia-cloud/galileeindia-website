"use client";

import { Printer } from "lucide-react";

/** Opens the browser's print dialog (which can also "Save as PDF"). */
export default function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 print:hidden"
    >
      <Printer size={16} />
      {label}
    </button>
  );
}
