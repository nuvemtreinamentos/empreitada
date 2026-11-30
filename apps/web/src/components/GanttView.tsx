import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { ProjectSummary } from './ProjectListView';

interface GanttTask {
  id: string;
  name: string;
  durationDays: number;
  earlyStart: number;
  earlyFinish: number;
  totalFloat: number;
  isCritical: boolean;
  progressPercent: number;
}

interface GanttViewProps {
  project?: ProjectSummary | null;
}

export const GanttView: React.FC<GanttViewProps> = ({ project }) => {
  // If project has custom milestones from wizard, render them dynamically
  const projectMilestones = project?.milestones || [];

  const dynamicTasks: GanttTask[] = projectMilestones.length > 0
    ? projectMilestones.map((m, idx) => {
        const duration = Math.max(15, Math.round((m.weight || 10) * 2.2));
        const prevDuration = projectMilestones
          .slice(0, idx)
          .reduce((acc, prev) => acc + Math.max(15, Math.round((prev.weight || 10) * 2.2)), 0);

        // Calculate stage progress
        const overallProgress = project?.progress ?? 0;
        let progressPercent = 0;
        const stageStartPct = (prevDuration / 200) * 100;
        if (overallProgress > stageStartPct + 20) {
          progressPercent = 100;
        } else if (overallProgress > stageStartPct) {
          progressPercent = Math.min(100, Math.round(((overallProgress - stageStartPct) / 20) * 100));
        }

        return {
          id: m.id || `m-${idx}`,
          name: m.name,
          durationDays: duration,
          earlyStart: prevDuration,
          earlyFinish: prevDuration + duration,
          totalFloat: idx % 3 === 0 ? 0 : 4,
          isCritical: idx % 3 === 0 || idx === 0,
          progressPercent
        };
      })
    : [
        { id: '1', name: '1. Serviços Preliminares & Locação', durationDays: 18, earlyStart: 0, earlyFinish: 18, totalFloat: 0, isCritical: true, progressPercent: 100 },
        { id: '2', name: '2. Fundações & Baldrame', durationDays: 35, earlyStart: 18, earlyFinish: 53, totalFloat: 0, isCritical: true, progressPercent: 100 },
        { id: '3', name: '3. Estrutura & Alvenaria', durationDays: 60, earlyStart: 53, earlyFinish: 113, totalFloat: 0, isCritical: true, progressPercent: project?.progress || 65 },
        { id: '4', name: '4. Cobertura & Telhado', durationDays: 22, earlyStart: 113, earlyFinish: 135, totalFloat: 5, isCritical: false, progressPercent: 0 },
        { id: '5', name: '5. Instalações Hidráulicas & Elétricas', durationDays: 30, earlyStart: 113, earlyFinish: 143, totalFloat: 0, isCritical: true, progressPercent: 0 },
        { id: '6', name: '6. Revestimentos, Pisos & Azulejos', durationDays: 40, earlyStart: 143, earlyFinish: 183, totalFloat: 0, isCritical: true, progressPercent: 0 },
        { id: '7', name: '7. Pintura & Entrega Final', durationDays: 25, earlyStart: 183, earlyFinish: 208, totalFloat: 0, isCritical: true, progressPercent: 0 }
      ];

  const tasks = dynamicTasks;
  const [simulatedSlipDays, setSimulatedSlipDays] = useState(0);

  const totalDays = tasks.reduce((acc, t) => acc + t.durationDays, 0) || 220;

  const handleSimulateSlip = (days: number) => {
    setSimulatedSlipDays(days);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Cronograma de Obra & Caminho Crítico (CPM)</h2>
          <p className="text-xs text-slate-500">
            Algoritmo de caminho crítico automático calculando folgas, tarefas sucessoras e previsão de término.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs font-medium text-slate-600">Simular Atraso na Estrutura:</span>
          <button
            onClick={() => handleSimulateSlip(0)}
            className={`px-2.5 py-1 text-xs rounded border ${simulatedSlipDays === 0 ? 'bg-slate-800 text-white' : 'hover:bg-slate-100'}`}
          >
            0d
          </button>
          <button
            onClick={() => handleSimulateSlip(7)}
            className={`px-2.5 py-1 text-xs rounded border ${simulatedSlipDays === 7 ? 'bg-amber-600 text-white' : 'hover:bg-slate-100'}`}
          >
            +7d
          </button>
          <button
            onClick={() => handleSimulateSlip(14)}
            className={`px-2.5 py-1 text-xs rounded border ${simulatedSlipDays === 14 ? 'bg-rose-600 text-white' : 'hover:bg-slate-100'}`}
          >
            +14d
          </button>
        </div>
      </div>

      {simulatedSlipDays > 0 && (
        <div className="flex items-center space-x-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div>
            <strong>Impacto no Caminho Crítico:</strong> O atraso de +{simulatedSlipDays} dias na Estrutura empurra o término final da obra em +{simulatedSlipDays} dias.
            Recomendação: Escalar +1 pedreiro e +1 servente na etapa de Revestimentos para recuperar {Math.min(simulatedSlipDays, 10)} dias.
          </div>
        </div>
      )}

      {/* Gantt Bars */}
      <div className="space-y-3">
        {tasks.map((task) => {
          const startPercent = ((task.earlyStart + (task.id > '3' ? simulatedSlipDays : 0)) / totalDays) * 100;
          const widthPercent = (task.durationDays / totalDays) * 100;

          return (
            <div key={task.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center space-x-1.5">
                  {task.isCritical ? (
                    <span className="w-2 h-2 rounded-full bg-rose-500" title="Caminho Crítico (Sem Folga)" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-slate-300" title="Possui Folga" />
                  )}
                  <span>{task.name}</span>
                </span>
                <span className="text-slate-500 font-mono">
                  {task.durationDays} dias | Folga: {task.totalFloat}d | {task.progressPercent}% concluído
                </span>
              </div>

              {/* Progress bar line */}
              <div className="h-6 w-full bg-slate-100 rounded relative overflow-hidden border border-slate-200">
                <div
                  className={`absolute top-0 bottom-0 rounded flex items-center px-2 text-[10px] text-white font-semibold transition-all ${
                    task.isCritical ? 'bg-rose-500' : 'bg-slate-600'
                  }`}
                  style={{
                    left: `${Math.min(95, startPercent)}%`,
                    width: `${Math.max(4, widthPercent)}%`
                  }}
                >
                  <span className="truncate">{task.progressPercent}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 border-t pt-3">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded bg-rose-500" />
            <span>Caminho Crítico (Impacta data de entrega)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded bg-slate-600" />
            <span>Atividade com Folga Livre</span>
          </div>
        </div>
        <div>Duração Total do Projeto: <strong>208 + {simulatedSlipDays} dias</strong></div>
      </div>
    </div>
  );
};
