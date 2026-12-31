import React from "react";
import { Warehouse } from "lucide-react";
import type { MaterialItem } from "./OnboardingWizard";
import { MaterialGroups } from "./MaterialGroups";
import { PurchaseStatusSelect } from "./PurchaseStatusSelect";
import {
  availableQuantity,
  isInStock,
  setAvailableQuantity,
  setUsedQuantity,
  usedQuantity,
} from "../services/stock";

// Saved when the user leaves the field, not on every keystroke.
function QuantityInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
}) {
  return (
    <input
      key={value}
      type="number"
      min={0}
      step="any"
      aria-label={label}
      defaultValue={value}
      onBlur={(event) => {
        const next = event.target.value === "" ? NaN : Number(event.target.value);
        if (Number.isFinite(next) && next >= 0 && next !== value) onCommit(next);
        else event.target.value = String(value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
    />
  );
}

export function StockView({
  materials,
  onUpdateMaterials,
}: {
  materials: MaterialItem[];
  onUpdateMaterials: (materials: MaterialItem[]) => void;
}) {
  const stock = materials.filter(isInStock);
  const update = (changed: MaterialItem) =>
    onUpdateMaterials(materials.map((item) => (item.id === changed.id ? changed : item)));

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
      <div className="border-b pb-4">
        <h2 className="text-xl font-bold text-slate-800">Estoque da obra</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Materiais comprados, recebidos, utilizados ou devolvidos. Atualize a quantidade utilizada e a
          disponível de cada item.
        </p>
      </div>

      {stock.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-10 text-center space-y-2">
          <Warehouse className="mx-auto h-8 w-8 text-amber-500" />
          <p className="text-sm font-bold text-slate-800">Nenhum material no estoque</p>
          <p className="text-xs text-slate-500">
            Marque um item como comprado, recebido, utilizado ou devolvido na aba Materiais &amp; Suprimentos.
          </p>
        </div>
      ) : (
        <MaterialGroups items={stock}>
          {(group) => (
            <table className="w-full min-w-[720px] table-fixed text-left text-xs">
              <thead>
                <tr className="border-b bg-slate-50 text-slate-500">
                  <th className="p-3 font-semibold">Material / Especificação</th>
                  <th className="p-3 font-semibold w-56">Situação</th>
                  <th className="p-3 font-semibold w-28 text-right">Qtd da lista</th>
                  <th className="p-3 font-semibold w-32 text-right">Utilizada</th>
                  <th className="p-3 font-semibold w-32 text-right">Disponível</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {group.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="p-3 wrap-break-word">
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <span className="text-[10px] text-slate-400">{item.category || "Geral"}</span>
                    </td>
                    <td className="p-3">
                      <PurchaseStatusSelect item={item} onChange={update} />
                    </td>
                    <td className="p-3 text-right font-mono font-bold">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="p-3">
                      <QuantityInput
                        label={`Quantidade utilizada de ${item.name}`}
                        value={usedQuantity(item)}
                        onCommit={(value) => update(setUsedQuantity(item, value))}
                      />
                    </td>
                    <td className="p-3">
                      <QuantityInput
                        label={`Quantidade disponível de ${item.name}`}
                        value={availableQuantity(item)}
                        onCommit={(value) => update(setAvailableQuantity(item, value))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </MaterialGroups>
      )}
    </div>
  );
}
