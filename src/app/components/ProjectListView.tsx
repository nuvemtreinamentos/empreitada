import React, { useState } from 'react';
import { useTranslation } from '../i18n/LanguageContext';
import {
  Building2,
  MapPin,
  Calendar,
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Search,
  SlidersHorizontal,
  Home,
  Layers,
  Trash2,
  ChevronDown,
  ChevronUp,
  Camera,
  PlusCircle,
  Truck,
  DollarSign
} from 'lucide-react';

import { MaterialItem, MilestoneItem, CrewItem, SupplierItem, ProjectParticipant } from './OnboardingWizard';
import type { MaterialReport } from '../services/materialExtraction';
import { calculateExecutedProgress } from '../utils/projectProgress';
import { ProjectWeatherRow } from './ProjectWeatherRow';

export interface ProjectSummary {
  id: string;
  name: string;
  code: string;
  typology: string;
  location: string;
  city?: string;
  state: string;
  status: 'in_progress' | 'planning' | 'completed' | 'at_risk';
  progress: number;
  budgetTotal: number;
  budgetSpent: number;
  areaSqm: number;
  startDate: string;
  expectedEndDate: string;
  activeWorkers: number;
  currentMilestone: string;
  criticalPathSlackDays: number;
  indexReference: string; // e.g. SINAPI-SP, CUB-SP
  materials?: MaterialItem[];
  milestones?: MilestoneItem[];
  crewTeam?: CrewItem[];
  preferredSuppliers?: SupplierItem[];
  extractionReport?: MaterialReport;
  pendingExtractionJobIds?: string[];
  extractionError?: string;
  description?: string;
  ownerName?: string;
  ownerContact?: string;
  engineerName?: string;
  creaCau?: string;
  engineerContact?: string;
  architectName?: string;
  architectContact?: string;
  architectRegistration?: string;
  laborPercent?: number | '';
  materialPercent?: number | '';
  otherParticipants?: ProjectParticipant[];
  lotAreaM2?: number | '';
  floorsCount?: number | '';
  referenceIndex?: string;
  taxRegime?: string;
}

interface ProjectListViewProps {
  onSelectProject: (project: ProjectSummary) => void;
  onNewProject: () => void;
  projects?: ProjectSummary[];
  onDeleteProject?: (projectId: string) => void;
}

export const INITIAL_PROJECTS: ProjectSummary[] = [];

