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
  PlusCircle,
  Search,
  SlidersHorizontal,
  Home,
  Layers,
  Trash2,
  Truck,
  DollarSign
} from 'lucide-react';

import { MaterialItem, MilestoneItem, CrewItem, SupplierItem } from './OnboardingWizard';
import { DocumentExtractionLog } from '../types/extractionLogs';
import { calculateExecutedProgress } from '../utils/projectProgress';
import { ContractorPricingSettingsModal } from './ContractorPricingSettingsModal';
import { getStoredContractorPricingSettings } from '../types/contractorPricing';

export interface ProjectSummary {
  id: string;
  name: string;
  code: string;
  typology: string;
  location: string;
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
  extractionLogs?: DocumentExtractionLog[];
}

interface ProjectListViewProps {
  onSelectProject: (project: ProjectSummary) => void;
  onNewProject: () => void;
  onOpenSuppliers?: () => void;
  projects?: ProjectSummary[];
  onDeleteProject?: (projectId: string) => void;
}

export const INITIAL_PROJECTS: ProjectSummary[] = [];

export const ProjectListView: React.FC<ProjectListViewProps> = ({
  onSelectProject,
  onNewProject,
  onOpenSuppliers,
  projects = [],
  onDeleteProject
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'planning' | 'at_risk'>('all');
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const pricingSettings = getStoredContractorPricingSettings();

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
      {/* Banner / Header Title */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 md:p-8 text-white shadow-md border border-slate-800 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <span className="bg-amber-500 text-slate-950 font-black text-xs px-2.5 py-0.5 rounded uppercase tracking-wide">
                BuildTrack Multi-Site
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {projects.length} Obras Monitoradas
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              {t.projects.title}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              {t.projects.subtitle}
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setIsPricingModalOpen(true)}
              className="flex items-center space-x-2 px-4 py-3 bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/30 hover:border-indigo-400 font-bold rounded-xl shadow-md transition transform hover:-translate-y-0.5 cursor-pointer"
              title="Configuração global obrigatória de regime de contratação, mão de obra e fluxo de pagamento"
            >
              <DollarSign className="h-5 w-5 text-indigo-400" />
              <span>Precificação & Pagamento</span>
              {!pricingSettings.isConfigured && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>

            {onOpenSuppliers && (
              <button
                type="button"
                onClick={onOpenSuppliers}
                className="flex items-center space-x-2 px-5 py-3 bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 hover:border-amber-400/60 font-bold rounded-xl shadow-md transition transform hover:-translate-y-0.5"
              >
                <Truck className="h-5 w-5 text-amber-400" />
                <span>{t.projects.suppliers || 'Fornecedores'}</span>
              </button>
            )}

            <button
              onClick={onNewProject}
              className="flex items-center space-x-2 px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shadow-lg transition transform hover:-translate-y-0.5"
            >
              <PlusCircle className="h-5 w-5" />
              <span>{t.projects.newProject}</span>
            </button>
          </div>
        </div>

        {/* Subtle background graphic */}
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 opacity-5 pointer-events-none">
          <Building2 className="w-80 h-80 text-white" />
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.projects.searchPlaceholder}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto">
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 mr-1 hidden sm:block" />
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t.projects.all} ({projects.length})
          </button>
          <button
            onClick={() => setStatusFilter('in_progress')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              statusFilter === 'in_progress'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t.projects.active}
          </button>
          <button
            onClick={() => setStatusFilter('at_risk')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              statusFilter === 'at_risk'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t.atRisk}
          </button>
          <button
            onClick={() => setStatusFilter('planning')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              statusFilter === 'planning'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t.projects.planning}
          </button>
        </div>
      </div>

      {/* Projects Grid or Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center space-y-4 shadow-sm">
          <div className="inline-flex p-4 bg-amber-50 rounded-full text-amber-600">
            <Building2 className="h-8 w-8" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-lg font-bold text-slate-800">
              {projects.length === 0 ? "Nenhuma obra cadastrada" : "Nenhuma obra encontrada"}
            </h3>
            <p className="text-xs text-slate-500">
              {projects.length === 0
                ? "Você ainda não possui obras cadastradas. Clique no botão abaixo para iniciar o assistente de Nova Obra e anexar seus projetos executivos."
                : "Tente alterar os termos de busca ou o filtro de status selecionado."}
            </p>
          </div>
          {projects.length === 0 && (
            <button
              onClick={onNewProject}
              className="inline-flex items-center space-x-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shadow transition"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Cadastrar Primeira Obra</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredProjects.map((project) => {
          const executedProgress = calculateExecutedProgress(project.milestones, project.progress);

          return (
          <div
            key={project.id}
            onClick={() => onSelectProject(project)}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all duration-200 p-6 flex flex-col justify-between cursor-pointer group"
          >
            <div className="space-y-4">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      {project.code}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {project.indexReference}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-amber-600 transition">
                    {project.name}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-1 flex items-center space-x-1">
                    <Home className="h-3 w-3 text-slate-400 flex-shrink-0" />
                    <span>{project.typology}</span>
                  </p>
                </div>

                <div>{getStatusBadge(project.status, project.criticalPathSlackDays)}</div>
              </div>

              {/* Location & Milestone info */}
              <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-100">
                <div className="flex items-center space-x-1.5 text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
                  <span className="truncate">{project.location}</span>
                </div>
                <div className="flex items-center space-x-1.5 text-slate-600">
                  <Layers className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                  <span className="truncate font-medium">{project.currentMilestone}</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 flex items-center space-x-1">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{t.projects.progress}</span>
                  </span>
                  <span className="font-black text-slate-900 text-sm">
                    {executedProgress.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      project.status === 'at_risk'
                        ? 'bg-rose-500'
                        : executedProgress > 70
                        ? 'bg-emerald-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${executedProgress}%` }}
                  />
                </div>
              </div>

              {/* Metric Columns */}
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">{t.projects.budget}</span>
                  <span className="font-bold text-slate-800 text-[11px] block truncate">
                    {formatCurrency(project.budgetTotal)}
                  </span>
                  <span className="text-[9px] text-slate-400 block truncate">
                    Exec: {formatCurrency(project.budgetSpent)}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 block">{t.projects.activeWorkers}</span>
                  <span className="font-bold text-slate-800 text-[11px] flex items-center space-x-1">
                    <Users className="h-3 w-3 text-slate-500" />
                    <span>{project.activeWorkers} operários</span>
                  </span>
                  <span className="text-[9px] text-slate-400 block">
                    Área: {project.areaSqm} m²
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 block">{t.projects.forecastEnd}</span>
                  <span className="font-bold text-slate-800 text-[11px] flex items-center space-x-1">
                    <Calendar className="h-3 w-3 text-slate-500" />
                    <span className="truncate">{project.expectedEndDate}</span>
                  </span>
                  <span className="text-[9px] text-slate-400 block">
                    Início: {project.startDate}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Clique para abrir o painel operacional da obra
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
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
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
                  className="flex items-center space-x-1 px-4 py-2 bg-slate-900 group-hover:bg-amber-500 group-hover:text-slate-950 text-white rounded-lg text-xs font-bold transition duration-150"
                >
                  <span>{t.projects.openProject}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
        })}
      </div>
      )}

      {/* Contractor Pricing Settings Modal */}
      <ContractorPricingSettingsModal
        isOpen={isPricingModalOpen}
        onClose={() => setIsPricingModalOpen(false)}
      />
    </div>
  );
};
