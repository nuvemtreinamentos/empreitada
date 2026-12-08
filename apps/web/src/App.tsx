import React, { useState } from 'react';
import { LanguageProvider, useTranslation } from './i18n/LanguageContext';
import { ProjectListView, ProjectSummary } from './components/ProjectListView';
import { OnboardingWizard, WizardFormData, BomItem, MilestoneItem } from './components/OnboardingWizard';
import { GanttView } from './components/GanttView';
import { CrewCapacityView } from './components/CrewCapacityView';
import { ProcurementQueueView } from './components/ProcurementQueueView';
import { PhotoAnalysisTimelineView } from './components/PhotoAnalysisTimelineView';
import { SuppliersManagementView } from './components/SuppliersManagementView';
import { WorkerHousingView } from './components/WorkerHousingView';
import { WeeklyReportModal } from './components/WeeklyReportModal';
import { DocumentExtractionLog } from './types/extractionLogs';
import { calculateExecutedProgress } from './utils/projectProgress';
import {
  Building2,
  Users,
  Package,
  FileText,
  Languages,
  PlusCircle,
  TrendingUp,
  Clock,
  ArrowLeft,
  Layers,
  MapPin,
  Truck
} from 'lucide-react';

const STORAGE_KEY = 'buildtrack_projects';

