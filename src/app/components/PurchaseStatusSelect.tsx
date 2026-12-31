import React from "react";
import type { MaterialItem } from "./OnboardingWizard";
import {
  PURCHASE_STATUSES,
  purchaseStatus,
  setPurchaseStatus,
  type PurchaseStatus,
} from "../services/stock";

const colors: Record<PurchaseStatus, string> = {
  pending_purchase: "border-slate-300 bg-slate-50 text-slate-700",
  awaiting_delivery: "border-amber-300 bg-amber-50 text-amber-900",
  received: "border-emerald-300 bg-emerald-50 text-emerald-900",
  used: "border-sky-300 bg-sky-50 text-sky-900",
  returned: "border-rose-300 bg-rose-50 text-rose-900",
};

export function PurchaseStatusSelect({
  item,
  onChange,
}: {
  item: MaterialItem;
  onChange: (item: MaterialItem) => void;
}) {
  const status = purchaseStatus(item);
  return (
    <select
      aria-label={`Situação de ${item.name}`}
      value={status}
      onChange={(event) =>
        onChange(setPurchaseStatus(item, event.target.value as PurchaseStatus))
      }
      className={`w-full rounded-lg border px-2 py-1 text-[11px] font-semibold ${colors[status]}`}
    >
      {Object.entries(PURCHASE_STATUSES).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
