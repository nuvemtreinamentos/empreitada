import React from 'react';
import { ProjectSummary } from './ProjectListView';
import { MilestoneItem } from './OnboardingWizard';
import { calculateExecutedProgress } from '../utils/projectProgress';

export interface GanttViewProps {
  project?: ProjectSummary | null;
  onUpdateMilestones?: (milestones: MilestoneItem[], progress: number, currentMilestone: string) => void;
  compact?: boolean;
  onViewFullSchedule?: () => void;
}

export const GanttView: React.FC<GanttViewProps> = ({ project, onUpdateMilestones, compact, onViewFullSchedule }) => {
  const milestones = project?.milestones ?? [];
  const progress = calculateExecutedProgress(milestones, project?.progress);

  const saveMilestones = (updated: MilestoneItem[]) => {
    const current = updated.find((milestone) => milestone.status === 'in_progress')
      ?? updated.find((milestone) => milestone.status !== 'completed');
    onUpdateMilestones?.(updated, calculateExecutedProgress(updated), current?.name ?? '');
  };

  const updateProgress = (id: string, value: number) => {
    const updated = milestones.map((milestone) => {
      if (milestone.id !== id) return milestone;
      const progressPercent = Math.max(0, Math.min(100, value));
      return {
        ...milestone,
        progressPercent,
        status: progressPercent === 100 ? 'completed' as const : progressPercent === 0 ? 'pending' as const : 'in_progress' as const,
      };
    });
    saveMilestones(updated);
  };

  const updateDate = (id: string, field: 'startDate' | 'targetEndDate', value: string) => {
    saveMilestones(milestones.map((milestone) => milestone.id === id ? { ...milestone, [field]: value } : milestone));
  };

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4" aria-label="Cronograma da obra">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-800">Cronograma da obra</h3>
          <p className="text-sm text-slate-600">Avanço registrado: {progress.toFixed(1)}%</p>
        </div>
        {compact && onViewFullSchedule && <button type="button" onClick={onViewFullSchedule} className="text-sm font-bold text-amber-700">Ver cronograma completo</button>}
      </div>
      {milestones.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhuma etapa cadastrada para esta obra.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {milestones.map((milestone) => {
            const value = milestone.status === 'completed' ? 100 : milestone.status === 'pending' ? 0 : milestone.progressPercent ?? 0;
            return (
              <li key={milestone.id} className="py-2 flex flex-wrap items-center justify-between gap-3 text-sm">
                <span>
                  {milestone.name} <span className="text-slate-500">({milestone.weight}% de peso)</span>
                  {milestone.plannedCost !== undefined && (
                    <span className="block text-xs text-slate-500">
                      Custo previsto: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(milestone.plannedCost)}
                    </span>
                  )}
                </span>
                {compact ? <span>{value}%</span> : <div className="flex flex-wrap gap-3">
                  <label className="flex items-center gap-2">Início
                    <input aria-label={`Início de ${milestone.name}`} type="date" value={milestone.startDate ?? ''} max={milestone.targetEndDate || undefined}
                      onChange={(event) => updateDate(milestone.id, 'startDate', event.target.value)}
                      className="rounded border border-slate-300 px-2 py-1" />
                  </label>
                  <label className="flex items-center gap-2">Término
                    <input aria-label={`Término de ${milestone.name}`} type="date" value={milestone.targetEndDate ?? ''} min={milestone.startDate || undefined}
                      onChange={(event) => updateDate(milestone.id, 'targetEndDate', event.target.value)}
                      className="rounded border border-slate-300 px-2 py-1" />
                  </label>
                  <label className="flex items-center gap-2">Avanço (%)
                    <input aria-label={`Avanço de ${milestone.name}`} type="number" min="0" max="100" value={value}
                      onChange={(event) => updateProgress(milestone.id, Number(event.target.value))}
                      className="w-20 rounded border border-slate-300 px-2 py-1" />
                  </label>
                </div>}
              </li>
            );
          })}
        </ul>
      )}
      {!compact && <p className="text-xs text-slate-500">As datas são informadas por etapa. Caminho crítico não é calculado sem dependências entre etapas.</p>}
    </section>
  );
};

export default GanttView;
