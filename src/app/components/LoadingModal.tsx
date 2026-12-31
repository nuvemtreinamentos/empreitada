import React from "react";
import { Loader2 } from "lucide-react";

export function LoadingModal({ message }: { message: string }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
      <div
        role="status"
        className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-slate-800 shadow-2xl"
      >
        <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-amber-500" />
        {message}
      </div>
    </div>
  );
}