export const ProjectListView: React.FC<ProjectListViewProps> = ({
  onSelectProject,
  onNewProject,
  projects = [],
  onDeleteProject
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'planning' | 'at_risk'>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const filteredProjects = projects.filter((proj) => {
    const matchesSearch =
      proj.name.toLowerCase().includes(search.toLowerCase()) ||
      proj.location.toLowerCase().includes(search.toLowerCase()) ||
      proj.typology.toLowerCase().includes(search.toLowerCase()) ||
      proj.code.toLowerCase().includes(search.toLowerCase());

    if (statusFilter === 'all') return matchesSearch;
    return matchesSearch && proj.status === statusFilter;
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(val);
  };

  const getStatusBadge = (status: ProjectSummary['status'], slackDays: number) => {
    switch (status) {
      case 'in_progress':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3 w-3" />
            <span>{t.onTrack}</span>
          </span>
        );
      case 'at_risk':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="h-3 w-3" />
            <span>{t.atRisk} ({slackDays}d)</span>
          </span>
        );
      case 'planning':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="h-3 w-3" />
            <span>{t.projects.planning}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <span>{t.projects.completed}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header e Ação Criar Projeto Alinhado à Direita */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Obras e Projetos</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {projects.length} {projects.length === 1 ? 'obra cadastrada' : 'obras cadastradas'} no sistema
          </p>
        </div>
        <div className="flex justify-end sm:ml-auto">
          <button
            type="button"
            onClick={onNewProject}
            className="flex items-center gap-2 px-5 h-10 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 rounded-full text-sm font-medium transition shadow-xs cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Novo Projeto</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col-reverse sm:flex-row items-center gap-3 w-full min-w-0">
        <div className="flex flex-wrap items-center gap-2 w-full min-w-0 sm:flex-1">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-5 h-10 rounded-full text-sm transition cursor-pointer ${
              statusFilter === 'all'
                ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 font-medium'
            }`}
          >
            {`${t.projects.all} (${projects.length})`}
          </button>
          <button
            onClick={() => setStatusFilter('in_progress')}
            className={`px-5 h-10 rounded-full text-sm transition cursor-pointer ${
              statusFilter === 'in_progress'
                ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 font-medium'
            }`}
          >
            {t.projects.active}
          </button>
          <button
            onClick={() => setStatusFilter('at_risk')}
            className={`px-5 h-10 rounded-full text-sm transition cursor-pointer ${
              statusFilter === 'at_risk'
                ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 font-medium'
            }`}
          >
            {t.atRisk}
          </button>
          <button
            onClick={() => setStatusFilter('planning')}
            className={`px-5 h-10 rounded-full text-sm transition cursor-pointer ${
              statusFilter === 'planning'
                ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 font-medium'
            }`}
          >
            {t.projects.planning}
          </button>
        </div>
        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="h-4 w-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.projects.searchPlaceholder}
            className="w-full pl-11 pr-4 h-10 text-sm bg-slate-100 hover:bg-slate-200 rounded-full focus:outline-hidden focus:bg-slate-200 text-slate-900 transition"
          />
        </div>
      </div>

      {/* Projects Vertical List or Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-16 text-center space-y-4">
          <div className="inline-flex p-4 bg-slate-100 rounded-full text-slate-700">
            <Building2 className="h-8 w-8" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-lg font-bold text-slate-800">
              {projects.length === 0 ? "Nenhuma obra cadastrada" : "Nenhuma obra encontrada"}
            </h3>
            <p className="text-xs text-slate-500">
              {projects.length === 0
                ? "Você ainda não possui obras cadastradas. Use o botão Novo Projeto para iniciar uma nova obra."
                : "Tente alterar os termos de busca ou o filtro de status selecionado."}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredProjects.map((project) => {
            const executedProgress = calculateExecutedProgress(project.milestones, project.progress);
            const isExpanded = !!expandedIds[project.id];

            return (
              <div
                key={project.id}
                role="article"
                aria-label={`Obra — ${project.name}`}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl shadow-xs transition overflow-hidden"
              >
                {/* Linha / Cabeçalho simplificado da obra */}
                <div
                  onClick={() => toggleExpand(project.id)}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50 transition"
                >
                  {/* Informações básicas: Código, Nome, Tipologia e Localização */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <span className="text-[11px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-1 rounded shrink-0">
                      {project.code || 'OBR'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectProject(project);
                          }}
                          className="text-base sm:text-lg font-bold text-slate-900 hover:text-slate-600 transition text-left truncate"
                          title="Clique para abrir a obra"
                        >
                          {project.name}
                        </button>
                        {project.typology && (
                          <span className="text-xs text-slate-500 flex items-center gap-1 shrink-0">
                            <Home className="h-3 w-3 text-slate-400" />
                            <span>{project.typology}</span>
                          </span>
                        )}
                      </div>
                      {project.location && (
                        <p className="text-xs text-slate-500 flex items-center gap-1 truncate mt-0.5">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate">{project.location}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Badges, Barra compacta de progresso e Chevron */}
                  <div className="flex items-center gap-3 sm:gap-4 shrink-0 justify-between md:justify-end">
                    <div>{getStatusBadge(project.status, project.criticalPathSlackDays)}</div>

                    {/* Barra Compacta de Progresso */}
                    <div className="w-28 sm:w-36 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] text-slate-400 font-medium">Progresso</span>
                        <span className="font-bold text-slate-900 text-xs">{executedProgress.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            project.status === 'at_risk'
                              ? 'bg-rose-500'
                              : executedProgress > 70
                              ? 'bg-emerald-500'
                              : 'bg-slate-900'
                          }`}
                          style={{ width: `${executedProgress}%` }}
                        />
                      </div>
                    </div>

                    {/* Botão Chevron Expansível */}
                    <button
                      type="button"
                      onClick={(e) => toggleExpand(project.id, e)}
                      className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-full transition"
                      aria-label={isExpanded ? 'Recolher detalhes da obra' : 'Expandir detalhes da obra'}
                    >
                      {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                {/* Detalhes completos expandidos */}
                <ProjectWeatherRow project={project} />
                {isExpanded && (
                  <div className="px-4 pb-5 pt-3 sm:px-6 sm:pb-6 border-t border-slate-100 bg-slate-50/60 space-y-4">
                    {/* Marco atual e Localização detalhada */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs py-2 border-b border-slate-200/60">
                      <div className="flex items-center space-x-1.5 text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span className="font-medium truncate">{project.location || 'Localização não especificada'}</span>
                      </div>
                      <div className="flex items-center space-x-1.5 text-slate-700">
                        <Layers className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">Marco atual: <strong className="font-semibold text-slate-900">{project.currentMilestone || 'Inicialização'}</strong></span>
                      </div>
                    </div>

                    {/* Barra de Progresso Completa */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 flex items-center space-x-1">
                          <TrendingUp className="h-3.5 w-3.5 text-slate-900" />
                          <span>{t.projects.progress}</span>
                        </span>
                        <span className="font-black text-slate-900 text-sm">
                          {executedProgress.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            project.status === 'at_risk'
                              ? 'bg-rose-500'
                              : executedProgress > 70
                              ? 'bg-emerald-500'
                              : 'bg-slate-900'
                          }`}
                          style={{ width: `${executedProgress}%` }}
                        />
                      </div>
                    </div>

                    {/* Painel de Métricas em 3 Colunas */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-xl border border-slate-200 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">{t.projects.budget}</span>
                        <span className="font-bold text-slate-900 text-sm block truncate mt-0.5">
                          {formatCurrency(project.budgetTotal)}
                        </span>
                        <span className="text-[10px] text-slate-500 block truncate mt-0.5">
                          Executado: {formatCurrency(project.budgetSpent)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">{t.projects.activeWorkers}</span>
                        <span className="font-bold text-slate-900 text-sm flex items-center space-x-1 mt-0.5">
                          <Users className="h-3.5 w-3.5 text-slate-600" />
                          <span>{project.activeWorkers} operários</span>
                        </span>
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          Área: {project.areaSqm} m²
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">{t.projects.forecastEnd}</span>
                        <span className="font-bold text-slate-900 text-sm flex items-center space-x-1 mt-0.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-600" />
                          <span className="truncate">{project.expectedEndDate || 'A definir'}</span>
                        </span>
                        <span className="text-[10px] text-slate-500 block mt-0.5">
                          Início: {project.startDate || 'Não informado'}
                        </span>
                      </div>
                    </div>

                    {/* Rodapé de Ações do Card Expandido */}
                    <div className="pt-2 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-400">
                        {project.indexReference ? `Referência: ${project.indexReference}` : ''}
                      </span>

                      <div className="flex items-center space-x-2">
                        {onDeleteProject && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`Tem certeza que deseja excluir a obra "${project.name}"?`)) {
                                onDeleteProject(project.id);
                              }
                            }}
                            className="p-2 border border-slate-300 bg-white text-slate-700 hover:text-rose-600 hover:border-rose-400 rounded-full transition cursor-pointer"
                            title="Excluir projeto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectProject(project);
                          }}
                          className="flex items-center space-x-1.5 px-5 py-2 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 rounded-full text-sm font-medium transition shadow-xs cursor-pointer"
                        >
                          <span>{t.projects.openProject}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
