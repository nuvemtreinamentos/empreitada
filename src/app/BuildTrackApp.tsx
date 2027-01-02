// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useEffect, useState } from 'react';
import empreitadaLogo from '../assets/empreitada-logo.png';
import { LanguageProvider, useTranslation } from './i18n/LanguageContext';
import { ProjectListView, ProjectSummary } from './components/ProjectListView';
import { HomeExplanationView } from './components/HomeExplanationView';
import { OnboardingWizard, WizardFormData, MaterialItem, MilestoneItem } from './components/OnboardingWizard';
import { GanttView } from './components/GanttView';
import { CrewCapacityView } from './components/CrewCapacityView';
import { ProcurementQueueView } from './components/ProcurementQueueView';
import { PhotoAnalysisTimelineView } from './components/PhotoAnalysisTimelineView';
import { SuppliersManagementView } from './components/SuppliersManagementView';
import { SupplierCuratorView } from './components/SupplierCuratorView';
import { curatorEnabled } from './services/supplierCuratorApi';
import { WorkerHousingView } from './components/WorkerHousingView';
import { WeeklyReportModal } from './components/WeeklyReportModal';
import { ContractorPricingSettingsModal } from './components/ContractorPricingSettingsModal';
import { AuthModal } from './components/AuthModal';
import { AccountDataError } from './components/AccountDataError';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getStoredContractorPricingSettings } from './types/contractorPricing';
import {
  applyExtractionJob,
  getMaterialExtractionJob,
  isJobFinished,
  MaterialExtractionJobStatus,
  MaterialReport,
} from './services/materialExtraction';
import { ExtractionJobList } from './components/ExtractionJobList';
import { calculateExecutedProgress } from './utils/projectProgress';
import { PROJECT_STAGES, ProjectStage, getProjectStage, stageAfterProgress } from './utils/projectStage';
import { getUserStorage, flushUserStorage, loadUserStorageKeys } from './services/userStorage';
import { UserDataSyncStatus } from './components/UserDataSyncStatus';
import { LoadingModal } from './components/LoadingModal';
import { StockView } from './components/StockView';
import { CatalogView } from './components/CatalogView';
import {
  Building2,
  Users,
  Package,
  FileText,
  TrendingUp,
  Clock,
  ArrowLeft,
  Layers,
  MapPin,
  Truck,
  LogIn,
  LogOut
} from 'lucide-react';

const STORAGE_KEY = 'buildtrack_projects';

