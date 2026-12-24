import React from 'react';
import { MaterialReport, ReportItem, pendingReasons, sourceFiles } from '../services/materialExtraction';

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
  const pending = report.itens.filter((item) => pendingReasons(item).length > 0);

  return (
    <section aria-label="Relatório da extração" className="space-y-2 text-xs">
      <Section title="Divergências" count={report.divergencias.length} open>
        {report.divergencias.map((divergence, index) => (
          <li key={index}>
            <span className={`font-bold ${divergence.gravidade === 'bloqueante' ? 'text-rose-700' : 'text-amber-700'}`}>
              {divergence.gravidade === 'bloqueante' ? 'Bloqueante' : 'Atenção'}
            </span>
            {`: ${divergence.descricao}`}
            <span className="text-slate-500">{divergence.arquivos?.length ? ` · ${divergence.arquivos.join(', ')}` : ''}</span>
          </li>
        ))}
      </Section>

      <Section title="Itens não quantificados" count={report.itens_nao_quantificados.length} open>
        {report.itens_nao_quantificados.map((missing, index) => (
          <li key={index}><strong>{missing.item}</strong>{missing.motivo ? `: ${missing.motivo}` : ''}</li>
        ))}
      </Section>

      <Section title="Pendências" count={pending.length} open>
        {pending.map((item, index) => <ItemRow key={index} item={item} note={pendingReasons(item).join(', ')} />)}
      </Section>

      <Section title="Itens de compra" count={purchases.length}>
        {purchases.map((item, index) => <ItemRow key={index} item={item} />)}
      </Section>

      <Section title="Detalhamento (não somado à lista de compra)" count={details.length}>
        {details.map((item, index) => <ItemRow key={index} item={item} />)}
      </Section>

      <Section title="Especificações" count={report.especificacoes.length}>
        {report.especificacoes.map((specification, index) => (
          <li key={index}>
            <strong>{specification.descricao}</strong>: {specification.valor ?? 'não informado'}
            <span className="text-slate-500">{specification.arquivo ? ` · ${specification.arquivo}` : ''}</span>
          </li>
        ))}
      </Section>

      <Section title="Documentos analisados" count={report.documentos.length}>
        {report.documentos.map((document, index) => (
          <li key={index}>
            <strong>{document.arquivo ?? 'Arquivo não identificado'}</strong>
            {[
              document.disciplina,
              document.prancha && `prancha ${document.prancha}`,
              document.revisao && `revisão ${document.revisao}`,
              document.data,
              document.responsavel_tecnico,
            ].filter(Boolean).map((text) => ` · ${text}`).join('')}
          </li>
        ))}
      </Section>
    </section>
  );
};
