import React, { useState } from 'react';
import { useTranslation } from '../i18n/LanguageContext';
import {
  Building2,
  MapPin,
  Search,
  Home,
  Trash2,
  PlusCircle
} from 'lucide-react';

import { MaterialItem, MilestoneItem, CrewItem, SupplierItem, ProjectParticipant } from './OnboardingWizard';
import type { MaterialReport } from '../services/materialExtraction';
import { calculateExecutedProgress } from '../utils/projectProgress';
import { ProjectWeatherRow } from './ProjectWeatherRow';
import { PROJECT_STAGES, ProjectStage, getProjectStage } from '../utils/projectStage';

export interface ProjectSummary {
  id: string;
  name: string;
  code: string;
  typology: string;
  location: string;
  city?: string;
  state: string;
  status: 'in_progress' | 'planning' | 'completed' | 'at_risk';
  stage?: ProjectStage;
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
  onChangeStage?: (projectId: string, stage: ProjectStage) => void;
}

export const INITIAL_PROJECTS: ProjectSummary[] = [];

export const ProjectListView: React.FC<ProjectListViewProps> = ({
  onSelectProject,
  onNewProject,
  projects = [],
  onDeleteProject,
  onChangeStage
}) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'planning' | 'at_risk'>('all');
  const filteredProjects = projects.filter((proj) => {
    const matchesSearch =
      proj.name.toLowerCase().includes(search.toLowerCase()) ||
      proj.location.toLowerCase().includes(search.toLowerCase()) ||
      proj.typology.toLowerCase().includes(search.toLowerCase()) ||
      proj.code.toLowerCase().includes(search.toLowerCase());

    if (statusFilter === 'all') return matchesSearch;
    return matchesSearch && proj.status === statusFilter;
  });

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

      {/* Quadro Kanban ou estado vazio */}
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
        <div className="flex items-start gap-3 overflow-x-auto pb-3 w-full min-w-0">
          {PROJECT_STAGES.map((stage) => {
            const stageProjects = filteredProjects.filter((project) => getProjectStage(project) === stage.id);

            return (
              <section
                key={stage.id}
                aria-label={stage.label}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain');
                  const dragged = projects.find((item) => item.id === id);
                  if (dragged && getProjectStage(dragged) !== stage.id) onChangeStage?.(id, stage.id);
                }}
                className="w-80 shrink-0 self-stretch min-h-40 rounded-xl bg-slate-100 border border-slate-200 p-2 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between px-1 py-1">
                  <h2 className="text-sm font-bold text-slate-900">{stage.label}</h2>
                  <span className="text-xs font-semibold text-slate-600 bg-white rounded-full px-2 py-0.5">
                    {stageProjects.length}
                  </span>
                </div>
          {stageProjects.map((project) => {
            const executedProgress = calculateExecutedProgress(project.milestones, project.progress);

            return (
              <div
                key={project.id}
                role="article"
                aria-label={`Obra — ${project.name}`}
                draggable
                tabIndex={0}
                onDragStart={(e) => e.dataTransfer.setData('text/plain', project.id)}
                onClick={() => onSelectProject(project)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProject(project);
                  }
                }}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl shadow-xs transition overflow-hidden cursor-pointer"
              >
                <div className="p-3 flex flex-col gap-3">
                  {/* Informações básicas: Código, Nome, Tipologia e Localização */}
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-[11px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-1 rounded shrink-0">
                      {project.code || 'OBR'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          className="text-base font-bold text-slate-900 hover:text-slate-600 transition text-left break-words cursor-pointer"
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
                    {onDeleteProject && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Tem certeza que deseja excluir a obra "${project.name}"?`)) {
                            onDeleteProject(project.id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-full transition cursor-pointer shrink-0"
                        aria-label={`Excluir obra ${project.name}`}
                        title="Excluir projeto"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                    {/* Barra Compacta de Progresso */}
                    <div className="flex flex-col gap-1">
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
                </div>

                <ProjectWeatherRow project={project} />
              </div>
            );
          })}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