const DashboardContent: React.FC = () => {
  const { t } = useTranslation();
  const { user, session, loading: authLoading, signOut } = useAuth();
  const authenticated = Boolean(user && session);
  const userStorage = getUserStorage();
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Data is hydrated from Supabase before the authenticated dashboard mounts.
  const [projects, setProjects] = useState<ProjectSummary[]>(() => {
    try {
      const saved = userStorage.getItem(STORAGE_KEY);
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

  // By default, selectedProject starts as null so initial load shows home/explanation view
  const [selectedProjectState, setSelectedProject] = useState<ProjectSummary | null>(null);
  const selectedProject = authenticated ? selectedProjectState : null;
  const [requestedView, setCurrentView] = useState<'home' | 'projects' | 'suppliers' | 'pricing' | 'catalog' | 'curator'>('home');
  const [curatorAvailable, setCuratorAvailable] = useState(false);
  useEffect(() => {
    if (!authenticated) {
      setCuratorAvailable(false);
      return;
    }
    let active = true;
    curatorEnabled().then((enabled) => { if (active) setCuratorAvailable(enabled); });
    return () => { active = false; };
  }, [authenticated]);
  const currentView = authenticated ? (requestedView === 'home' ? 'projects' : requestedView) : 'home';
  const [activeTab, setActiveTab] = useState<'dashboard' | 'gantt' | 'procurement' | 'stock' | 'crews' | 'housing' | 'photos' | 'approvals' | 'contract'>('dashboard');
  const [wizardRequested, setShowWizard] = useState(false);
  const [reportRequested, setShowReport] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [loadingPageKeys, setLoadingPageKeys] = useState(false);
  const [extractionJobs, setExtractionJobs] = useState<Record<string, MaterialExtractionJobStatus>>({});
  const showWizard = authenticated && wizardRequested;
  const showReport = authenticated && reportRequested;
  const loadPageKeys = async (keys: string[]) => {
    setLoadingPageKeys(true);
    try {
      await loadUserStorageKeys(keys);
      setDataError(null);
    } catch {
      setDataError('Não foi possível carregar os dados desta página.');
    } finally {
      setLoadingPageKeys(false);
    }
  };
  useEffect(() => {
    const reloadConfirmedProjects = () => {
      if (!authenticated) return;
      try {
        const confirmed = JSON.parse(userStorage.getItem(STORAGE_KEY) || '[]');
        if (!Array.isArray(confirmed)) throw new Error('Formato de obras inválido.');
        setProjects(confirmed);
        setSelectedProject((previous) => previous ? confirmed.find((item) => item.id === previous.id) ?? null : null);
        setDataError(null);
      } catch {
        setDataError('Não foi possível apresentar os dados de obras confirmados no Supabase.');
      }
    };
    window.addEventListener('buildtrack-storage-synced', reloadConfirmedProjects);
    return () => window.removeEventListener('buildtrack-storage-synced', reloadConfirmedProjects);
  }, [authenticated]);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      setSelectedProject(null);
      setShowWizard(false);
      setShowReport(false);
      setCurrentView('home');
    }
  }, [authLoading, authenticated]);

  const handleStartFromHome = () => {
    if (!authenticated) setShowAuthModal(true);
    const pricing = getStoredContractorPricingSettings();
    if (pricing && pricing.isConfigured) {
      setCurrentView('projects');
    } else {
      setCurrentView('pricing');
    }
  };

  const handleGoHome = () => {
    setSelectedProject(null);
    setShowWizard(false);
    setShowReport(false);
    setCurrentView(authenticated ? 'projects' : 'home');
  };

  const handleGoProjects = () => {
    if (!authenticated) setShowAuthModal(true);
    setSelectedProject(null);
    setShowWizard(false);
    setShowReport(false);
    setCurrentView('projects');
  };

  const handleGoSuppliers = () => {
    if (!authenticated) setShowAuthModal(true);
    if (!authenticated) return;
    setSelectedProject(null);
    setShowWizard(false);
    setShowReport(false);
    void loadPageKeys([
      'buildtrack_suppliers_catalog',
      'buildtrack_suppliers_migrated',
      'buildtrack_project_quotations',
    ]).then(() => setCurrentView('suppliers'));
  };

  const handleGoPricing = () => {
    if (!authenticated) setShowAuthModal(true);
    if (!authenticated) return;
    setSelectedProject(null);
    setShowWizard(false);
    setShowReport(false);
    void loadPageKeys([
      'buildtrack_contractor_pricing_settings',
    ]).then(() => setCurrentView('pricing'));
  };

  const handleGoCatalog = () => {
    if (!authenticated) setShowAuthModal(true);
    if (!authenticated) return;
    setSelectedProject(null);
    setShowWizard(false);
    setShowReport(false);
    setCurrentView('catalog');
  };

  const handleSelectProject = (project: ProjectSummary) => {
    setSelectedProject(project);
    setShowWizard(false);
    setCurrentView('projects');
    setActiveTab('dashboard');
  };

  const handleBackToProjects = () => {
    setSelectedProject(null);
    setShowWizard(false);
    setShowReport(false);
    setCurrentView('projects');
    setActiveTab('dashboard');
  };

  const handleOpenWizard = () => {
    setShowWizard(true);
  };

  const handleOpenTab = (tab: typeof activeTab) => {
    if (!selectedProject) {
      setActiveTab(tab);
      return;
    }
    const projectId = selectedProject.id;
    const keys =
      tab === 'crews'
        ? [`buildtrack_crew_${projectId}`]
        : tab === 'housing'
          ? [
              `buildtrack_housing_ref_loc_${projectId}`,
              `buildtrack_housing_properties_${projectId}`,
              `buildtrack_crew_${projectId}`,
              'buildtrack_housing_mcp_configs',
            ]
          : tab === 'photos'
            ? [`buildtrack_snapshots_${projectId}`]
            : [];
    if (keys.length === 0) {
      setActiveTab(tab);
      return;
    }
    void loadPageKeys(keys).then(() => setActiveTab(tab));
  };

  // Extraction runs after the screen that started it may be gone, so these read the stored projects.
  const readStoredProjects = (): ProjectSummary[] => {
    try {
      const saved = JSON.parse(userStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };

  const storeProjects = (updated: ProjectSummary[]) => {
    setProjects(updated);
    setSelectedProject((previous) => previous ? updated.find((item) => item.id === previous.id) ?? null : null);
    try {
      userStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to store projects:', e);
    }
  };

  const updateProject = (projectId: string, change: (project: ProjectSummary) => ProjectSummary) => {
    const stored = readStoredProjects();
    if (!stored.some((item) => item.id === projectId)) return;
    storeProjects(stored.map((item) => (item.id === projectId ? change(item) : item)));
  };

  const handleExtractionStarted = (projectId: string, jobIds: string[], error?: string) => {
    updateProject(projectId, (project) => ({
      ...project,
      pendingExtractionJobIds: [...new Set([...(project.pendingExtractionJobIds ?? []), ...jobIds])],
      extractionError: error,
    }));
  };

  const pendingJobIds = projects.flatMap((project) => project.pendingExtractionJobIds ?? []).join(',');

  useEffect(() => {
    // While the wizard is open it applies the results itself.
    if (!authenticated || showWizard || !pendingJobIds) return;
    let active = true;
    const refresh = async () => {
      for (const jobId of pendingJobIds.split(',')) {
        try {
          const job = await getMaterialExtractionJob(jobId);
          if (!active) return;
          if (job) setExtractionJobs((previous) => ({ ...previous, [jobId]: job }));
          if (job && !isJobFinished(job)) continue;
          const owner = readStoredProjects().find((item) => item.pendingExtractionJobIds?.includes(jobId));
          if (!owner) continue;
          updateProject(owner.id, (project) => {
            const applied = job && applyExtractionJob(
              { materials: project.materials ?? [], report: project.extractionReport }, job);
            return {
              ...project,
              materials: applied ? applied.materials : project.materials,
              extractionReport: applied ? applied.report : project.extractionReport,
              pendingExtractionJobIds: project.pendingExtractionJobIds?.filter((id) => id !== jobId),
              extractionError: job?.status === 'failed'
                ? 'Um lote de arquivos não pôde ser processado. Envie-os novamente pela lista de materiais.'
                : project.extractionError,
            };
          });
        } catch (error) {
          console.error('Failed to refresh material extraction job:', error);
        }
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [authenticated, showWizard, pendingJobIds]);

  /** Creates the project on the first call and updates it on the following ones. */
  const saveWizardProject = async (formData: WizardFormData, appliedJobIds: string[]) => {
    const totalWorkers = formData.crewTeam.length;
    const firstMilestone = formData.milestones[0]?.name || '';
    const locationStr = [formData.neighborhood, formData.city, formData.state].filter(Boolean).join(', ');
    const indexRef = [formData.referenceIndex, formData.state].filter(Boolean).join('-');
    const projectId = formData.draftId;
    const stored = readStoredProjects();
    const existing = stored.find((item) => item.id === projectId);

    const newProject: ProjectSummary = {
      pendingExtractionJobIds: existing?.pendingExtractionJobIds?.filter((id) => !appliedJobIds.includes(id)),
      extractionError: existing?.extractionError,
      id: projectId,
      name: formData.name.trim(),
      code: `OBR-${projectId.slice(0, 8).toUpperCase()}`,
      description: formData.description,
      ownerName: formData.ownerName,
      ownerContact: formData.ownerContact,
      engineerName: formData.engineerName,
      engineerContact: formData.engineerContact,
      creaCau: formData.creaCau,
      architectName: formData.architectName,
      architectContact: formData.architectContact,
      architectRegistration: formData.architectRegistration,
      laborPercent: formData.laborPercent,
      materialPercent: formData.materialPercent,
      otherParticipants: formData.otherParticipants,
      lotAreaM2: formData.lotAreaM2,
      floorsCount: formData.floorsCount,
      referenceIndex: formData.referenceIndex,
      taxRegime: formData.taxRegime,
      typology: formData.typology,
      location: locationStr,
      city: formData.city,
      state: formData.state,
      status: 'planning',
      stage: existing ? existing.stage : 'prospeccao',
      progress: 0.0,
      budgetTotal: Number(formData.budget) || 0,
      budgetSpent: 0,
      areaSqm: Number(formData.totalAreaM2) || 0,
      startDate: formData.startDate ? formData.startDate.split('-').reverse().join('/') : '',
      expectedEndDate: formData.targetEndDate ? formData.targetEndDate.split('-').reverse().join('/') : '',
      activeWorkers: totalWorkers,
      currentMilestone: firstMilestone,
      criticalPathSlackDays: 0,
      indexReference: indexRef,
      materials: formData.initialMaterials || [],
      extractionReport: formData.extractionReport,
      milestones: formData.milestones.map((milestone) => ({
        ...milestone,
        plannedCost: Math.round((Number(formData.budget) || 0) * milestone.weight) / 100
      })),
      crewTeam: formData.crewTeam || [],
      preferredSuppliers: formData.preferredSuppliers || []
    };

    const merged = existing
      ? stored.map((item) => (item.id === projectId ? newProject : item))
      : [newProject, ...stored.filter((item) => item.id !== projectId)];
    storeProjects(merged);
    try {
      await flushUserStorage(['buildtrack_projects']);
    } catch (error) {
      throw error;
    }
    return newProject;
  };

  const handleCreateProject = async (formData: WizardFormData, appliedJobIds: string[]) => {
    try {
      const newProject = await saveWizardProject(formData, appliedJobIds);
      await flushUserStorage(['buildtrack_projects']);
      setShowWizard(false);
      setSelectedProject(newProject);
      setActiveTab('dashboard');
    } catch (e) {
      console.error('Failed to confirm project in Supabase:', e);
      alert(`A gravação no Supabase não foi confirmada. ${e instanceof Error ? e.message : ''}`);
      return;
    }
  };

  const handleChangeProjectStage = (projectId: string, stage: ProjectStage) => {
    updateProject(projectId, (project) => ({ ...project, stage }));
  };

  const handleDeleteProject = (projectId: string) => {
    const updated = projects.filter((p) => p.id !== projectId);
    setProjects(updated);
    try {
      userStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update projects after deletion:', e);
    }
    if (selectedProject?.id === projectId) {
      setSelectedProject(null);
    }
  };

  const handleUpdateProjectMaterials = (
    projectId: string,
    updatedMaterials: MaterialItem[],
    report?: MaterialReport
  ) => {
    const updated = projects.map((p) => {
      if (p.id === projectId) {
        return {
          ...p,
          materials: updatedMaterials,
          extractionReport: report ?? p.extractionReport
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
              extractionReport: report ?? prev.extractionReport
            }
          : null
      );
    }
    try {
      userStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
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
          currentMilestone,
          stage: stageAfterProgress(p, Number(newProgress.toFixed(1))),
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
              currentMilestone,
              stage: stageAfterProgress(prev, Number(newProgress.toFixed(1))),
              status: (newProgress >= 100 ? 'completed' : newProgress > 0 ? 'in_progress' : prev.status) as ProjectSummary['status']
            }
          : null
      );
    }
    try {
      userStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to update project milestones:', e);
    }
  };

  const tabs: { id: typeof activeTab; label: string; badge?: string }[] = [
    { id: 'dashboard', label: t.nav.dashboard },
    { id: 'gantt', label: t.nav.gantt },
    { id: 'procurement', label: t.nav.procurement },
    { id: 'stock', label: t.nav.stock },
    { id: 'crews', label: t.nav.crews },
    { id: 'photos', label: t.nav.photos },
    { id: 'approvals', label: t.nav.approvals },
    { id: 'contract', label: t.nav.contract, badge: 'WhatsApp' },
    { id: 'housing', label: t.nav.housing || 'Alojamento da Equipe', badge: 'MCP' },
  ];

  const pageTitle = showWizard
    ? 'Novo Projeto'
    : currentView === 'suppliers'
      ? 'Fornecedores e cotações'
      : currentView === 'pricing'
        ? 'Precificação & Pagamento'
        : currentView === 'catalog'
        ? 'Catálogo de Produtos'
        : currentView === 'curator'
        ? 'Curador de fornecedores'
        : selectedProject
          ? tabs.find((tab) => tab.id === activeTab)?.label || selectedProject.name
          : 'Obras e projetos';
  const pageDescription = showWizard
    ? 'Configure as informações da sua obra.'
    : currentView === 'suppliers'
      ? 'Gerencie fornecedores e cotações das suas obras.'
      : currentView === 'pricing'
        ? 'Configure a precificação padrão do empreiteiro e condições de pagamento.'
        : currentView === 'catalog'
        ? 'Consulte produtos, materiais e preços de referência.'
        : currentView === 'curator'
        ? 'Aprove propostas e configure cidades e categorias.'
        : selectedProject
          ? selectedProject.name
          : 'Acompanhe e gerencie suas obras.';

  if (authLoading) {
    return <main className="min-h-screen flex items-center justify-center bg-white text-black" role="status">Verificando sessão…</main>;
  }

  return (
    <div className="nike-app min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Main nav */}
      <header className="bg-white sticky top-0 z-40 border-b border-slate-200">
        <div className="w-[90%] mx-auto min-h-16 py-3 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="flex items-center justify-between gap-3 min-w-0">
            <button type="button" onClick={handleGoHome} className="flex shrink-0 items-center gap-2" aria-label="Empreitada — página inicial" title="Empreitada — página inicial">
              <img src={empreitadaLogo} alt="Empreitada" width={1720} height={380} className="h-auto w-[165px] sm:w-[190px] shrink-0" />
            </button>
            {selectedProject && (
              <button type="button" onClick={() => setShowReport(true)} className="lg:hidden flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900">
                <FileText className="h-4 w-4" />
                <span>{t.nav.report}</span>
              </button>
            )}
          </div>
          <nav aria-label="Navegação principal" className="flex flex-wrap justify-center items-center gap-1 sm:gap-2 text-sm font-semibold min-w-0">
            <button
              type="button"
              onClick={handleGoProjects}
              aria-current={(currentView === 'projects' || selectedProject) && currentView !== 'home' && currentView !== 'suppliers' && currentView !== 'pricing' && currentView !== 'catalog' && currentView !== 'curator' ? 'page' : undefined}
              className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer ${
                (currentView === 'projects' || selectedProject) && currentView !== 'home' && currentView !== 'suppliers' && currentView !== 'pricing' && currentView !== 'catalog' && currentView !== 'curator'
                  ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              {t.projects.title}
            </button>
            <button
              type="button"
              onClick={handleGoSuppliers}
              aria-current={currentView === 'suppliers' ? 'page' : undefined}
              className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer ${
                currentView === 'suppliers'
                  ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              {t.projects.suppliers || 'Fornecedores'}
            </button>
            <button
              type="button"
              onClick={handleGoPricing}
              aria-current={currentView === 'pricing' ? 'page' : undefined}
              className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer ${
                currentView === 'pricing'
                  ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              Precificação &amp; Pagamento
            </button>
            <button
              type="button"
              onClick={handleGoCatalog}
              aria-current={currentView === 'catalog' ? 'page' : undefined}
              className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer ${
                currentView === 'catalog'
                  ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                  : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
              }`}
            >
              Catálogo de Produtos
            </button>
            {curatorAvailable && (
              <button
                type="button"
                onClick={() => { setShowWizard(false); setShowReport(false); setSelectedProject(null); setCurrentView('curator'); }}
                aria-current={currentView === 'curator' ? 'page' : undefined}
                className={`px-3 sm:px-4 py-2 rounded-xl transition cursor-pointer ${
                  currentView === 'curator'
                    ? 'border-2 border-slate-900 bg-white text-slate-900 font-bold shadow-xs'
                    : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900'
                }`}
              >
                Curadoria
              </button>
            )}
          </nav>
          <div className="flex items-center justify-end gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 hidden sm:inline truncate max-w-[180px]" title={user.email || ''}>
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 rounded-full text-xs font-medium transition shadow-xs cursor-pointer flex items-center gap-1"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sair</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="px-4 py-1.5 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 rounded-full text-xs font-medium transition shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Entrar</span>
              </button>
            )}
            {selectedProject && (
              <button type="button" onClick={() => setShowReport(true)} className="hidden lg:flex items-center gap-1 text-sm font-semibold text-slate-700 hover:text-slate-900 ml-1">
                <FileText className="h-4 w-4" />
                <span>{t.nav.report}</span>
              </button>
            )}
          </div>
        </div>

      </header>
      {authenticated && <UserDataSyncStatus />}

      {/* Main Content Area */}
      <main className="w-[90%] min-w-0 mx-auto flex-1 py-6 sm:py-8">
        {dataError && <p role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">{dataError}</p>}
        {loadingPageKeys && <LoadingModal message="Carregando dados desta página…" />}
        {currentView === 'pricing' ? (
          <ContractorPricingSettingsModal isOpen onClose={() => setCurrentView('projects')} displayMode="page" />
        ) : (
          <section className="w-full min-w-0 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            {!(currentView === 'home' && !selectedProject) && (
              <div className="p-4 sm:p-6 bg-linear-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-start gap-3 border-b border-slate-700 shrink-0">
                <div className="shrink-0 p-2.5 bg-amber-500/20 rounded-xl border border-amber-400/30 text-amber-300">
                  {currentView === 'suppliers' ? <Truck className="w-6 h-6" /> : <Building2 className="w-6 h-6" />}
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl font-bold tracking-tight break-words">{pageTitle}</h1>
                  <p className="text-xs text-slate-300 mt-0.5 break-words">{pageDescription}</p>
                </div>
              </div>
            )}
            <div className="min-w-0 p-4 sm:p-6">
        {showWizard ? (
          <OnboardingWizard
            onSave={saveWizardProject}
            onExtractionStarted={handleExtractionStarted}
            onComplete={handleCreateProject}
            onCancel={() => setShowWizard(false)}
          />
        ) : currentView === 'curator' && curatorAvailable ? (
          <SupplierCuratorView />
        ) : currentView === 'catalog' ? (
          <CatalogView />
        ) : currentView === 'suppliers' ? (
          <SuppliersManagementView
            projects={projects}
            onBack={() => setCurrentView('projects')}
            onUpdateProjectMaterials={(projId, mats) => handleUpdateProjectMaterials(projId, mats)}
            initialProjectId={selectedProject?.id}
          />
        ) : currentView === 'home' && !selectedProject ? (
          <HomeExplanationView
            onStart={handleStartFromHome}
            onStartProjects={() => setCurrentView('projects')}
            onOpenPricing={() => setCurrentView('pricing')}
            projectsCount={0}
          />
        ) : !selectedProject ? (
          /* Projects List View */
          <ProjectListView
            projects={projects}
            onSelectProject={handleSelectProject}
            onNewProject={handleOpenWizard}
            onDeleteProject={handleDeleteProject}
            onChangeStage={handleChangeProjectStage}
          />
        ) : (
          /* Project Selected: Detailed Operational Dashboard */
          <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-4 lg:gap-6">
            <aside
              className="lg:sticky lg:top-6 self-start rounded-xl border border-slate-200 bg-slate-50 p-2"
              aria-label="Navegação da obra"
            >
              <label className="block px-1 pb-2 mb-2 border-b border-slate-200 text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Etapa da obra
                <select
                  value={getProjectStage(selectedProject)}
                  onChange={(e) => handleChangeProjectStage(selectedProject.id, e.target.value as ProjectStage)}
                  className="mt-1 w-full h-9 px-2 text-xs normal-case tracking-normal border border-slate-300 rounded-lg bg-white text-slate-900 cursor-pointer"
                >
                  {PROJECT_STAGES.map((stage) => (
                    <option key={stage.id} value={stage.id}>{stage.label}</option>
                  ))}
                </select>
              </label>
              <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Abas da obra">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleOpenTab(tab.id)}
                    aria-current={activeTab === tab.id ? 'page' : undefined}
                    className={`shrink-0 lg:w-full rounded-lg px-3 py-2.5 text-left text-sm transition flex items-center justify-between gap-2 ${
                      activeTab === tab.id
                        ? 'bg-slate-900 text-white font-bold shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span className={`text-[9px] font-bold uppercase ${activeTab === tab.id ? 'text-amber-300' : 'text-amber-600'}`}>
                        {tab.badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </aside>
            <div className="min-w-0">
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                {/* Active Project Breadcrumb Header */}
                <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={handleBackToProjects}
                      className="p-2 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-900 rounded-full text-slate-900 transition shadow-xs"
                      title="Voltar para a lista de projetos"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                          {selectedProject.code}
                        </span>
                        <h2 className="font-display text-4xl md:text-5xl text-slate-900">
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
                      onClick={() => handleGoSuppliers()}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-900 text-slate-900 rounded-xl text-xs font-bold transition shadow-xs"
                      title="Gerenciar fornecedores e cotações"
                    >
                      <Truck className="h-3.5 w-3.5 text-slate-900" />
                      <span>Fornecedores</span>
                    </button>
                    <span className="text-xs text-slate-500 font-mono">
                      Ref: <strong>{selectedProject.indexReference}</strong>
                    </span>
                    <button
                      onClick={handleBackToProjects}
                      className="text-xs text-slate-700 hover:text-slate-900 font-bold hover:underline"
                    >
                      {t.projects.backToProjects}
                    </button>
                  </div>
                </div>

                {(selectedProject.ownerName || selectedProject.engineerName || selectedProject.architectName || (selectedProject.otherParticipants?.length ?? 0) > 0) && (
                  <section className="rounded-xl border border-slate-200 p-5 space-y-2" aria-label="Envolvidos no projeto">
                    <h3 className="font-bold text-slate-900">Envolvidos no projeto</h3>
                    {selectedProject.ownerName && <p className="text-sm text-slate-700">Proprietário: {selectedProject.ownerName}{selectedProject.ownerContact ? ` · ${selectedProject.ownerContact}` : ''}</p>}
                    {selectedProject.engineerName && <p className="text-sm text-slate-700">Engenheiro: {[selectedProject.engineerName, selectedProject.engineerContact, selectedProject.creaCau].filter(Boolean).join(' · ')}</p>}
                    {selectedProject.architectName && <p className="text-sm text-slate-700">Arquiteto: {[selectedProject.architectName, selectedProject.architectContact, selectedProject.architectRegistration].filter(Boolean).join(' · ')}</p>}
                    {selectedProject.otherParticipants?.map(person => (
                      <p key={person.id} className="text-sm text-slate-700">{person.role}: {person.name}{person.contact ? ` · ${person.contact}` : ''}</p>
                    ))}
                  </section>
                )}

                {/* Metric Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {(() => {
                    const overallExecuted = calculateExecutedProgress(selectedProject.milestones, selectedProject.progress);
                    return (
                      <div className="bg-slate-100 p-6 rounded-xl">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500 uppercase">{t.overallProgress}</span>
                          <TrendingUp className="h-4 w-4 text-emerald-500" />
                        </div>
                        <div className="mt-3 font-display text-4xl text-slate-800">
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

                  <div className="bg-slate-100 p-6 rounded-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">{t.scheduleHealth}</span>
                      <Clock className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="mt-3 font-display text-2xl text-slate-600">
                      Não calculada
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Dependências entre etapas não informadas
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Término previsto: {selectedProject.expectedEndDate || 'Não informado'}
                    </span>
                  </div>

                  <div className="bg-slate-100 p-6 rounded-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">Equipe & Disponibilidade</span>
                      <Users className="h-4 w-4 text-emerald-500" />
                    </div>
                    <div className="mt-3 font-display text-4xl text-slate-800">
                      {selectedProject.activeWorkers} operários
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">Equipe informada no cadastro da obra</span>
                  </div>

                  <div className="bg-slate-100 p-6 rounded-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase">Fila de Compras</span>
                      <Package className="h-4 w-4 text-amber-500" />
                    </div>
                    <div className="mt-3 font-display text-4xl text-slate-900">
                      {selectedProject.materials?.length || 0} Insumos
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      {selectedProject.materials && selectedProject.materials.length > 0
                        ? `Orçamento Lista de Materiais: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(
                            selectedProject.materials.reduce((acc, m) => {
                              const qty = Number(m.quantity) || 0;
                              const waste = 1 + ((Number(m.wasteFactorPercent) || 0) / 100);
                              const cost = Number(m.estimatedUnitCost) || 0;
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
                    onUpdateMaterials={(mats, report) => handleUpdateProjectMaterials(selectedProject.id, mats, report)}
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
              <>
                {selectedProject.extractionError && (
                  <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    {selectedProject.extractionError}
                  </p>
                )}
                <ExtractionJobList
                  jobs={(selectedProject.pendingExtractionJobIds ?? []).map((id) => extractionJobs[id]).filter(Boolean)}
                />
                <ProcurementQueueView
                  project={selectedProject}
                  onUpdateMaterials={(mats, report) => handleUpdateProjectMaterials(selectedProject.id, mats, report)}
                />
              </>
            )}
            {activeTab === 'stock' && (
              <StockView
                materials={selectedProject.materials ?? []}
                onUpdateMaterials={(mats) => handleUpdateProjectMaterials(selectedProject.id, mats)}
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
            </div>
          </div>
        )}
            </div>
          </section>
        )}
      </main>

      {showReport && <WeeklyReportModal onClose={() => setShowReport(false)} project={selectedProject} />}
      <AuthModal isOpen={showAuthModal && !authenticated} onClose={() => setShowAuthModal(false)} />
    </div>
  );
};

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('BuildTrackApp ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4 font-bold text-xl">
              !
            </div>
            <h1 className="text-lg font-bold text-slate-900 mb-2">Ocorreu um erro inesperado</h1>
            <p className="text-sm text-slate-600 mb-4">
              Não foi possível carregar a página completamente. Tente recarregar ou retornar à página inicial.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-4 py-2 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 rounded-full text-sm font-medium transition shadow-xs cursor-pointer"
            >
              Recarregar Aplicação
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const UserDashboard: React.FC = () => {
  const { user, session, syncError } = useAuth();
  if (user && syncError) return <AccountDataError />;
  return <DashboardContent key={user && session ? user.id : 'public'} />;
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <UserDashboard />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
};
export default App;

