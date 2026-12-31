import type { MaterialItem } from "../components/OnboardingWizard";

export const PURCHASE_STATUSES = {
  pending_purchase: "Pendente de compra",
  awaiting_delivery: "Comprado - Pendente Recebimento",
  received: "Comprado e Recebido",
  used: "Utilizado",
  returned: "Devolvido",
} as const;

export type PurchaseStatus = keyof typeof PURCHASE_STATUSES;

export const purchaseStatus = (item: MaterialItem): PurchaseStatus =>
  item.purchaseStatus ?? "pending_purchase";

export const isInStock = (item: MaterialItem) => purchaseStatus(item) !== "pending_purchase";

const round = (value: number) => Math.round(Math.max(0, value) * 1000) / 1000;

export const usedQuantity = (item: MaterialItem) => item.usedQuantity ?? 0;

/** Unless corrected by hand, only received material is available. */
export const availableQuantity = (item: MaterialItem) =>
  item.availableQuantity ??
  (purchaseStatus(item) === "received"
    ? round((Number(item.quantity) || 0) - usedQuantity(item))
    : 0);

export function setPurchaseStatus(item: MaterialItem, status: PurchaseStatus): MaterialItem {
  const { availableQuantity: _correction, ...rest } = item;
  if (status !== "used") return { ...rest, purchaseStatus: status };

  // Everything that was on hand is consumed; without a delivery recorded, the listed quantity.
  const total =
    purchaseStatus(item) === "received"
      ? usedQuantity(item) + availableQuantity(item)
      : Number(item.quantity) || 0;
  return { ...rest, purchaseStatus: status, usedQuantity: round(total) };
}

export function setUsedQuantity(item: MaterialItem, value: number): MaterialItem {
  const used = round(value);
  return {
    ...item,
    usedQuantity: used,
    // A manual correction keeps its difference when more material is consumed.
    ...(item.availableQuantity !== undefined && {
      availableQuantity: round(item.availableQuantity - (used - usedQuantity(item))),
    }),
  };
}

export const setAvailableQuantity = (item: MaterialItem, value: number): MaterialItem => ({
  ...item,
  availableQuantity: round(value),
});

/** Replaces the material list without discarding what is already in stock. */
export function keepStock(current: MaterialItem[], next: MaterialItem[]): MaterialItem[] {
  const stock = current.filter(isInStock);
  const ids = new Set(stock.map((item) => item.id));
  return [...stock, ...next.filter((item) => !ids.has(item.id))];
}
