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

import { BomItem, MilestoneItem, CrewItem, SupplierItem, ProjectParticipant } from './OnboardingWizard';
import { DocumentExtractionLog } from '../types/extractionLogs';
import { calculateExecutedProgress } from '../utils/projectProgress';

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
  description?: string;
  ownerName?: string;
  ownerContact?: string;
  engineerName?: string;
  creaCau?: string;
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
    <div className="space-y-10">
      {/* Hero Visual Banner */}
      <section className="relative w-full h-[46vh] min-h-[360px] max-h-[540px] rounded-2xl overflow-hidden bg-slate-900 shadow-xl border border-slate-800">
        <img
          src="/hero.jpg"
          alt="Construção e canteiro de obras da Empreitada"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent flex flex-col justify-end p-6 sm:p-10 text-white">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 backdrop-blur-md border border-white/20 text-white w-fit mb-3">
            <Building2 className="h-3.5 w-3.5 text-amber-400" />
            <span>{projects.length} {projects.length === 1 ? 'Obra Monitorada' : 'Obras Monitoradas'} · Empreitada Multi-Site</span>
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white max-w-3xl">
            Gestão Completa de Obras & Canteiros
          </h1>
          <p className="text-sm sm:text-base text-slate-200 max-w-2xl mt-2 leading-relaxed">
            Acompanhe o avanço físico em tempo real, automatize cotações com fornecedores da sua região, analise fotos com inteligência artificial e mantenha sua equipe e contratos sob controle.
          </p>
        </div>
      </section>

      {/* Seção de Apresentação e Pilares de Utilidade */}
      <section className="text-center max-w-4xl mx-auto space-y-6">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-wider font-bold text-slate-500">
            Plataforma Integrada para Engenheiros, Construtores e Empreiteiros
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Controle de ponta a ponta: do planejamento à entrega das chaves
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl mx-auto">
            A Empreitada conecta o canteiro ao escritório com ferramentas especializadas para o mercado brasileiro: cronograma físico-financeiro com caminho crítico, cotações automáticas de materiais, inspeção visual fotográfica com o modelo local Qwen3-VL, gestão de alojamento e alocação de equipes, e contratos jurídicos com fluxo de desembolso transparente.
          </p>
        </div>

        {/* Pilares da Plataforma */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-left pt-2">
          <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-900 font-bold">
              <Calendar className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-bold text-slate-900">Cronograma & CPM</h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              Caminho crítico, medição física executada e controle de folgas para evitar atrasos.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-900 font-bold">
              <Truck className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-bold text-slate-900">Compras & Insumos</h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              Fila de compras, catálogo de fornecedores e disparo de cotações personalizadas.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-900 font-bold">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-bold text-slate-900">Inspeção com IA</h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              Análise visual de canteiro com modelo local Qwen3-VL e histórico de evolução.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-900 font-bold">
              <Home className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-bold text-slate-900">Equipe & Alojamento</h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              Alocação de operários e busca de imóveis nas proximidades da construção.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-900 font-bold">
              <DollarSign className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-bold text-slate-900">Contratos Gov.BR</h3>
            <p className="text-[11px] text-slate-500 leading-normal">
              Minutas com validade jurídica, regimes de contratação e fluxo de pagamento.
            </p>
          </div>
        </div>

        {/* Ação rápida principal */}
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={onNewProject}
            className="flex items-center gap-2 px-7 py-3 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-full text-sm shadow-xs transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Novo Projeto (Assistente)</span>
          </button>
        </div>
      </section>

      {/* Seção de Obras: Busca, Filtros e Lista Expansível */}
      <div className="space-y-6 pt-6 border-t border-slate-200">
      {/* Filter and Search Bar */}
      <div className="flex flex-col items-stretch gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-2xl font-medium text-slate-900">Suas obras</h2>
        </div>
        <div className="flex flex-col-reverse sm:flex-row items-center gap-3 w-full min-w-0">
          <div className="flex flex-wrap items-center gap-2 w-full min-w-0 sm:flex-1">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'all' ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              {`${t.projects.all} (${projects.length})`}
            </button>
            <button
              onClick={() => setStatusFilter('in_progress')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'in_progress' ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              {t.projects.active}
            </button>
            <button
              onClick={() => setStatusFilter('at_risk')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'at_risk' ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              {t.atRisk}
            </button>
            <button
              onClick={() => setStatusFilter('planning')}
              className={`px-5 h-10 rounded-full text-sm font-medium whitespace-nowrap transition ${
                statusFilter === 'planning' ? 'bg-slate-900 text-white' : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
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
                            className="p-2 border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 rounded-full transition"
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
                          className="flex items-center space-x-1.5 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-full text-sm font-medium transition shadow-xs"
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

    </div>
  );
};
