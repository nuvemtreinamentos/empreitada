import React from 'react';
import { MaterialReport, ReportItem, sourceFiles } from '../services/materialExtraction';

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

export const MaterialReportView: React.FC<{ report: MaterialReport }> = ({ report }) => {
  const purchases = report.itens.filter((item) => item.papel === 'compra');
  const details = report.itens.filter((item) => item.papel === 'detalhamento');

  return (
    <section aria-label="Relatório da extração" className="space-y-2 text-xs">
      <Section title="Itens de compra" count={purchases.length}>
        {purchases.map((item, index) => <ItemRow key={index} item={item} />)}
      </Section>

      <Section title="Detalhamento (não somado à lista de compra)" count={details.length}>
        {details.map((item, index) => <ItemRow key={index} item={item} />)}
      </Section>
    </section>
  );
};
