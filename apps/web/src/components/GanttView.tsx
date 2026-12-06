import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  PlayCircle,
  Sliders,
  TrendingUp,
  TrendingDown,
  Check,
  ArrowRight,
  DollarSign
} from 'lucide-react';
import { ProjectSummary } from './ProjectListView';
import { MilestoneItem } from './OnboardingWizard';
import {
  getStoredContractorPricingSettings,
  calculateProjectFinancialBreakdown
} from '../types/contractorPricing';

export interface GanttViewProps {
  project?: ProjectSummary | null;
  onUpdateMilestones?: (
    updatedMilestones: MilestoneItem[],
    overallExecutedProgress: number,
    currentMilestone: string
  ) => void;
  compact?: boolean;
  onViewFullSchedule?: () => void;
}

interface EnrichedMilestone {
  id: string;
  name: string;
  weight: number;
  durationDays: number;
  earlyStart: number;
  earlyFinish: number;
  plannedStartDate: Date;
  plannedEndDate: Date;
  isCritical: boolean;
  totalFloat: number;
  status: 'pending' | 'in_progress' | 'completed';
  executedPercent: number;
  plannedPercent: number;
  deviation: number;
}

function parseProjectDate(dateStr?: string): Date {
  if (!dateStr) return new Date();
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      const [d, m, y] = parts.map(Number);
      if (d && m && y) {
        return new Date(y, m - 1, d);
      }
    }
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatDateBr(d: Date): string {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const GanttView: React.FC<GanttViewProps> = ({
  project,
  onUpdateMilestones,
  compact = false,
  onViewFullSchedule
}) => {
  // Base raw milestones from project or default standard template
  const rawMilestones: MilestoneItem[] = useMemo(() => {
    if (project?.milestones && project.milestones.length > 0) {
      return project.milestones;
    }
    return [
      { id: 'm1', name: '1. Canteiro & Terraplenagem', weight: 5, durationDays: 15, status: 'pending', progressPercent: 0 },
      { id: 'm2', name: '2. Fundações & Baldrame', weight: 15, durationDays: 35, status: 'pending', progressPercent: 0 },
      { id: 'm3', name: '3. Estrutura de Concreto Armado', weight: 25, durationDays: 60, status: 'pending', progressPercent: 0 },
      { id: 'm4', name: '4. Alvenaria de Vedação', weight: 15, durationDays: 30, status: 'pending', progressPercent: 0 },
      { id: 'm5', name: '5. Cobertura & Calhas', weight: 10, durationDays: 22, status: 'pending', progressPercent: 0 },
      { id: 'm6', name: '6. Instalações Hidráulicas & Elétricas', weight: 10, durationDays: 30, status: 'pending', progressPercent: 0 },
      { id: 'm7', name: '7. Revestimentos & Pisos', weight: 12, durationDays: 40, status: 'pending', progressPercent: 0 },
      { id: 'm8', name: '8. Pintura & Entrega Final', weight: 8, durationDays: 25, status: 'pending', progressPercent: 0 }
    ];
  }, [project?.milestones]);

  // Local state for interactive editing of milestones
  const [localMilestones, setLocalMilestones] = useState<MilestoneItem[]>(rawMilestones);
  const [simulatedSlipDays, setSimulatedSlipDays] = useState(0);
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'delayed'>('all');
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);

  // Sync with project updates if project milestones reference changes
  React.useEffect(() => {
    setLocalMilestones(rawMilestones);
  }, [rawMilestones]);

  // Project start date
  const projectStartDate = useMemo(() => {
    return parseProjectDate(project?.startDate);
  }, [project?.startDate]);

  const today = useMemo(() => new Date(), []);

  // Calculate elapsed calendar days from project start until today
  const elapsedDays = useMemo(() => {
    const diffMs = today.getTime() - projectStartDate.getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }, [projectStartDate, today]);

  // Calculate enriched milestones with planned (temporal) and executed (user confirmed) values
  const enrichedMilestones: EnrichedMilestone[] = useMemo(() => {
    let cumulativeDays = 0;

    return localMilestones.map((m, idx) => {
      const duration = m.durationDays || Math.max(15, Math.round((m.weight || 10) * 2.2));
      const earlyStart = cumulativeDays;
      const earlyFinish = earlyStart + duration;
      cumulativeDays += duration;

      const plannedStart = new Date(projectStartDate.getTime() + earlyStart * 86400000);
      const plannedEnd = new Date(projectStartDate.getTime() + earlyFinish * 86400000);

      // Temporal Planned Progress calculation:
      // Based strictly on elapsed days from project start vs stage time window
      let plannedPercent = 0;
      if (elapsedDays >= earlyFinish) {
        plannedPercent = 100;
      } else if (elapsedDays <= earlyStart) {
        plannedPercent = 0;
      } else {
        plannedPercent = Math.min(100, Math.max(0, Math.round(((elapsedDays - earlyStart) / duration) * 100)));
      }

      // User Confirmed Executed Progress:
      // Status can be: 'pending' (0%), 'in_progress' (user set), or 'completed' (100%)
      const status: 'pending' | 'in_progress' | 'completed' = m.status || 'pending';
      let executedPercent = 0;

      if (status === 'completed') {
        executedPercent = 100;
      } else if (status === 'in_progress') {
        executedPercent = m.progressPercent !== undefined && m.progressPercent > 0 ? m.progressPercent : 50;
      } else {
        // status is 'pending'
        executedPercent = 0;
      }

      const deviation = executedPercent - plannedPercent;
      const isCritical = idx % 3 === 0 || idx === 0 || idx === localMilestones.length - 1;

      return {
        id: m.id || `m-${idx}`,
        name: m.name,
        weight: m.weight || 10,
        durationDays: duration,
        earlyStart,
        earlyFinish,
        plannedStartDate: plannedStart,
        plannedEndDate: plannedEnd,
        isCritical,
        totalFloat: isCritical ? 0 : 4,
        status,
        executedPercent,
        plannedPercent,
        deviation
      };
    });
  }, [localMilestones, projectStartDate, elapsedDays, project?.progress]);

  // Total project duration
  const totalProjectDays = useMemo(() => {
    return enrichedMilestones.reduce((acc, m) => acc + m.durationDays, 0) || 208;
  }, [enrichedMilestones]);

  const totalWeight = useMemo(() => {
    return enrichedMilestones.reduce((acc, m) => acc + m.weight, 0) || 100;
  }, [enrichedMilestones]);

  // Overall Planned Progress (Temporal Weighted Average)
  const overallPlannedProgress = useMemo(() => {
    const sum = enrichedMilestones.reduce((acc, m) => acc + m.plannedPercent * (m.weight / totalWeight), 0);
    return Math.min(100, Math.max(0, Number(sum.toFixed(1))));
  }, [enrichedMilestones, totalWeight]);

  // Overall Executed Progress (User Confirmed Weighted Average)
  const overallExecutedProgress = useMemo(() => {
    const sum = enrichedMilestones.reduce((acc, m) => acc + m.executedPercent * (m.weight / totalWeight), 0);
    return Math.min(100, Math.max(0, Number(sum.toFixed(1))));
  }, [enrichedMilestones, totalWeight]);

  // Overall Schedule Deviation
  const overallDeviation = useMemo(() => {
    return Number((overallExecutedProgress - overallPlannedProgress).toFixed(1));
  }, [overallExecutedProgress, overallPlannedProgress]);

  // Synchronized Contractor Pricing & Payment Flow
  const pricingSettings = useMemo(() => getStoredContractorPricingSettings(), []);
  const financialBreakdown = useMemo(() => {
    return calculateProjectFinancialBreakdown(project?.areaSqm, project?.materials, pricingSettings);
  }, [project?.areaSqm, project?.materials, pricingSettings]);

  const contractTotalValue = pricingSettings.contractingRegime === 'labor_only'
    ? financialBreakdown.laborAmount
    : financialBreakdown.totalConstructionAmount;

  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(val || 0);
  };

  // Handlers for user confirmation on stages
  const handleUpdateStageStatus = (
    milestoneId: string,
    newStatus: 'pending' | 'in_progress' | 'completed',
    customProgress?: number
  ) => {
    const updated = localMilestones.map((m) => {
      if (m.id === milestoneId) {
        let prog = customProgress;
        if (prog === undefined) {
          if (newStatus === 'completed') prog = 100;
          else if (newStatus === 'pending') prog = 0;
          else prog = m.progressPercent && m.progressPercent > 0 && m.progressPercent < 100 ? m.progressPercent : 50;
        }
        return {
          ...m,
          status: newStatus,
          progressPercent: prog
        };
      }
      return m;
    });

    setLocalMilestones(updated);

    // Calculate new overall progress
    const sumWeight = updated.reduce((acc, m) => acc + (m.weight || 10), 0) || 100;
    const newOverall = updated.reduce((acc, m) => {
      const p = m.status === 'completed' ? 100 : m.status === 'pending' ? 0 : m.progressPercent || 50;
      return acc + p * ((m.weight || 10) / sumWeight);
    }, 0);

    // Find current active milestone
    const inProgress = updated.find((m) => m.status === 'in_progress');
    const firstPending = updated.find((m) => m.status === 'pending');
    const activeMilestoneName = inProgress ? inProgress.name : firstPending ? firstPending.name : updated[updated.length - 1]?.name || 'Concluído';

    if (onUpdateMilestones) {
      onUpdateMilestones(updated, Number(newOverall.toFixed(1)), activeMilestoneName);
    }
  };

  const handleSimulateSlip = (days: number) => {
    setSimulatedSlipDays(days);
  };

  // Filtered milestones
  const filteredMilestones = enrichedMilestones.filter((m) => {
    if (filterMode === 'active') return m.status === 'in_progress';
    if (filterMode === 'delayed') return m.deviation < 0;
    return true;
  });

  // Compact Overview Mode (Small, clean card without buttons or dates)
  if (compact) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-3.5">
        {/* Compact Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-bold text-slate-800">Cronograma da Obra</h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Resumo
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Planejado: <strong className="text-indigo-700">{overallPlannedProgress.toFixed(0)}%</strong> • Executado:{' '}
              <strong className="text-emerald-700">{overallExecutedProgress.toFixed(0)}%</strong>
            </p>
          </div>

          {onViewFullSchedule && (
            <button
              onClick={onViewFullSchedule}
              className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center space-x-1 group transition"
            >
              <span>Ver cronograma completo</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition" />
            </button>
          )}
        </div>

        {/* Compact List of Stages: Stage name, % Planejado, % Executado (No update buttons, no dates) */}
        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
          {enrichedMilestones.map((m) => {
            return (
              <div
                key={m.id}
                className="p-2 rounded-lg border border-slate-100 bg-slate-50/70 hover:bg-slate-50 transition space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 truncate pr-2 max-w-[200px] sm:max-w-[260px]">
                    {m.name}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase flex-shrink-0 ${
                      m.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : m.status === 'in_progress'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {m.status === 'completed' ? 'OK' : m.status === 'in_progress' ? 'Andamento' : 'Pendente'}
                  </span>
                </div>

                {/* Stacked Progress Bars: Planejado above, Executado below */}
                <div className="space-y-1.5 pt-0.5">
                  {/* Top Bar: Planejado */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-indigo-800 font-medium flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                        <span>Planejado</span>
                      </span>
                      <span className="font-mono text-indigo-700 font-bold">
                        {m.plannedPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-indigo-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{ width: `${m.plannedPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Bottom Bar: Executado */}
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-emerald-800 font-medium flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                        <span>Executado</span>
                      </span>
                      <span className="font-mono text-emerald-700 font-bold">
                        {m.executedPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-emerald-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          m.status === 'completed' ? 'bg-emerald-600' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${m.executedPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact Footer with Legend and Deviation */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
          <div className="flex items-center space-x-3">
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-indigo-600" />
              <span>Planejado</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Executado</span>
            </span>
          </div>

          <span
            className={`font-semibold ${
              overallDeviation >= 2
                ? 'text-blue-700'
                : overallDeviation <= -2
                ? 'text-rose-700'
                : 'text-emerald-700'
            }`}
          >
            {overallDeviation >= 2
              ? `Adiantado (+${overallDeviation.toFixed(1)}%)`
              : overallDeviation <= -2
              ? `Atrasado (${overallDeviation.toFixed(1)}%)`
              : 'No Prazo'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header with Title and Slip Simulation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-slate-800">Cronograma de Obra & Dupla Visão</h2>
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
              <Calendar className="h-3 w-3 text-indigo-600" />
              <span>Planejado vs. Executado</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            O <strong>Planejado</strong> evolui automaticamente com o tempo (início da obra vs. data de hoje). O <strong>Executado</strong> reflete as confirmações reais feitas por você.
          </p>
        </div>

        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          {/* View filter */}
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-md transition font-medium ${
                filterMode === 'all' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({enrichedMilestones.length})
            </button>
            <button
              onClick={() => setFilterMode('active')}
              className={`px-2.5 py-1 rounded-md transition font-medium ${
                filterMode === 'active' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Em Execução
            </button>
            <button
              onClick={() => setFilterMode('delayed')}
              className={`px-2.5 py-1 rounded-md transition font-medium ${
                filterMode === 'delayed' ? 'bg-white text-rose-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Atrasadas
            </button>
          </div>

          <div className="flex items-center space-x-1 bg-slate-50 border border-slate-200 rounded-lg p-1 text-xs">
            <span className="text-slate-500 text-[11px] px-1 font-medium">Simular Desvio:</span>
            <button
              onClick={() => handleSimulateSlip(0)}
              className={`px-2 py-0.5 text-xs rounded ${simulatedSlipDays === 0 ? 'bg-slate-800 text-white font-bold' : 'hover:bg-slate-200 text-slate-700'}`}
            >
              0d
            </button>
            <button
              onClick={() => handleSimulateSlip(7)}
              className={`px-2 py-0.5 text-xs rounded ${simulatedSlipDays === 7 ? 'bg-amber-600 text-white font-bold' : 'hover:bg-slate-200 text-slate-700'}`}
            >
              +7d
            </button>
            <button
              onClick={() => handleSimulateSlip(14)}
              className={`px-2 py-0.5 text-xs rounded ${simulatedSlipDays === 14 ? 'bg-rose-600 text-white font-bold' : 'hover:bg-slate-200 text-slate-700'}`}
            >
              +14d
            </button>
          </div>
        </div>
      </div>

      {/* KPI Consolidated Summary Header Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Planejado Temporal */}
        <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-indigo-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              <Clock className="h-3.5 w-3.5 text-indigo-600" />
              <span>Planejado no Tempo</span>
            </span>
            <span className="text-[10px] font-mono bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded font-bold">
              Automático
            </span>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-black text-indigo-900">{overallPlannedProgress.toFixed(1)}%</span>
            <span className="text-xs text-indigo-600 font-medium">esperado até hoje</span>
          </div>
          <div className="w-full bg-indigo-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${overallPlannedProgress}%` }}
            />
          </div>
          <span className="text-[10px] text-indigo-700/80 block">
            {elapsedDays} dias corridos desde o início ({formatDateBr(projectStartDate)})
          </span>
        </div>

        {/* KPI 2: Executado Confirmado */}
        <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-900 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Executado Confirmado</span>
            </span>
            <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
              Usuário
            </span>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-black text-emerald-900">{overallExecutedProgress.toFixed(1)}%</span>
            <span className="text-xs text-emerald-600 font-medium">realizado na obra</span>
          </div>
          <div className="w-full bg-emerald-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${overallExecutedProgress}%` }}
            />
          </div>
          <span className="text-[10px] text-emerald-700/80 block">
            Soma ponderada das confirmações dadas pelo usuário
          </span>
        </div>

        {/* KPI 3: Desvio da Obra */}
        <div className={`border rounded-xl p-4 shadow-2xs space-y-2 ${
          overallDeviation >= 2
            ? 'bg-blue-50/60 border-blue-200 text-blue-900'
            : overallDeviation <= -2
            ? 'bg-rose-50/60 border-rose-200 text-rose-900'
            : 'bg-slate-50 border-slate-200 text-slate-800'
        }`}>
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              {overallDeviation >= 2 ? (
                <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
              ) : overallDeviation <= -2 ? (
                <TrendingDown className="h-3.5 w-3.5 text-rose-600" />
              ) : (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>Status do Prazo</span>
            </span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
              overallDeviation >= 2
                ? 'bg-blue-100 text-blue-800'
                : overallDeviation <= -2
                ? 'bg-rose-100 text-rose-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}>
              {overallDeviation >= 2 ? 'Adiantado' : overallDeviation <= -2 ? 'Atrasado' : 'No Prazo'}
            </span>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className={`text-2xl font-black ${
              overallDeviation >= 2 ? 'text-blue-700' : overallDeviation <= -2 ? 'text-rose-700' : 'text-emerald-700'
            }`}>
              {overallDeviation >= 0 ? `+${overallDeviation.toFixed(1)}%` : `${overallDeviation.toFixed(1)}%`}
            </span>
            <span className="text-xs text-slate-500 font-medium">desvio físico</span>
          </div>
          <span className="text-[10px] text-slate-500 block leading-tight">
            {overallDeviation >= 2
              ? 'Avanço físico executado acima do cronograma esperado.'
              : overallDeviation <= -2
              ? `Executado está ${Math.abs(overallDeviation).toFixed(1)}% abaixo do planejado temporal.`
              : 'Execução em perfeito alinhamento com a meta prevista.'}
          </span>
        </div>

        {/* KPI 4: Duração e Término */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>Duração Total</span>
            </span>
            <span className="text-[10px] font-mono bg-slate-200 text-slate-800 px-2 py-0.5 rounded font-bold">
              CPM
            </span>
          </div>
          <div className="flex items-baseline space-x-1.5">
            <span className="text-2xl font-black text-slate-900">{totalProjectDays + simulatedSlipDays}</span>
            <span className="text-xs text-slate-500 font-medium">dias corridos</span>
          </div>
          <span className="text-[10px] text-slate-500 block">
            Término previsto: <strong>{formatDateBr(new Date(projectStartDate.getTime() + (totalProjectDays + simulatedSlipDays) * 86400000))}</strong>
          </span>
          <span className="text-[10px] text-slate-400 block">
            {elapsedDays} dias passados ({Math.min(100, Math.round((elapsedDays / totalProjectDays) * 100))}% do tempo total)
          </span>
        </div>
      </div>

      {/* Synchronized Physical-Financial Schedule Banner */}
      <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl shadow-xs border border-indigo-900/60 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-800/80 pb-2.5">
          <div className="flex items-center space-x-2">
            <DollarSign className="h-4 w-4 text-amber-400" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-amber-300">
              Desembolsos Financeiros Sincronizados ({financialBreakdown.regimeLabel})
            </h3>
          </div>
          <span className="text-[11px] text-indigo-200">
            {pricingSettings.paymentFlow.downPaymentPercent}% Sinal + {pricingSettings.paymentFlow.milestonePaymentPercent}% Medições + {pricingSettings.paymentFlow.retentionGuaranteePercent}% Retenção ({financialBreakdown.paymentFlowFrequencyLabel})
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
            <span className="text-[10px] text-indigo-300 block uppercase">
              {pricingSettings.contractingRegime === 'labor_only' ? 'Mão de Obra Contratada' : 'Valor Total Empreitada'}
            </span>
            <span className="text-sm font-extrabold text-white font-mono">{formatBRL(contractTotalValue)}</span>
          </div>

          <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
            <span className="text-[10px] text-indigo-300 block uppercase">Liberado por Execução</span>
            <span className="text-sm font-extrabold text-emerald-300 font-mono">
              {formatBRL(contractTotalValue * (overallExecutedProgress / 100))}
            </span>
            <span className="text-[9px] text-slate-300 block mt-0.5">{overallExecutedProgress.toFixed(1)}% executado</span>
          </div>

          <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
            <span className="text-[10px] text-indigo-300 block uppercase">A Liberar (Saldo)</span>
            <span className="text-sm font-extrabold text-amber-300 font-mono">
              {formatBRL(Math.max(0, contractTotalValue * (1 - overallExecutedProgress / 100)))}
            </span>
            <span className="text-[9px] text-slate-300 block mt-0.5">{(100 - overallExecutedProgress).toFixed(1)}% pendente</span>
          </div>

          <div className="bg-white/10 p-2.5 rounded-lg border border-white/10">
            <span className="text-[10px] text-indigo-300 block uppercase">Retenção de Garantia</span>
            <span className="text-sm font-extrabold text-indigo-200 font-mono">
              {formatBRL(contractTotalValue * (pricingSettings.paymentFlow.retentionGuaranteePercent / 100))}
            </span>
            <span className="text-[9px] text-slate-300 block mt-0.5">Habite-se / Chaves</span>
          </div>
        </div>
      </div>

      {simulatedSlipDays > 0 && (
        <div className="flex items-center space-x-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 shadow-xs">
          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div className="leading-relaxed">
            <strong>Impacto no Caminho Crítico:</strong> O atraso simulado de +{simulatedSlipDays} dias empurra o término final da obra para{' '}
            <strong>{formatDateBr(new Date(projectStartDate.getTime() + (totalProjectDays + simulatedSlipDays) * 86400000))}</strong>.
            Recomendação: Escalar equipe adicional nas etapas seguintes do caminho crítico para compensar {Math.min(simulatedSlipDays, 10)} dias.
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-4 text-slate-600">
          <div className="flex items-center space-x-1.5">
            <div className="w-3.5 h-3.5 bg-indigo-600 rounded" />
            <span className="font-semibold text-slate-800">Planejado (Temporal)</span>
            <span className="text-[11px] text-slate-400">(Avança automaticamente com o tempo)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <div className="w-3.5 h-3.5 bg-emerald-500 rounded" />
            <span className="font-semibold text-slate-800">Executado (Confirmado)</span>
            <span className="text-[11px] text-slate-400">(Definido por você em cada etapa)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span>Caminho Crítico (Sem Folga)</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 font-mono">
          Data Base de Hoje: <strong>{formatDateBr(today)}</strong>
        </div>
      </div>

      {/* Milestones Schedule List with Confirmation Buttons & Dual Progress Bars */}
      <div className="space-y-4">
        {filteredMilestones.map((m) => {
          const isDelayed = m.deviation < -2;
          const isAhead = m.deviation > 2;
          const isEditing = editingMilestoneId === m.id;

          return (
            <div
              key={m.id}
              className={`border rounded-xl p-4 transition-all space-y-3 ${
                m.status === 'in_progress'
                  ? 'border-amber-300 bg-amber-50/20 shadow-xs'
                  : m.status === 'completed'
                  ? 'border-slate-200 bg-slate-50/50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              {/* Stage Header Info and Actions */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2 flex-wrap">
                    {m.isCritical ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" title="Caminho Crítico (Sem Folga)" />
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" title="Possui Folga Livre" />
                    )}
                    <h3 className="font-bold text-slate-900 text-sm">{m.name}</h3>

                    {/* Stage Status Badge */}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        m.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : m.status === 'in_progress'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300 animate-pulse'
                          : 'bg-slate-100 text-slate-600 border border-slate-300'
                      }`}
                    >
                      {m.status === 'completed'
                        ? 'Concluída'
                        : m.status === 'in_progress'
                        ? 'Em Execução'
                        : 'Pendente'}
                    </span>

                    {/* Deviation Badge */}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                        m.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : isDelayed
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : isAhead
                          ? 'bg-blue-100 text-blue-800 border border-blue-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {m.status === 'completed'
                        ? 'Finalizada'
                        : isDelayed
                        ? `Atrasada (${m.deviation.toFixed(0)}%)`
                        : isAhead
                        ? `Adiantada (+${m.deviation.toFixed(0)}%)`
                        : 'No Prazo'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 text-xs text-slate-500 flex-wrap gap-y-1">
                    <span>
                      Duração: <strong>{m.durationDays} dias</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Período Planejado: <strong>{formatDateBr(m.plannedStartDate)}</strong> até{' '}
                      <strong>{formatDateBr(m.plannedEndDate)}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Peso no Orçamento: <strong>{m.weight}%</strong>
                    </span>
                    <span>•</span>
                    <span className="text-indigo-900 font-semibold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 text-[11px]">
                      Parcela: <strong>{formatBRL((m.weight / totalWeight) * contractTotalValue * (pricingSettings.paymentFlow.milestonePaymentPercent / 100))}</strong>
                      {m.executedPercent > 0 && (
                        <span className="text-emerald-700 ml-1">
                          (Liberado: {formatBRL((m.weight / totalWeight) * contractTotalValue * (pricingSettings.paymentFlow.milestonePaymentPercent / 100) * (m.executedPercent / 100))})
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Status Confirmation Buttons for the User */}
                <div className="flex items-center space-x-1.5 self-start md:self-auto flex-wrap gap-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">Confirmar Status:</span>
                  <button
                    onClick={() => handleUpdateStageStatus(m.id, 'pending')}
                    className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      m.status === 'pending'
                        ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                    title="Marcar como Pendente (0% executado)"
                  >
                    <Clock className="h-3 w-3" />
                    <span>Pendente</span>
                  </button>

                  <button
                    onClick={() => handleUpdateStageStatus(m.id, 'in_progress')}
                    className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      m.status === 'in_progress'
                        ? 'bg-amber-500 text-slate-950 border-amber-500 font-bold shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                    title="Marcar como Em Execução"
                  >
                    <PlayCircle className="h-3 w-3" />
                    <span>Em Execução</span>
                  </button>

                  <button
                    onClick={() => handleUpdateStageStatus(m.id, 'completed')}
                    className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      m.status === 'completed'
                        ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                    title="Marcar como Concluída (100% executado)"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Concluída</span>
                  </button>

                  {m.status === 'in_progress' && (
                    <button
                      onClick={() => setEditingMilestoneId(isEditing ? null : m.id)}
                      className={`p-1 rounded-lg border text-xs transition ${
                        isEditing ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-100'
                      }`}
                      title="Ajustar percentual executado"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* In-Execution Custom Percent Adjustment Control */}
              {(isEditing || (m.status === 'in_progress' && m.executedPercent === 50)) && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-950">Ajustar percentual executado desta etapa:</span>
                    <span className="font-mono font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                      {m.executedPercent}% executado
                    </span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <input
                      type="range"
                      min="1"
                      max="99"
                      value={m.executedPercent}
                      onChange={(e) => handleUpdateStageStatus(m.id, 'in_progress', Number(e.target.value))}
                      className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                    />
                    <div className="flex items-center space-x-1 flex-shrink-0">
                      {[25, 50, 75].map((preset) => (
                        <button
                          key={preset}
                          onClick={() => handleUpdateStageStatus(m.id, 'in_progress', preset)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                            m.executedPercent === preset
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                          }`}
                        >
                          {preset}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Dual Progress Bars (Planejado vs Executado) */}
              <div className="space-y-1.5 pt-1">
                {/* Track 1: Planejado no Tempo */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-indigo-900 font-semibold flex items-center space-x-1">
                      <span className="w-2 h-2 rounded-full bg-indigo-600" />
                      <span>Planejado no Tempo (Meta Temporal):</span>
                    </span>
                    <span className="font-mono font-bold text-indigo-700">
                      {m.plannedPercent}% {m.plannedPercent === 100 ? '(Deveria estar 100% pronta)' : m.plannedPercent === 0 ? '(Início futuro)' : '(Em andamento no tempo)'}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-indigo-50 rounded-md overflow-hidden border border-indigo-200 relative">
                    <div
                      className="h-full bg-indigo-600 rounded-md transition-all duration-500"
                      style={{ width: `${m.plannedPercent}%` }}
                    />
                  </div>
                </div>

                {/* Track 2: Executado Confirmado pelo Usuário */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-emerald-900 font-semibold flex items-center space-x-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Executado Real (Confirmado pelo Usuário):</span>
                    </span>
                    <span className="font-mono font-bold text-emerald-700">
                      {m.executedPercent}% confirmado
                    </span>
                  </div>
                  <div className="h-3 w-full bg-emerald-50 rounded-md overflow-hidden border border-emerald-200 relative">
                    <div
                      className={`h-full rounded-md transition-all duration-500 ${
                        m.status === 'completed'
                          ? 'bg-emerald-600'
                          : m.status === 'in_progress'
                          ? 'bg-emerald-500'
                          : 'bg-slate-300'
                      }`}
                      style={{ width: `${m.executedPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 border-t pt-4 gap-2">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded bg-indigo-600" />
            <span>Planejado (Cálculo Contínuo de Dias)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500" />
            <span>Executado (Confirmações Salvas)</span>
          </div>
        </div>
        <div>
          Total de Etapas: <strong>{enrichedMilestones.length}</strong> • Duração Total: <strong>{totalProjectDays + simulatedSlipDays} dias</strong>
        </div>
      </div>
    </div>
  );
};
export default GanttView;