const DashboardContent: React.FC = () => {
  const { t, locale, setLocale } = useTranslation();

  // Persistent list of projects initialized from localStorage
  const [projects, setProjects] = useState<ProjectSummary[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse cached projects:', e);
    }
    return [];
  });

  // By default, selectedProject starts as null so initial load shows only the list of projects
  const [selectedProject, setSelectedProject] = useState<ProjectSummary | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'gantt' | 'procurement' | 'crews' | 'housing' | 'photos' | 'approvals' | 'contract'>('dashboard');
  const [showWizard, setShowWizard] = useState(false);
  const [showSuppliers, setShowSuppliers] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const handleSelectProject = (project: ProjectSummary) => {
    setSelectedProject(project);
    setShowSuppliers(false);
    setActiveTab('dashboard');
  };

  const handleBackToProjects = () => {
    setSelectedProject(null);
    setShowSuppliers(false);
    setActiveTab('dashboard');
  };

  const handleCreateProject = (formData: WizardFormData) => {
    const totalWorkers = formData.crewTeam.reduce((acc, c) => acc + (Number(c.count) || 0), 0);
    const firstMilestone = formData.milestones[0]?.name || '1. Canteiro de Obras & Terraplenagem';
    const locationStr = `${formData.neighborhood ? `${formData.neighborhood}, ` : ''}${formData.city}, ${formData.state}`;
    const indexRef = `${formData.referenceIndex}-${formData.state} (${formData.taxRegime === 'desonerado' ? 'Desonerado' : 'Não Desonerado'})`;

    const newProject: ProjectSummary = {
      id: `proj-${Date.now()}`,
      name: formData.name || 'Nova Obra',
      code: formData.code || `OBR-${new Date().getFullYear()}`,
      typology: formData.typology || 'Residencial Unifamiliar',
      location: locationStr,
      state: formData.state || 'SP',
      status: 'planning',
      progress: 0.0,
      budgetTotal: Number(formData.budget) || 500000,
      budgetSpent: 0,
      areaSqm: Number(formData.totalAreaM2) || 200,
      startDate: formData.startDate ? formData.startDate.split('-').reverse().join('/') : new Date().toLocaleDateString('pt-BR'),
      expectedEndDate: formData.targetEndDate ? formData.targetEndDate.split('-').reverse().join('/') : '31/12/2027',
      activeWorkers: totalWorkers > 0 ? totalWorkers : 5,
      currentMilestone: firstMilestone,
      criticalPathSlackDays: 0,
      indexReference: indexRef,
      materials: formData.initialMaterials || [],
      extractionLogs: formData.extractionLogs || [],
      milestones: formData.milestones || [],
      crewTeam: formData.crewTeam || [],
      preferredSuppliers: formData.preferredSuppliers || []
    };

    const updatedProjects = [newProject, ...projects];
    setProjects(updatedProjects);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedProjects));
    } catch (e) {
      console.error('Failed to save project to localStorage:', e);
    }

    setShowWizard(false);
    setSelectedProject(newProject);
    setActiveTab('dashboard');
  };

  const handleDeleteProject = (projectId: string) => {
    const updated = projects.filter((p) => p.id !== projectId);
    setProjects(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update projects after deletion:', e);
    }
    if (selectedProject?.id === projectId) {
      setSelectedProject(null);
    }
  };

  const handleUpdateProjectMaterials = (
    projectId: string,
    updatedMaterials: BomItem[],
    logs?: DocumentExtractionLog[]
  ) => {
    const updated = projects.map((p) => {
      if (p.id === projectId) {
        return {
          ...p,
          materials: updatedMaterials,
          extractionLogs: logs && logs.length > 0 ? logs : p.extractionLogs
        };
      }
      return p;
    });
    setProjects(updated);
    if (selectedProject?.id === projectId) {
      setSelectedProject((prev) =>
        prev
          ? {
              ...prev,
              materials: updatedMaterials,
              extractionLogs: logs && logs.length > 0 ? logs : prev.extractionLogs
            }
          : null
      );
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update project materials:', e);
    }
  };

  const handleUpdateProjectMilestones = (
    projectId: string,
    updatedMilestones: MilestoneItem[],
    newProgress: number,
    currentMilestone: string
  ) => {
    const updated = projects.map((p) => {
      if (p.id === projectId) {
        return {
          ...p,
          milestones: updatedMilestones,
          progress: Number(newProgress.toFixed(1)),
          currentMilestone: currentMilestone || p.currentMilestone,
          status: (newProgress >= 100 ? 'completed' : newProgress > 0 ? 'in_progress' : p.status) as ProjectSummary['status']
        };
      }
      return p;
    });
    setProjects(updated);
    if (selectedProject?.id === projectId) {
      setSelectedProject((prev) =>
        prev
          ? {
              ...prev,
              milestones: updatedMilestones,
              progress: Number(newProgress.toFixed(1)),
              currentMilestone: currentMilestone || prev.currentMilestone,
              status: (newProgress >= 100 ? 'completed' : newProgress > 0 ? 'in_progress' : prev.status) as ProjectSummary['status']
            }
          : null
      );
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update project milestones:', e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {/* If in project view, show ← Projetos back button */}
            {selectedProject ? (
              <button
                onClick={handleBackToProjects}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 hover:text-amber-300 rounded-lg text-xs font-bold border border-slate-700 transition"
                title="Voltar para a lista de todas as obras"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{t.projects.backToProjects}</span>
              </button>
            ) : (
              <div className="bg-amber-500 p-2 rounded-lg text-slate-950 font-black flex items-center justify-center">
                <Building2 className="h-5 w-5" />
              </div>
            )}

            <div>
              <div className="flex items-center space-x-2">
                <span className="text-lg font-black tracking-tight text-white flex items-center space-x-1.5">
                  <span>{t.appName}</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded font-mono">v1.0-PRO</span>
                </span>
                {selectedProject && (
                  <span className="hidden sm:inline-flex items-center space-x-1 text-xs text-slate-300 font-semibold bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700">
                    <span className="text-amber-400">/</span>
                    <span className="truncate max-w-[200px]">{selectedProject.name}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-none">
                {selectedProject ? `${selectedProject.typology} • ${selectedProject.location}` : t.appSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 sm:space-x-4">
            {selectedProject && (
              <button
                onClick={() => setShowReport(true)}
                className="hidden sm:flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold border border-slate-700 transition"
              >
                <FileText className="h-3.5 w-3.5 text-amber-400" />
                <span>{t.nav.report}</span>
              </button>
            )}

            <button
              onClick={() => setShowWizard(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold shadow-sm transition"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{t.nav.onboarding}</span>
            </button>

            {/* Language switch */}
            <div className="flex items-center space-x-1 bg-slate-800 p-1 rounded-lg border border-slate-700 text-xs">
              <Languages className="h-3.5 w-3.5 text-slate-400 ml-1" />
              <button
                onClick={() => setLocale('pt-BR')}
                className={`px-2 py-0.5 rounded ${locale === 'pt-BR' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300'}`}
              >
                PT
              </button>
              <button
                onClick={() => setLocale('en')}
                className={`px-2 py-0.5 rounded ${locale === 'en' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300'}`}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs - Only shown when inside a project */}
        {selectedProject && (
          <div className="max-w-7xl mx-auto px-4 flex space-x-1 overflow-x-auto text-xs font-medium border-t border-slate-800 pt-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 border-b-2 transition ${
                activeTab === 'dashboard' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.nav.dashboard}
            </button>
            <button
              onClick={() => setActiveTab('gantt')}
              className={`px-4 py-2 border-b-2 transition ${
                activeTab === 'gantt' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.nav.gantt}
            </button>
            <button
              onClick={() => setActiveTab('procurement')}
              className={`px-4 py-2 border-b-2 transition ${
                activeTab === 'procurement' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.nav.procurement}
            </button>
            <button
              onClick={() => setActiveTab('crews')}
              className={`px-4 py-2 border-b-2 transition ${
                activeTab === 'crews' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.nav.crews}
            </button>
            <button
              onClick={() => setActiveTab('photos')}
              className={`px-4 py-2 border-b-2 transition ${
                activeTab === 'photos' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.nav.photos}
            </button>
            <button
              onClick={() => setActiveTab('approvals')}
              className={`px-4 py-2 border-b-2 transition flex items-center space-x-1 ${
                activeTab === 'approvals' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{t.nav.approvals}</span>
              <span className="w-2 h-2 rounded-full bg-amber-400" />
            </button>
            <button
              onClick={() => setActiveTab('contract')}
              className={`px-4 py-2 border-b-2 transition flex items-center space-x-1.5 ${
                activeTab === 'contract' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{t.nav.contract}</span>
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono font-bold">
                WhatsApp
              </span>
            </button>
            <button
              onClick={() => setActiveTab('housing')}
              className={`px-4 py-2 border-b-2 transition flex items-center space-x-1.5 ${
                activeTab === 'housing' ? 'border-amber-500 text-amber-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{t.nav.housing || 'Alojamento da Equipe'}</span>
              <span className="text-[9px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.2 rounded font-mono font-bold">
                MCP
              </span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 py-6 w-full flex-1">
        {showWizard ? (
          <OnboardingWizard
            onComplete={handleCreateProject}
            onCancel={() => setShowWizard(false)}
          />
        ) : showSuppliers ? (
          <SuppliersManagementView
            projects={projects}
            onBack={() => setShowSuppliers(false)}
            onUpdateProjectMaterials={(projId, mats) => handleUpdateProjectMaterials(projId, mats)}
            initialProjectId={selectedProject?.id}
          />
        ) : !selectedProject ? (
          /* Initial Load: Only Project List View */
          <ProjectListView
            projects={projects}
            onSelectProject={handleSelectProject}
            onNewProject={() => setShowWizard(true)}
            onOpenSuppliers={() => setShowSuppliers(true)}
            onDeleteProject={handleDeleteProject}
          />
        ) : (
          /* Project Selected: Detailed Operational Dashboard */
          <>
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                {/* Active Project Breadcrumb Header */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={handleBackToProjects}
                      className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition"
                      title="Voltar para a lista de projetos"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                          {selectedProject.code}
                        </span>
                        <h2 className="text-base font-bold text-slate-900">
                          {selectedProject.name}
                        </h2>
                      </div>
                      <div className="flex items-center space-x-3 text-xs text-slate-500 mt-0.5">
                        <span className="flex items-center space-x-1">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          <span>{selectedProject.location}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center space-x-1">
                          <Layers className="h-3 w-3 text-slate-400" />
                          <span>Fase: {selectedProject.currentMilestone}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      onClick={() => setShowSuppliers(true)}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition shadow-2xs"
                      title="Gerenciar fornecedores e cotações"
                    >
                      <Truck className="h-3.5 w-3.5 text-amber-500" />
                      <span>Fornecedores</span>
                    </button>
                    <span className="text-xs text-slate-500 font-mono">
                      Ref: <strong>{selectedProject.indexReference}</strong>
                    </span>
                    <button
                      onClick={handleBackToProjects}
                      className="text-xs text-amber-600 hover:text-amber-700 font-bold hover:underline"
                    >
                      {t.projects.backToProjects}
                    </button>
                  </div>
                </div>

                {/* Metric Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {(() => {
                    const overallExecuted = calculateExecutedProgress(selectedProject.milestones, selectedProject.progress);
                    return (
                      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500 uppercase">{t.overallProgress}</span>
                          <TrendingUp className="h-4 w-4 text-emerald-500" />
                        </div>
                        <div className="mt-2 text-2xl font-black text-slate-800">
                          {overallExecuted.toFixed(1)}%
                        </div>
                        <div className="mt-2 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                            style={{ width: `${overallExecuted}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          Avanço Físico Real Executado (Confirmado pelo Usuário)
                        </span>
                      </div>
                    );
                  })()}

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">{t.scheduleHealth}</span>
                      <Clock className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-emerald-600">
                      {selectedProject.criticalPathSlackDays <= 0 ? t.onTrack : t.delayed}
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Caminho Crítico: {selectedProject.criticalPathSlackDays} dias de folga livre
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Término previsto: {selectedProject.expectedEndDate}
                    </span>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">Equipe & Disponibilidade</span>
                      <Users className="h-4 w-4 text-emerald-500" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-slate-800">
                      {selectedProject.activeWorkers || 6} operários
                    </div>
                    <span className="text-[11px] text-emerald-600 font-bold mt-1 block">
                      Foco em profissionais disponíveis
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Prontos para início imediato
                    </span>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">Fila de Compras</span>
                      <Package className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-slate-900">
                      {selectedProject.materials?.length || 0} Insumos
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      {selectedProject.materials && selectedProject.materials.length > 0
                        ? `Orçamento BOM: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(
                            selectedProject.materials.reduce((acc, m) => {
                              const qty = Number(m.quantity) || 1;
                              const waste = 1 + ((Number(m.wasteFactorPercent) || 0) / 100);
                              const cost = Number(m.estimatedUnitCost) || 50;
                              return acc + (qty * waste * cost);
                            }, 0)
                          )}`
                        : 'Nenhum insumo extraído'}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {selectedProject.materials && selectedProject.materials.length > 0
                        ? 'Extraídos das pranchas executivas'
                        : 'Faça upload de projetos no cadastro'}
                    </span>
                  </div>
                </div>

                {/* Split Quick Previews */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <GanttView
                    project={selectedProject}
                    compact={true}
                    onViewFullSchedule={() => setActiveTab('gantt')}
                    onUpdateMilestones={(mils, prog, cur) => handleUpdateProjectMilestones(selectedProject.id, mils, prog, cur)}
                  />
                  <PhotoAnalysisTimelineView
                    project={selectedProject}
                    compact={true}
                    onViewFullPhotos={() => setActiveTab('photos')}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <CrewCapacityView
                    project={selectedProject}
                    compact={true}
                    onViewFullCrew={() => setActiveTab('crews')}
                    onNavigateToHousing={() => setActiveTab('housing')}
                  />
                  <ProcurementQueueView
                    project={selectedProject}
                    compact={true}
                    onViewFullProcurement={() => setActiveTab('procurement')}
                    onUpdateMaterials={(mats, logs) => handleUpdateProjectMaterials(selectedProject.id, mats, logs)}
                  />
                </div>
              </div>
            )}

            {activeTab === 'gantt' && (
              <GanttView
                project={selectedProject}
                onUpdateMilestones={(mils, prog, cur) => handleUpdateProjectMilestones(selectedProject.id, mils, prog, cur)}
              />
            )}
            {activeTab === 'procurement' && (
              <ProcurementQueueView
                project={selectedProject}
                onUpdateMaterials={(mats, logs) => handleUpdateProjectMaterials(selectedProject.id, mats, logs)}
              />
            )}
            {activeTab === 'crews' && (
              <CrewCapacityView
                project={selectedProject}
                onNavigateToHousing={() => setActiveTab('housing')}
              />
            )}
            {activeTab === 'housing' && <WorkerHousingView project={selectedProject} />}
            {activeTab === 'photos' && <PhotoAnalysisTimelineView project={selectedProject} />}
            {activeTab === 'approvals' && (
              <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
                Envio de mensagens indisponível: os provedores de WhatsApp e e-mail ainda não estão configurados.
              </div>
            )}
            {activeTab === 'contract' && (
              <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
                Fluxo de contratos indisponível: as integrações de assinatura e envio ainda não estão configuradas.
              </div>
            )}
          </>
        )}
      </main>

      {showReport && <WeeklyReportModal onClose={() => setShowReport(false)} project={selectedProject} />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <DashboardContent />
    </LanguageProvider>
  );
};
export default App;

