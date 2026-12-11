import React, { useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { ProjectSummary } from './ProjectListView';
import { calculateExecutedProgress } from '../utils/projectProgress';

interface WeeklyReportModalProps {
  onClose: () => void;
  project?: ProjectSummary | null;
}

export const WeeklyReportModal: React.FC<WeeklyReportModalProps> = ({ onClose, project }) => {
  const [phone, setPhone] = useState(project?.ownerContact || '');
  const [error, setError] = useState('');
  const projectName = project?.name || 'Obra não informada';
  const projectLocation = project?.location || 'Localização não informada';
  const progress = calculateExecutedProgress(project?.milestones, project?.progress);
  const currentMilestone = project?.currentMilestone || 'Não informada';
  const materials = project?.materials || [];
  const handleWhatsApp = () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 12 || digits.length > 15) {
      setError('Informe o número com código do país e DDD.');
      return;
    }
    const text = [
      `Relatório da obra: ${projectName}`,
      `Localização: ${projectLocation}`,
      `Avanço físico: ${progress.toFixed(1)}%`,
      `Etapa atual: ${currentMilestone}`,
      `Equipe cadastrada: ${project?.activeWorkers ?? 0}`,
      `Materiais cadastrados: ${materials.length}`,
    ].join('\n');
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setError('');
  };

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
              <div>Responsável técnico: <strong>{project?.engineerName || 'Não informado'}</strong></div>
              <div>CREA/CAU: <strong>{project?.creaCau || 'Não informado'}</strong></div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-white p-2.5 rounded border">
              <span className="text-slate-400 block text-[10px]">Avanço Físico Geral</span>
              <span className="text-lg font-bold text-emerald-600">{progress.toFixed(1)}%</span>
            </div>
            <div className="bg-white p-2.5 rounded border">
              <span className="text-slate-400 block text-[10px]">Equipe cadastrada no projeto</span>
              <span className="text-lg font-bold text-slate-800">{project?.activeWorkers ?? 0} colaboradores</span>
            </div>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-1">1. Etapa atual</h3>
            <ul className="list-disc pl-4 space-y-1">
              <li>Etapa ativa: <strong>{currentMilestone}</strong>.</li>
            </ul>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-1">2. Não Conformidades & Segurança (NR-18 / NBR 6118)</h3>
            <p>Nenhuma informação de segurança ou conformidade foi registrada neste relatório.</p>
          </div>

          <div>
            <h3 className="font-bold text-slate-900 mb-1">3. Suprimentos cadastrados</h3>
            <ul className="list-disc pl-4 space-y-1">
              {materials.length > 0 ? (
                <>
                  <li>Total de <strong>{materials.length} insumos</strong> cadastrados na obra.</li>
                </>
              ) : (
                <li>Nenhum insumo extraído registrado. Anexe as pranchas executivas na etapa de configuração para gerar o cronograma de suprimentos.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="space-y-2 border-t pt-4">
          <label htmlFor="report-whatsapp" className="block text-xs font-semibold">WhatsApp do cliente (código do país e DDD)</label>
          <div className="flex flex-wrap gap-2">
            <input id="report-whatsapp" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" placeholder="+55 11 99999-9999" />
            <button type="button" onClick={handleWhatsApp} className="px-4 py-2 bg-emerald-700 text-white rounded-lg text-xs font-semibold">Abrir relatório no WhatsApp</button>
          </div>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          <p className="text-xs text-slate-500">O envio é manual e deve ser confirmado no WhatsApp. O envio recorrente automático ainda não está configurado.</p>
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
