import heroImage from '../../assets/blueprint-house.png.asset.json';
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

import { BomItem, MilestoneItem, CrewItem, SupplierItem } from './OnboardingWizard';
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
  materials?: BomItem[];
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
    <div>
      {/* Hero */}
      <section className="relative w-full h-[70vh] min-h-[480px] max-h-[760px] overflow-hidden bg-slate-900">
        <img
          src={heroImage.url}
          alt="Blueprint técnico de uma casa em duas plantas, fachada e planta baixa"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      </section>

      <section className="max-w-[1440px] mx-auto px-6 pt-12 pb-10 text-center">
        <p className="text-base font-medium text-slate-900">
          {projects.length} Obras Monitoradas · BuildTrack Multi-Site
        </p>
        <h1 className="font-display text-6xl sm:text-7xl md:text-8xl text-slate-900 mt-3">
          {t.projects.title}
        </h1>
        <p className="text-base text-slate-900 max-w-2xl mx-auto mt-5">
          {t.projects.subtitle}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onNewProject}
            className="flex items-center gap-2 px-6 h-11 bg-slate-900 hover:bg-slate-600 text-white text-base font-medium rounded-full transition"
          >
            <PlusCircle className="h-4 w-4" />
            <span>{t.projects.newProject}</span>
          </button>
          {onOpenSuppliers && (
            <button
              type="button"
              onClick={onOpenSuppliers}
              className="flex items-center gap-2 px-6 h-11 border border-slate-300 hover:border-slate-900 text-slate-900 text-base font-medium rounded-full transition"
            >
              <Truck className="h-4 w-4" />
              <span>{t.projects.suppliers || 'Fornecedores'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsPricingModalOpen(true)}
            className="flex items-center gap-2 px-6 h-11 border border-slate-300 hover:border-slate-900 text-slate-900 text-base font-medium rounded-full transition"
            title="Configuração global obrigatória de regime de contratação, mão de obra e fluxo de pagamento"
          >
            <DollarSign className="h-4 w-4" />
            <span>Precificação & Pagamento</span>
            {!pricingSettings.isConfigured && <span className="w-2 h-2 rounded-full bg-amber-500" />}
          </button>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-6 pb-16 space-y-6">
      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
        <h2 className="text-2xl font-medium text-slate-900 self-start sm:self-center">Suas obras</h2>
        <div className="flex flex-col-reverse sm:flex-row items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'all' ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-900 hover:border-slate-900'
              }`}
            >
              {`${t.projects.all} (${projects.length})`}
            </button>
            <button
              onClick={() => setStatusFilter('in_progress')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'in_progress' ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-900 hover:border-slate-900'
              }`}
            >
              {t.projects.active}
            </button>
            <button
              onClick={() => setStatusFilter('at_risk')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'at_risk' ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-900 hover:border-slate-900'
              }`}
            >
              {t.atRisk}
            </button>
            <button
              onClick={() => setStatusFilter('planning')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'planning' ? 'bg-slate-900 text-white' : 'border border-slate-300 text-slate-900 hover:border-slate-900'
              }`}
            >
              {t.projects.planning}
            </button>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-900 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.projects.searchPlaceholder}
              className="w-full pl-11 pr-4 h-10 text-sm bg-slate-100 hover:bg-slate-200 rounded-full focus:outline-hidden focus:bg-slate-200 transition"
            />
          </div>
        </div>
      </div>

      {/* Projects Grid or Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="bg-slate-100 rounded-xl p-16 text-center space-y-4">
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
              className="inline-flex items-center space-x-2 px-6 h-11 bg-slate-900 hover:bg-slate-600 text-white font-medium rounded-full transition"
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
            className="bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors duration-200 p-6 flex flex-col justify-between cursor-pointer group"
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
                  <h3 className="font-display text-3xl text-slate-900">
                    {project.name}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-1 flex items-center space-x-1">
                    <Home className="h-3 w-3 text-slate-400 shrink-0" />
                    <span>{project.typology}</span>
                  </p>
                </div>

                <div>{getStatusBadge(project.status, project.criticalPathSlackDays)}</div>
              </div>

              {/* Location & Milestone info */}
              <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-100">
                <div className="flex items-center space-x-1.5 text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">{project.location}</span>
                </div>
                <div className="flex items-center space-x-1.5 text-slate-600">
                  <Layers className="h-3.5 w-3.5 text-blue-500 shrink-0" />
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
              <div className="grid grid-cols-3 gap-3 bg-white p-4 rounded-lg text-xs">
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
                  className="flex items-center space-x-1 px-4 py-2 bg-slate-900 group-hover:bg-slate-600 text-white rounded-full text-sm font-medium transition duration-150"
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

      </div>

      {/* Contractor Pricing Settings Modal */}
      <ContractorPricingSettingsModal
        isOpen={isPricingModalOpen}
        onClose={() => setIsPricingModalOpen(false)}
      />
    </div>
  );
};
