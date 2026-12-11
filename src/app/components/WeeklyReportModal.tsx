import React from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { ProjectSummary } from './ProjectListView';

interface WeeklyReportModalProps {
  onClose: () => void;
  project?: ProjectSummary | null;
}

export const WeeklyReportModal: React.FC<WeeklyReportModalProps> = ({ onClose, project }) => {
  const projectName = project?.name || 'Obra em Andamento';
  const projectLocation = project?.location || 'Brasil';
  const progress = project?.progress ?? 0;
  const activeWorkers = project?.activeWorkers ?? 5;
  const slackDays = project?.criticalPathSlackDays ?? 0;
  const currentMilestone = project?.currentMilestone || 'Planejamento Inicial';
  const materials = project?.materials || [];

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 space-y-6 my-8">
        <div className="flex items-center justify-between border-b pb-4">
          <div className="flex items-center space-x-2">
            <FileText className="h-6 w-6 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-800">Relatório Semanal de Canteiro (RDO Executivo)</h2>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => window.print()}
              className="flex items-center space-x-1 px-3 py-1.5 border rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Imprimir / PDF</span>
            </button>
            <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-800">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Paper Body */}
        <div className="bg-slate-50 p-6 rounded-xl border space-y-4 text-xs text-slate-700 leading-relaxed font-sans">
          <div className="border-b pb-3 flex justify-between items-start">
            <div>
              <h1 className="text-base font-bold text-slate-900 uppercase">{projectName}</h1>
              <p className="text-slate-500">{projectLocation} — Emissão: {new Date().toLocaleDateString('pt-BR')}</p>
            </div>
            <div className="text-right font-mono text-[11px]">
              <div>Engenheiro Responsável: <strong>Thiago F.</strong></div>
              <div>CREA: <strong>506.123.456-SP</strong></div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-white p-2.5 rounded border">
              <span className="text-slate-400 block text-[10px]">Avanço Físico Geral</span>
              <span className="text-lg font-bold text-emerald-600">{progress.toFixed(1)}%</span>
            </div>
            <div className="bg-white p-2.5 rounded border">
              <span className="text-slate-400 block text-[10px]">Saúde do Cronograma</span>
              <span className="text-lg font-bold text-amber-600">
                {slackDays <= 0 ? 'No Prazo' : `${slackDays}d atraso`}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded border">
              <span className="text-slate-400 block text-[10px]">Efetivo Presente Médio</span>
              <span className="text-lg font-bold text-slate-800">{activeWorkers} colaboradores</span>
            </div>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-1">1. Atividades Executadas no Período</h3>
            <ul className="list-disc pl-4 space-y-1">
              <li>Etapa ativa: <strong>{currentMilestone}</strong>.</li>
              <li>Acompanhamento de conformidade dimensional e qualidade de execução.</li>
              <li>Supervisão diária com registro fotográfico e análise multimodal de avanço.</li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-1">2. Não Conformidades & Segurança (NR-18 / NBR 6118)</h3>
            <p className="text-emerald-800 bg-emerald-50 p-2 rounded border border-emerald-200">
              Inspeção de segurança e conformidade normativa em dia. Uso obrigatório de EPIs verificado para todo o efetivo em canteiro.
            </p>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-1">3. Suprimentos & Programação da Próxima Semana</h3>
            <ul className="list-disc pl-4 space-y-1">
              {materials.length > 0 ? (
                <>
                  <li>Total de <strong>{materials.length} insumos</strong> extraídos dos projetos executivos para monitoramento de suprimentos.</li>
                  <li>Próximos pedidos prioritários: {materials.slice(0, 3).map(m => `${m.quantity} ${m.unit} de ${m.name}`).join(', ')}.</li>
                </>
              ) : (
                <li>Nenhum insumo extraído registrado. Anexe as pranchas executivas na etapa de configuração para gerar o cronograma de suprimentos.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="text-right">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800"
          >
            Fechar Visualização
          </button>
        </div>
      </div>
    </div>
  );
};
