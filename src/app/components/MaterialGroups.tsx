import React, { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import type { MaterialItem } from './OnboardingWizard';
import { inferProjectType, PROJECT_TYPE_KEYS, PROJECT_TYPES, ProjectType } from '../services/projectTypes';

export const materialProjectType = (item: MaterialItem): ProjectType =>
  item.projectType ?? inferProjectType(item.sourceProject, item.category);

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

const subtotal = (items: MaterialItem[]) => items.reduce(
  (total, item) => total
    + (Number(item.quantity) || 0)
    * (1 + (Number(item.wasteFactorPercent) || 0) / 100)
    * (Number(item.estimatedUnitCost) || 0),
  0,
);

const UNITS = ['un', 'm', 'm²', 'm³', 'kg', 'ton', 'saco', 'barra', 'cx'];
const field = 'w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-amber-500';

export const EditableMaterialTable: React.FC<{
  items: MaterialItem[];
  onChange: (id: string, field: keyof MaterialItem, value: string) => void;
  onRemove: (id: string) => void;
}> = ({ items, onChange, onRemove }) => (
  <table className="w-full min-w-[720px] table-fixed text-left text-xs">
    <thead>
      <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
        <th className="px-3 py-2">Insumo / Especificação</th>
        <th className="px-1 py-2 w-24 text-right">Qtd</th>
        <th className="px-1 py-2 w-20">Un</th>
        <th className="px-1 py-2 w-24 text-right">Unit. (R$)</th>
        <th className="px-1 py-2 w-18 text-right">Perda %</th>
        <th className="px-1 py-2 w-28 text-right">Total c/ Perda</th>
        <th className="px-2 py-2 w-12"><span className="sr-only">Ações</span></th>
      </tr>
    </thead>
    <tbody className="divide-y divide-slate-100">
      {items.map((item) => (
        <tr key={item.id} className="align-top hover:bg-slate-50/60">
          <td className="px-3 py-2">
            <input
              type="text"
              aria-label="Nome do material"
              value={item.name}
              title={item.name}
              placeholder="Nome do material / especificação"
              onChange={(e) => onChange(item.id, 'name', e.target.value)}
              className={`${field} font-medium text-slate-900`}
            />
            <p className="mt-1 truncate text-[10px] text-slate-400" title={item.sourceProject}>
              {[item.category, item.sourceProject].filter(Boolean).join(' · ')}
            </p>
          </td>
          <td className="px-1 py-2">
            <input type="number" aria-label="Quantidade" value={item.quantity} min={0} step="any"
              onChange={(e) => onChange(item.id, 'quantity', e.target.value)} className={`${field} text-right font-mono font-bold`} />
          </td>
          <td className="px-1 py-2">
            <select aria-label="Unidade" value={item.unit} onChange={(e) => onChange(item.id, 'unit', e.target.value)} className={field}>
              {!UNITS.includes(item.unit) && <option value={item.unit}>{item.unit || '—'}</option>}
              {UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </select>
          </td>
          <td className="px-1 py-2">
            <input type="number" aria-label="Preço unitário" value={item.estimatedUnitCost} min={0} step="any"
              onChange={(e) => onChange(item.id, 'estimatedUnitCost', e.target.value)} className={`${field} text-right font-mono`} />
          </td>
          <td className="px-1 py-2">
            <input type="number" aria-label="Perda (%)" value={item.wasteFactorPercent || 0} min={0} max={50} title="Margem técnica de perda (%)"
              onChange={(e) => onChange(item.id, 'wasteFactorPercent', e.target.value)} className={`${field} text-right font-mono text-amber-700`} />
          </td>
          <td className="px-1 py-3 text-right font-mono font-bold text-slate-800">{currency.format(subtotal([item]))}</td>
          <td className="px-2 py-2 text-center">
            <button type="button" onClick={() => onRemove(item.id)} title="Remover material" aria-label={`Remover ${item.name}`}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg">
              <Trash2 className="h-4 w-4" />
            </button>
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

/** One isolated box per project type, so materials from different projects never share a list. */
export const MaterialGroups: React.FC<{
  items: MaterialItem[];
  onAdd?: (type: ProjectType) => void;
  /** Boxes start closed and are opened one at a time by the user. */
  collapsible?: boolean;
  children: (items: MaterialItem[]) => React.ReactNode;
}> = ({ items, onAdd, collapsible = false, children }) => {
  const [open, setOpen] = useState<ProjectType[]>([]);
  const toggle = (type: ProjectType) =>
    setOpen((current) => current.includes(type) ? current.filter((other) => other !== type) : [...current, type]);

  return (
    <div className="space-y-5">
      {PROJECT_TYPE_KEYS.map((type) => {
        const group = items.filter((item) => materialProjectType(item) === type);
        if (group.length === 0) return null;
        const { boxTitle, boxClass, headerClass } = PROJECT_TYPES[type];
        const expanded = !collapsible || open.includes(type);
        const title = (
          <>
            {boxTitle} <span className="font-medium text-xs">({group.length} {group.length === 1 ? 'item' : 'itens'})</span>
          </>
        );

        return (
          <section key={type} aria-label={boxTitle} className={`border-2 rounded-xl overflow-hidden bg-white ${boxClass}`}>
            <header className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 ${expanded ? 'border-b' : ''} ${headerClass}`}>
              <h4 className="text-sm font-bold">
                {collapsible ? (
                  <button type="button" onClick={() => toggle(type)} aria-expanded={expanded} className="flex items-center gap-1.5 text-left">
                    <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 transition ${expanded ? '' : '-rotate-90'}`} />
                    <span>{title}</span>
                  </button>
                ) : title}
              </h4>
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono font-bold">{currency.format(subtotal(group))}</span>
                {onAdd && (
                  <button type="button" onClick={() => onAdd(type)} className="flex items-center gap-1 font-semibold hover:underline">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Insumo</span>
                  </button>
                )}
              </div>
            </header>
            {expanded && <div className="overflow-x-auto">{children(group)}</div>}
          </section>
        );
      })}
    </div>
  );
};
