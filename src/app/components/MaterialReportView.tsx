import React from 'react';
import { MaterialReport, ReportItem, reportItemType, sourceFiles } from '../services/materialExtraction';
import { PROJECT_TYPE_KEYS, PROJECT_TYPES } from '../services/projectTypes';

const describe = (item: ReportItem) => (item.codigo ? `${item.codigo} - ${item.descricao}` : item.descricao);

const amount = (item: ReportItem) =>
  item.quantidade === null || item.quantidade === undefined
    ? item.quantidade_original || 'não informada'
    : `${item.quantidade.toLocaleString('pt-BR')} ${item.unidade ?? ''}`.trim();

const Section: React.FC<{ title: string; count: number; open?: boolean; children: React.ReactNode }> = ({
  title, count, open, children,
}) => (
  <details open={open && count > 0} className="border border-slate-200 rounded-lg bg-white">
    <summary className="cursor-pointer px-3 py-2 font-bold text-slate-800">{title} ({count})</summary>
    {count > 0 ? (
      <ul className="px-3 pb-2 space-y-1.5 max-h-60 overflow-y-auto text-slate-700">{children}</ul>
    ) : (
      <p className="px-3 pb-2 text-slate-500">Nenhum.</p>
    )}
  </details>
);

const ItemRow: React.FC<{ item: ReportItem; note?: string }> = ({ item, note }) => (
  <li>
    <strong>{describe(item)}</strong>: {amount(item)}
    <span className="text-slate-500">
      {[note, sourceFiles(item), item.observacao].filter(Boolean).map((text) => ` · ${text}`).join('')}
    </span>
  </li>
);

const GroupedItems: React.FC<{ items: ReportItem[] }> = ({ items }) => (
  <>
    {PROJECT_TYPE_KEYS.map((type) => {
      const group = items.filter((item) => reportItemType(item) === type);
      if (group.length === 0) return null;
      return (
        <li key={type} className={`border rounded-lg overflow-hidden ${PROJECT_TYPES[type].boxClass}`}>
          <h5 className={`px-2 py-1 font-bold border-b ${PROJECT_TYPES[type].headerClass}`}>
            {PROJECT_TYPES[type].boxTitle} ({group.length})
          </h5>
          <ul className="px-2 py-1.5 space-y-1.5">
            {group.map((item, index) => <ItemRow key={index} item={item} />)}
          </ul>
        </li>
      );
    })}
  </>
);

export const MaterialReportView: React.FC<{ report: MaterialReport }> = ({ report }) => {
  const purchases = report.itens.filter((item) => item.papel === 'compra');
  const details = report.itens.filter((item) => item.papel === 'detalhamento');

  return (
    <section aria-label="Relatório da extração" className="space-y-2 text-xs">
      <Section title="Itens de compra" count={purchases.length}>
        <GroupedItems items={purchases} />
      </Section>

      <Section title="Detalhamento (não somado à lista de compra)" count={details.length}>
        <GroupedItems items={details} />
      </Section>
    </section>
  );
};
