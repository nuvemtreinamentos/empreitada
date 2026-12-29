// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useEffect, useState } from 'react';
import { useTranslation } from '../i18n/LanguageContext';
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Building2,
  MapPin,
  Calendar,
  DollarSign,
  ListChecks,
  Package,
  Users,
  Rocket,
  UserCheck,
  Plus,
  Trash2,
  AlertCircle,
  Truck,
  UploadCloud,
  FileText,
  Sparkles,
  Loader2,
  X,
  FileCode2,
  Layers,
  Eye,
  Download,
  FolderPlus
} from 'lucide-react';
import { mergePdfFiles, MergedPdfResult } from '../utils/pdfMerger';
import { PdfViewerModal } from './PdfViewerModal';
import { persistSourceFiles } from '../services/userStorage';
import {
  MaterialReport,
  startMaterialExtraction,
  listMaterialExtractionJobs,
  MaterialExtractionJobStatus,
  mergeMaterialReports,
  summarizeExtraction,
  toMaterialItems,
} from '../services/materialExtraction';
import { MaterialReportView } from './MaterialReportView';
import { rebalanceWeights } from '../utils/projectProgress';
import {
  BRAZILIAN_UFS,
  BRAZIL_MUNICIPALITIES_BY_UF,
} from '../../data/brazilMunicipalities';

export interface WizardFormData {
  name: string;
  description: string;
  ownerName: string;
  ownerContact: string;
  engineerName: string;
  creaCau: string;
  otherParticipants: ProjectParticipant[];
  state: string;
  city: string;
  neighborhood: string;
  referenceIndex: string;
  taxRegime: string;
  typology: string;
  lotAreaM2: number | '';
  totalAreaM2: number | '';
  floorsCount: number | '';
  startDate: string;
  targetEndDate: string;
  budget: number | '';
  milestones: MilestoneItem[];
  initialMaterials: MaterialItem[];
  extractionReport?: MaterialReport;
  crewTeam: CrewItem[];
  preferredSuppliers: SupplierItem[];
}

export interface ProjectParticipant {
  id: string;
  name: string;
  role: string;
  contact: string;
}

interface WizardProps {
  onComplete: (projectData: WizardFormData) => void;
  onCancel: () => void;
}

export interface MilestoneItem {
  id: string;
  name: string;
  weight: number;
  plannedCost?: number;
  status?: 'pending' | 'in_progress' | 'completed';
  progressPercent?: number;
  durationDays?: number;
  startDate?: string;
  targetEndDate?: string;
}

export interface MaterialItem {
  id: string;
  name: string;
  category?: string;
  quantity: number;
  unit: string;
  estimatedUnitCost: number;
  wasteFactorPercent: number;
  sourceProject?: string;
}

export interface CrewItem {
  id: string;
  trade: string;
  count: number;
  hourlyRate: number;
}

export interface SupplierItem {
  id: string;
  name: string;
  category: string;
  leadTimeDays: number;
  contactChannel: 'WhatsApp' | 'Email';
  contact: string;
  phone?: string;
  email?: string;
}

export const OnboardingWizard: React.FC<WizardProps> = ({ onComplete, onCancel }) => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(1);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState<WizardFormData>(() => ({
    name: '',
    description: '',
    ownerName: '',
    ownerContact: '',
    engineerName: '',
    creaCau: '',
    otherParticipants: [],
    state: '',
    city: '',
    neighborhood: '',
    referenceIndex: '',
    taxRegime: '',
    typology: '',
    lotAreaM2: '',
    totalAreaM2: '',
    floorsCount: '',
    startDate: '',
    targetEndDate: '',
    budget: '',
    milestones: [
      { name: 'Estudo de viabilidade', weight: 1 },
      { name: 'Projetos', weight: 5 },
      { name: 'Licenciamento', weight: 2 },
      { name: 'Planejamento e contratação', weight: 1 },
      { name: 'Serviços preliminares', weight: 3 },
      { name: 'Fundações', weight: 8 },
      { name: 'Estrutura', weight: 17 },
      { name: 'Vedações, cobertura e instalações', weight: 30 },
      { name: 'Acabamentos', weight: 31 },
      { name: 'Entrega e regularização', weight: 2 }
    ].map((milestone) => ({ ...milestone, id: crypto.randomUUID() })),
    initialMaterials: [] as MaterialItem[],
    extractionReport: undefined as MaterialReport | undefined,
    crewTeam: [] as CrewItem[],
    preferredSuppliers: [] as SupplierItem[]
  }));

  // Project documents state with multi-PDF merge support for Step 6
  const [projectDocs, setProjectDocs] = useState<{
    executive: { rawFiles: { id: string; name: string; size: string; file: File }[]; mergedResult: MergedPdfResult | null; isMerging: boolean };
    structural: { rawFiles: { id: string; name: string; size: string; file: File }[]; mergedResult: MergedPdfResult | null; isMerging: boolean };
    electrical: { rawFiles: { id: string; name: string; size: string; file: File }[]; mergedResult: MergedPdfResult | null; isMerging: boolean };
    plumbing: { rawFiles: { id: string; name: string; size: string; file: File }[]; mergedResult: MergedPdfResult | null; isMerging: boolean };
  }>({
    executive: { rawFiles: [], mergedResult: null, isMerging: false },
    structural: { rawFiles: [], mergedResult: null, isMerging: false },
    electrical: { rawFiles: [], mergedResult: null, isMerging: false },
    plumbing: { rawFiles: [], mergedResult: null, isMerging: false }
  });

  // Modal viewer state for unified PDF inspection
  const [viewerModal, setViewerModal] = useState<{
    isOpen: boolean;
    title: string;
    pdfUrl: string | null;
    fileName: string;
    totalPages: number;
    totalSizeFormatted: string;
    sheetNames: string[];
  }>({
    isOpen: false,
    title: '',
    pdfUrl: null,
    fileName: '',
    totalPages: 1,
    totalSizeFormatted: '',
    sheetNames: []
  });

  const [isExtractingMaterials, setIsExtractingMaterials] = useState(false);
  const [extractionSourceInfo, setExtractionSourceInfo] = useState<string | null>(null);
  const [processedFileIds, setProcessedFileIds] = useState<Set<string>>(() => new Set());
  const [extractionJobs, setExtractionJobs] = useState<MaterialExtractionJobStatus[]>([]);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(() => new Set());

  // Extraction continues on the server after the upload request returns.
  const hasActiveJobs = extractionJobs.some((job) => ['queued', 'processing'].includes(job.status));

  useEffect(() => {
    if (!isExtractingMaterials && !hasActiveJobs) return;

    let active = true;
    const refresh = async () => {
      try {
        const jobs = await listMaterialExtractionJobs();
        if (active) setExtractionJobs(jobs);
      } catch (error) {
        console.error('Failed to refresh material extraction jobs:', error);
      }
    };
    void refresh();
    const interval = window.setInterval(() => {
      void refresh();
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [isExtractingMaterials, hasActiveJobs]);

  useEffect(() => {
    for (const job of extractionJobs) {
      // A retried file makes the same job finish again with more results.
      const resultKey = `${job.id}:${job.completedUnits}`;
      if (
        ['completed', 'partial'].includes(job.status) &&
        job.report &&
        !appliedJobIds.has(resultKey)
      ) {
        const newItems = toMaterialItems(job.report);
        setAppliedJobIds((previous) => new Set(previous).add(resultKey));
        setFormData((previous) => ({
          ...previous,
          initialMaterials: [
            ...previous.initialMaterials,
            ...newItems.filter((candidate) =>
              !previous.initialMaterials.some((existing) =>
                existing.name === candidate.name &&
                existing.unit === candidate.unit &&
                existing.sourceProject === candidate.sourceProject)
            ),
          ],
          extractionReport: mergeMaterialReports(previous.extractionReport, job.report!),
        }));
        setExtractionSourceInfo(summarizeExtraction(job.report, newItems.length));
      }
    }
  }, [extractionJobs, appliedJobIds]);

  const handleFileUpload = async (
    type: 'executive' | 'structural' | 'electrical' | 'plumbing',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const added: { id: string; name: string; size: string; file: File }[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const sizeInKb = (f.size / 1024).toFixed(0);
      const sizeStr = Number(sizeInKb) > 1024 ? `${(Number(sizeInKb) / 1024).toFixed(1)} MB` : `${sizeInKb} KB`;
      added.push({
        id: `f-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
        name: f.name,
        size: sizeStr,
        file: f
      });
    }

    const updatedRaw = [...projectDocs[type].rawFiles, ...added];

    setProjectDocs((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        rawFiles: updatedRaw,
        isMerging: true
      }
    }));

    try {
      await persistSourceFiles(added.map((item) => item.file), { projectName: formData.name, documentType: type });
      const typeTitles: Record<string, string> = {
        executive: 'projeto-executivo-consolidado.pdf',
        structural: 'projeto-estrutural-consolidado.pdf',
        electrical: 'projeto-eletrico-consolidado.pdf',
        plumbing: 'projeto-hidrossanitario-consolidado.pdf'
      };

      const merged = await mergePdfFiles(
        updatedRaw.map((item) => item.file),
        typeTitles[type] || 'projeto-consolidado.pdf'
      );

      setProjectDocs((prev) => ({
        ...prev,
        [type]: {
          rawFiles: updatedRaw,
          mergedResult: merged,
          isMerging: false
        }
      }));
    } catch (err) {
      console.error('Erro ao mesclar arquivos PDF:', err);
      setProjectDocs((prev) => ({
        ...prev,
        [type]: {
          ...prev[type],
          isMerging: false
        }
      }));
    }

    e.target.value = '';
  };

  const handleRemoveCategoryFile = async (
    type: 'executive' | 'structural' | 'electrical' | 'plumbing',
    fileId?: string
  ) => {
    if (!fileId) {
      setProjectDocs((prev) => ({
        ...prev,
        [type]: { rawFiles: [], mergedResult: null, isMerging: false }
      }));
      return;
    }

    const updatedRaw = projectDocs[type].rawFiles.filter((f) => f.id !== fileId);
    if (updatedRaw.length === 0) {
      setProjectDocs((prev) => ({
        ...prev,
        [type]: { rawFiles: [], mergedResult: null, isMerging: false }
      }));
      return;
    }

    setProjectDocs((prev) => ({
      ...prev,
      [type]: { ...prev[type], rawFiles: updatedRaw, isMerging: true }
    }));

    try {
      const typeTitles: Record<string, string> = {
        executive: 'projeto-executivo-consolidado.pdf',
        structural: 'projeto-estrutural-consolidado.pdf',
        electrical: 'projeto-eletrico-consolidado.pdf',
        plumbing: 'projeto-hidrossanitario-consolidado.pdf'
      };

      const merged = await mergePdfFiles(
        updatedRaw.map((item) => item.file),
        typeTitles[type] || 'projeto-consolidado.pdf'
      );

      setProjectDocs((prev) => ({
        ...prev,
        [type]: { rawFiles: updatedRaw, mergedResult: merged, isMerging: false }
      }));
    } catch (err) {
      setProjectDocs((prev) => ({
        ...prev,
        [type]: { ...prev[type], isMerging: false }
      }));
    }
  };

  const handleOpenPdfViewer = (type: 'executive' | 'structural' | 'electrical' | 'plumbing') => {
    const doc = projectDocs[type];
    if (!doc.mergedResult) return;

    const typeLabels: Record<string, string> = {
      executive: 'Projeto Executivo / Arquitetônico Consolidado',
      structural: 'Projeto Estrutural & Fundações Consolidado',
      electrical: 'Projeto Elétrico Consolidado',
      plumbing: 'Projeto Hidrossanitário Consolidado'
    };

    const sizeFormatted = (doc.mergedResult.totalSizeBytes / 1024 / 1024).toFixed(1) + ' MB';

    setViewerModal({
      isOpen: true,
      title: typeLabels[type],
      pdfUrl: doc.mergedResult.mergedUrl,
      fileName: doc.mergedResult.fileName,
      totalPages: doc.mergedResult.totalPages,
      totalSizeFormatted: sizeFormatted,
      sheetNames: doc.mergedResult.sheetNames
    });
  };

  const handleExtractWithAi = async () => {
    const attachedTypes = (['executive', 'structural', 'electrical', 'plumbing'] as const).filter(
      (k) => projectDocs[k].rawFiles.length > 0
    );

    const pendingFiles = attachedTypes.flatMap((typeKey) =>
      projectDocs[typeKey].rawFiles
        .filter((item) => !processedFileIds.has(item.id))
        .map((item) => ({
          typeKey,
          item,
        }))
    );

    if (pendingFiles.length === 0) {
      alert('Todos os arquivos anexados já foram processados.');
      return;
    }

    setIsExtractingMaterials(true);
    setExtractionSourceInfo(null);

    try {
      const typeLabels: Record<string, string> = {
        executive: 'Projeto Executivo / Arquitetônico',
        structural: 'Projeto Estrutural / Fundações',
        electrical: 'Projeto Elétrico',
        plumbing: 'Projeto Hidrossanitário'
      };
      const files = pendingFiles.map(({ typeKey, item }) =>
        ({ file: item.file, category: typeLabels[typeKey] })
      );

      const job = await startMaterialExtraction(files, {
        projectName: formData.name,
        typology: formData.typology,
        totalAreaM2: formData.totalAreaM2 === '' ? null : Number(formData.totalAreaM2),
        floorsCount: formData.floorsCount === '' ? null : Number(formData.floorsCount)
      });
      setExtractionJobs((previous) => [job, ...previous.filter((item) => item.id !== job.id)]);
      setProcessedFileIds((previous) => {
        const next = new Set(previous);
        pendingFiles.forEach(({ item }) => next.add(item.id));
        return next;
      });
      setExtractionSourceInfo('A extração foi iniciada em segundo plano.');
    } catch (e) {
      console.error('Extraction failed:', e);
      setIsExtractingMaterials(false);
      setExtractionSourceInfo('⚠️ Não foi possível processar os materiais no momento. Tente novamente ou cadastre os insumos manualmente.');
    }
    setIsExtractingMaterials(false);
  };

  // Milestone Actions
  const handleUpdateMilestone = (id: string, field: 'name' | 'weight', value: string) => {
    setFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.map((m) =>
        m.id === id ? { ...m, [field]: field === 'weight' ? Math.min(100, Math.max(0, Number(value) || 0)) : value } : m
      )
    }));
  };

  const handleAddMilestone = () => {
    const newId = crypto.randomUUID();
    setFormData((prev) => ({
      ...prev,
      milestones: [
        ...prev.milestones,
        { id: newId, name: '', weight: 0 }
      ]
    }));
  };

  const handleRemoveMilestone = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      milestones: rebalanceWeights(prev.milestones.filter((m) => m.id !== id))
    }));
  };

  const totalMilestoneWeight = Math.round(formData.milestones.reduce((acc, m) => acc + m.weight, 0) * 100) / 100;

  // Material (Lista de Materiais) Actions
  const handleUpdateMaterial = (id: string, field: keyof MaterialItem, value: any) => {
    setFormData((prev) => ({
      ...prev,
      initialMaterials: prev.initialMaterials.map((mat) =>
        mat.id === id ? {
          ...mat,
          [field]: (field === 'quantity' || field === 'estimatedUnitCost' || field === 'wasteFactorPercent') ? Number(value) : value
        } : mat
      )
    }));
  };

  const handleAddMaterial = () => {
    const newId = `b-${Date.now()}`;
    setFormData((prev) => ({
      ...prev,
      initialMaterials: [
        ...prev.initialMaterials,
        {
          id: newId,
          name: '',
          category: '',
          quantity: 0,
          unit: '',
          estimatedUnitCost: 0,
          wasteFactorPercent: 0,
          sourceProject: 'Manual'
        }
      ]
    }));
  };

  const handleRemoveMaterial = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      initialMaterials: prev.initialMaterials.filter((mat) => mat.id !== id)
    }));
  };

  const totalEstimatedMaterialsCost = formData.initialMaterials.reduce(
    (acc, m) => {
      const baseQty = Number(m.quantity) || 0;
      const waste = 1 + ((Number(m.wasteFactorPercent) || 0) / 100);
      const totalQty = baseQty * waste;
      return acc + (totalQty * (Number(m.estimatedUnitCost) || 0));
    },
    0
  );

  // Crew Actions
  const handleUpdateCrew = (id: string, field: keyof CrewItem, value: any) => {
    setFormData((prev) => ({
      ...prev,
      crewTeam: prev.crewTeam.map((c) =>
        c.id === id ? { ...c, [field]: (field === 'count' || field === 'hourlyRate') ? Number(value) : value } : c
      )
    }));
  };

  const handleAddCrew = () => {
    const newId = `c-${Date.now()}`;
    setFormData((prev) => ({
      ...prev,
      crewTeam: [
        ...prev.crewTeam,
        { id: newId, trade: '', count: 0, hourlyRate: 0 }
      ]
    }));
  };

  const handleRemoveCrew = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      crewTeam: prev.crewTeam.filter((c) => c.id !== id)
    }));
  };

  const totalCrewCount = formData.crewTeam.reduce((acc, c) => acc + (Number(c.count) || 0), 0);

  // Supplier Actions
  const handleUpdateSupplier = (id: string, field: keyof SupplierItem, value: any) => {
    setFormData((prev) => ({
      ...prev,
      preferredSuppliers: prev.preferredSuppliers.map((s) =>
        s.id === id ? { ...s, [field]: field === 'leadTimeDays' ? Number(value) : value } : s
      )
    }));
  };

  const handleAddSupplier = () => {
    const newId = `s-${Date.now()}`;
    setFormData((prev) => ({
      ...prev,
      preferredSuppliers: [
        ...prev.preferredSuppliers,
        {
          id: newId,
          name: '',
          category: '',
          leadTimeDays: 0,
          contactChannel: 'WhatsApp',
          contact: '',
          phone: '',
          email: ''
        }
      ]
    }));
  };

  const handleRemoveSupplier = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      preferredSuppliers: prev.preferredSuppliers.filter((s) => s.id !== id)
    }));
  };

  const nextStep = () => setCurrentStep((prev) => Math.min(8, prev + 1));
  const prevStep = () => setCurrentStep((prev) => Math.max(1, prev - 1));

  const steps = [
    { num: 1, title: t.onboarding.step1, icon: Building2 },
    { num: 2, title: t.onboarding.step2, icon: MapPin },
    { num: 3, title: t.onboarding.step3, icon: ListChecks },
    { num: 4, title: t.onboarding.step4, icon: Calendar },
    { num: 5, title: t.onboarding.step5, icon: Package },
    { num: 6, title: t.onboarding.step6, icon: DollarSign },
    { num: 7, title: t.onboarding.step7, icon: Users },
    { num: 8, title: t.onboarding.step8, icon: Rocket }
  ];
  const hasPendingExtractionFiles = (
    ['executive', 'structural', 'electrical', 'plumbing'] as const
  ).some((typeKey) =>
    projectDocs[typeKey].rawFiles.some((item) => !processedFileIds.has(item.id))
  );

  const normalizeMunicipalitySearch = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const municipalityQuery = normalizeMunicipalitySearch(formData.city);
  const municipalitySuggestions = formData.state
    ? (BRAZIL_MUNICIPALITIES_BY_UF[formData.state] ?? [])
        .filter((municipality) => {
          if (!municipalityQuery) return true;
          return normalizeMunicipalitySearch(municipality).includes(municipalityQuery);
        })
        .slice(0, 8)
    : [];

  return (
    <div className="relative bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 w-full min-w-0 space-y-6">
      <button
        type="button"
        onClick={onCancel}
        aria-label="Fechar cadastro"
        title="Fechar cadastro"
        className="absolute top-3 right-3 z-10 p-1.5 rounded-full border border-slate-300 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Progress tracker */}
      <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
        {steps.map((s) => {
          const Icon = s.icon;
          const isDone = currentStep > s.num;
          const isCurrent = currentStep === s.num;
          return (
            <button
              key={s.num}
              onClick={() => setCurrentStep(s.num)}
              className={`flex flex-col items-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                isCurrent
                  ? 'border-amber-500 bg-amber-50 text-amber-950 font-bold shadow-xs ring-2 ring-amber-400/30'
                  : isDone
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 text-slate-400 hover:border-slate-300'
              }`}
            >
              <Icon className="h-4 w-4 mb-1" />
              <span className="text-[10px] leading-tight line-clamp-1">{s.title}</span>
            </button>
          );
        })}
      </div>

      {extractionJobs.length > 0 && (
        <div className="space-y-2" aria-label="Status das extrações">
          {extractionJobs.map((job) => {
            const eta = job.estimatedCompletionAt
              ? new Date(job.estimatedCompletionAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
              : null;
            const statusLabel =
              job.status === 'queued'
                ? 'Aguardando processamento'
                : job.status === 'processing'
                  ? 'Processando'
                  : job.status === 'completed'
                    ? 'Concluído'
                    : job.status === 'partial'
                      ? 'Concluído parcialmente'
                      : 'Falhou';
            return (
              <div key={job.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-slate-800">{statusLabel}</span>
                  {job.totalUnits > 1 ? (
                    <span className="font-mono text-slate-600">{job.completedUnits}/{job.totalUnits}</span>
                  ) : job.status === 'queued' || job.status === 'processing' ? (
                    <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                  ) : null}
                </div>
                {job.totalUnits > 1 && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${job.progressPercent}%` }}
                    />
                  </div>
                )}
                {eta && ['queued', 'processing'].includes(job.status) && (
                  <p className="mt-2 text-slate-500">Previsão de término: {eta}</p>
                )}
                {job.status === 'completed' || job.status === 'partial'
                  ? <p className="mt-2 text-emerald-700">Resultado disponível para revisão.</p>
                  : null}
                {job.status === 'failed'
                  ? <p className="mt-2 text-rose-700">Esta extração não pôde ser concluída.</p>
                  : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Step Content */}
      <div className="min-h-[380px] bg-slate-50/70 p-5 rounded-2xl border border-slate-200">
        {/* Step 1: Identificação & Responsáveis */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-base border-b pb-2">
              <Building2 className="h-5 w-5 text-amber-500" />
              <span>Etapa 1: Identificação da Obra & Responsáveis Técnicos</span>
            </div>

            <div>
              <div>
                <label htmlFor="project-name" className="block text-xs font-semibold text-slate-700 mb-1">Nome do Empreendimento / Obra *</label>
                <input
                  id="project-name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  placeholder="Ex: Residencial Reserva das Flores"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição do Projeto & Escopo Geral</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:outline-none"
                rows={2}
                placeholder="Ex: Sobrado contemporâneo 3 suítes, energia solar e área gourmet com piscina..."
              />
            </div>

            <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                <UserCheck className="h-4 w-4 text-blue-600" />
                <span>Envolvidos no projeto</span>
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="owner-name" className="block text-[11px] font-medium text-slate-600 mb-0.5">Nome do Proprietário / Cliente</label>
                  <input
                    id="owner-name"
                    type="text"
                    value={formData.ownerName}
                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="owner-contact" className="block text-[11px] font-medium text-slate-600 mb-0.5">Telefone / WhatsApp do Proprietário</label>
                  <input
                    id="owner-contact"
                    type="text"
                    value={formData.ownerContact}
                    onChange={(e) => setFormData({ ...formData, ownerContact: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="engineer-name" className="block text-[11px] font-medium text-slate-600 mb-0.5">Engenheiro / Arquiteto Responsável</label>
                  <input
                    id="engineer-name"
                    type="text"
                    value={formData.engineerName}
                    onChange={(e) => setFormData({ ...formData, engineerName: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="engineer-registration" className="block text-[11px] font-medium text-slate-600 mb-0.5">Registro Profissional (CREA / CAU)</label>
                  <input
                    id="engineer-registration"
                    type="text"
                    value={formData.creaCau}
                    onChange={(e) => setFormData({ ...formData, creaCau: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white font-mono"
                  />
                </div>
                {formData.otherParticipants.map((person, index) => (
                  <div key={person.id} className="col-span-full grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
                    <div>
                      <label htmlFor={`${person.id}-name`} className="block text-[11px] font-medium text-slate-600 mb-0.5">Nome do envolvido {index + 1}</label>
                      <input id={`${person.id}-name`} value={person.name} onChange={(e) => setFormData(prev => ({
                        ...prev, otherParticipants: prev.otherParticipants.map(p => p.id === person.id ? { ...p, name: e.target.value } : p)
                      }))} className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white" />
                    </div>
                    <div>
                      <label htmlFor={`${person.id}-role`} className="block text-[11px] font-medium text-slate-600 mb-0.5">Função do envolvido {index + 1}</label>
                      <input id={`${person.id}-role`} value={person.role} onChange={(e) => setFormData(prev => ({
                        ...prev, otherParticipants: prev.otherParticipants.map(p => p.id === person.id ? { ...p, role: e.target.value } : p)
                      }))} className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white" />
                    </div>
                    <div>
                      <label htmlFor={`${person.id}-contact`} className="block text-[11px] font-medium text-slate-600 mb-0.5">Contato do envolvido {index + 1}</label>
                      <input id={`${person.id}-contact`} value={person.contact} onChange={(e) => setFormData(prev => ({
                        ...prev, otherParticipants: prev.otherParticipants.map(p => p.id === person.id ? { ...p, contact: e.target.value } : p)
                      }))} className="w-full px-3 py-1.5 text-xs bg-slate-50 border rounded-lg focus:bg-white" />
                    </div>
                    <button type="button" aria-label={`Remover envolvido ${index + 1}`} onClick={() => setFormData(prev => ({
                      ...prev, otherParticipants: prev.otherParticipants.filter(p => p.id !== person.id)
                    }))} className="p-2 text-slate-500 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setFormData(prev => ({
                  ...prev, otherParticipants: [...prev.otherParticipants, { id: crypto.randomUUID(), name: '', role: '', contact: '' }]
                }))} className="flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900">
                  <Plus className="h-4 w-4" /> Adicionar outro envolvido
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Localização & Índices */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-base border-b pb-2">
              <MapPin className="h-5 w-5 text-amber-500" />
              <span>Etapa 2: Localização & Índices Regionais de Custo</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="project-state" className="block text-xs font-semibold text-slate-700 mb-1">Estado (UF)</label>
                <select
                  id="project-state"
                  value={formData.state}
                  onChange={(e) => {
                    setFormData((previous) => ({
                      ...previous,
                      state: e.target.value,
                      city: '',
                    }));
                    setCityMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                >
                  <option value="">Selecione o estado</option>
                  {BRAZILIAN_UFS.map((uf) => (
                    <option key={uf.sigla} value={uf.sigla}>
                      {uf.nome} ({uf.sigla})
                    </option>
                  ))}
                </select>
              </div>
              <div className="relative md:col-span-2">
                <label htmlFor="project-city" className="block text-xs font-semibold text-slate-700 mb-1">Município / Cidade</label>
                <input
                  id="project-city"
                  type="text"
                  value={formData.city}
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={cityMenuOpen}
                  aria-controls="municipality-options"
                  autoComplete="off"
                  placeholder={formData.state ? 'Digite o município' : 'Selecione o estado primeiro'}
                  disabled={!formData.state}
                  onFocus={() => setCityMenuOpen(Boolean(formData.state))}
                  onChange={(e) => {
                    setFormData((previous) => ({ ...previous, city: e.target.value }));
                    setCityMenuOpen(Boolean(formData.state));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setCityMenuOpen(false);
                    if (e.key === 'Enter' && municipalitySuggestions.length === 1) {
                      e.preventDefault();
                      setFormData((previous) => ({
                        ...previous,
                        city: municipalitySuggestions[0],
                      }));
                      setCityMenuOpen(false);
                    }
                  }}
                  onBlur={() => window.setTimeout(() => setCityMenuOpen(false), 100)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                />
                {cityMenuOpen && municipalitySuggestions.length > 0 && (
                  <div
                    id="municipality-options"
                    role="listbox"
                    className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
                  >
                    {municipalitySuggestions.map((municipality) => (
                      <button
                        key={municipality}
                        type="button"
                        role="option"
                        aria-selected={formData.city === municipality}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setFormData((previous) => ({ ...previous, city: municipality }));
                          setCityMenuOpen(false);
                        }}
                        className="block w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-amber-50 hover:text-slate-950"
                      >
                        {municipality}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço da Obra / Bairro / Loteamento</label>
              <input
                type="text"
                value={formData.neighborhood}
                onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                placeholder="Ex: Rua das Acácias, 140 - Jardim das Palmeiras"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <label className="block text-xs font-bold text-slate-800 mb-1">Catálogo de Preços de Referência</label>
                <select
                  value={formData.referenceIndex}
                  onChange={(e) => setFormData({ ...formData, referenceIndex: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                >
                  <option value="">Selecione o catálogo</option>
                  <option value="SINAPI">SINAPI (Caixa Econômica Federal / IBGE)</option>
                  <option value="CUB">CUB (SindusCon Regional - NBR 12.721)</option>
                  <option value="CUSTOM">Padrão Próprio da Construtora (Tabela Interna)</option>
                </select>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Utilizado para calibrar orçamentos e produtividade horária das equipes.
                </span>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <label className="block text-xs font-bold text-slate-800 mb-1">Regime Tributário da Mão de Obra</label>
                <select
                  value={formData.taxRegime}
                  onChange={(e) => setFormData({ ...formData, taxRegime: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                >
                  <option value="">Selecione o regime</option>
                  <option value="nao_desonerado">Não Desonerado (Encargos Sociais Padrão ~115%)</option>
                  <option value="desonerado">Desonerado (Lei 12.546 / CPRB ~85%)</option>
                </select>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Define o multiplicador de encargos trabalhistas sobre a folha da obra.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Tipologia, Lote & Área */}
        {currentStep === 3 && (
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-base border-b pb-2">
              <ListChecks className="h-5 w-5 text-amber-500" />
              <span>Etapa 3: Tipologia Construtiva, Terreno & Pavimentos</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Classificação CUB / Tipologia Construtiva</label>
              <select
                value={formData.typology}
                onChange={(e) => setFormData({ ...formData, typology: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500"
              >
                <option value="">Selecione a tipologia</option>
                <option value="R1-N (Residencial Unifamiliar Padrão Normal)">R1-N: Residencial Unifamiliar Padrão Normal</option>
                <option value="R1-A (Residencial Unifamiliar Padrão Alto)">R1-A: Residencial Unifamiliar Padrão Alto</option>
                <option value="R1-B (Residencial Unifamiliar Padrão Baixo)">R1-B: Residencial Unifamiliar Padrão Baixo</option>
                <option value="PP-4N (Prédio Popular 4 Pavimentos)">PP-4N: Edifício Multifamiliar 4 Pavimentos</option>
                <option value="CS-N (Comercial Salas e Lojas)">CS-N: Comercial Salas e Lojas Padrão Normal</option>
                <option value="GI (Galpão Industrial)">GI: Galpão Industrial com Piso Reforçado</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Área do Lote / Terreno (m²)</label>
                <input
                  type="number"
                  value={formData.lotAreaM2}
                  onChange={(e) => setFormData({ ...formData, lotAreaM2: e.target.value === '' ? '' : Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                  min={1}
                />
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Área Construída Total (m²)</label>
                <input
                  type="number"
                  value={formData.totalAreaM2}
                  onChange={(e) => setFormData({ ...formData, totalAreaM2: e.target.value === '' ? '' : Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                  min={1}
                />
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Número de Pavimentos</label>
                <input
                  type="number"
                  value={formData.floorsCount}
                  onChange={(e) => setFormData({ ...formData, floorsCount: e.target.value === '' ? '' : Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:bg-white"
                  min={1}
                />
              </div>
            </div>

            {/* Calculations Callout */}
            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
              <span className="text-amber-900 font-medium">
                Taxa de Aproveitamento Estimada: <strong>{formData.lotAreaM2 && formData.totalAreaM2 !== '' ? `${((formData.totalAreaM2 / formData.lotAreaM2) * 100).toFixed(1)}%` : 'Não informada'}</strong>
              </span>
              {formData.floorsCount !== '' && <span className="text-amber-800 font-mono text-[11px]">
                {formData.floorsCount} {formData.floorsCount === 1 ? 'Pavimento (Térreo)' : 'Pavimentos'}
              </span>}
            </div>
          </div>
        )}

        {/* Step 4: Prazos & Orçamento */}
        {currentStep === 4 && (
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-base border-b pb-2">
              <Calendar className="h-5 w-5 text-amber-500" />
              <span>Etapa 4: Cronograma Geral & Orçamento Estimado</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Data de Início da Obra</label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Data Prevista de Conclusão (Entrega)</label>
                <input
                  type="date"
                  value={formData.targetEndDate}
                  onChange={(e) => setFormData({ ...formData, targetEndDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="project-budget" className="block text-xs font-semibold text-slate-700 mb-1">Orçamento Geral Previsto (R$)</label>
              <input
                type="number"
                value={formData.budget}
                id="project-budget"
                onChange={(e) => setFormData({ ...formData, budget: e.target.value === '' ? '' : Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 font-mono font-bold text-slate-900"
                step={5000}
              />
            </div>

            {/* Cost per square meter indicator */}
            <div className="p-4 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Custo Médio Calculado por m²</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {formData.totalAreaM2 && formData.budget !== ''
                    ? `${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(formData.budget / formData.totalAreaM2)} / m²`
                    : 'Não informado'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Etapas Construtivas (100% Editável) */}
        {currentStep === 5 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-2">
              <div className="flex items-center space-x-2 text-slate-800 font-bold text-base">
                <Package className="h-5 w-5 text-amber-500" />
                <span>Etapa 5: Etapas Construtivas & Distribuição do Custo</span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="ml-auto flex items-center space-x-1 px-3 py-1 text-xs font-bold border border-slate-300 bg-white text-black hover:bg-slate-50 rounded-lg transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar Etapa</span>
                </button>
              </div>
            </div>

            {/* Total Weight Notification */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                totalMilestoneWeight === 100
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              <div className="flex items-center space-x-2">
                {totalMilestoneWeight === 100 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                )}
                <span>
                  Total do custo distribuído: <strong>{totalMilestoneWeight}%</strong>
                  {totalMilestoneWeight !== 100 && ' (Atenção: ajuste os percentuais para totalizar 100%.)'}
                  {' '}Ao remover uma etapa, os percentuais são recalculados automaticamente.
                </span>
              </div>

            </div>

            {/* Editable Milestones List */}
            <div className="max-h-96 overflow-auto">
              <table className="w-full min-w-[560px] text-xs">
                <thead>
                  <tr className="text-left text-slate-600">
                    <th className="p-2">Etapa</th>
                    <th className="p-2">% do custo total</th>
                    <th className="p-2">Custo da etapa</th>
                    <th className="p-2"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {formData.milestones.map((m, idx) => (
                    <tr key={m.id} className="border-b border-slate-200">
                      <td className="p-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-400">{idx + 1}.</span>
                          <input
                            type="text"
                            aria-label={`Nome da etapa ${idx + 1}`}
                            value={m.name}
                            onChange={(e) => handleUpdateMilestone(m.id, 'name', e.target.value)}
                            className="min-w-0 flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                            placeholder="Nome da fase da obra"
                          />
                        </div>
                      </td>
                      <td className="p-2">
                        <div className="flex items-center space-x-1">
                          <input
                            type="number"
                            aria-label={`% do custo total da etapa ${idx + 1}`}
                            value={m.weight}
                            onChange={(e) => handleUpdateMilestone(m.id, 'weight', e.target.value)}
                            className="w-16 px-2 py-1.5 text-xs text-right bg-slate-50 border border-slate-200 rounded-lg focus:bg-white font-mono font-bold"
                            min={0}
                            max={100}
                            step={0.01}
                          />
                          <span className="text-xs text-slate-500 font-bold">%</span>
                        </div>
                      </td>
                      <td className="p-2 whitespace-nowrap font-mono">
                        {formData.budget !== ''
                          ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(formData.budget) * m.weight / 100)
                          : 'Informe o orçamento'}
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          aria-label={`Remover etapa ${idx + 1}`}
                          onClick={() => handleRemoveMilestone(m.id)}
                          className="ml-auto p-1.5 border border-slate-300 bg-white text-black hover:bg-slate-50 rounded-lg transition"
                          title="Remover etapa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!formData.milestones.length && <p className="p-3 text-sm text-slate-500">Nenhuma etapa. Adicione as etapas da obra.</p>}
            </div>
          </div>
        )}

        {/* Step 6: Documentos de Engenharia & Lista de Materiais */}
        {currentStep === 6 && (
          <div className="space-y-5">
            {/* Step Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
              <div>
                <div className="flex items-center space-x-2 text-slate-900 font-bold text-base">
                  <DollarSign className="h-5 w-5 text-amber-500" />
                  <span>Etapa 6: Documentos de Engenharia & Lista de Materiais</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  A lista inicial inicia em branco. Anexe os projetos complementares para extração automatizada de quantitativos com a Claude ou cadastre manualmente.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddMaterial}
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg shadow-2xs transition self-start sm:self-auto"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar Insumo Manual</span>
              </button>
            </div>

            {/* 4 Dedicated Upload Cards for Core Engineering Projects with Multi-PDF Merge */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                  <UploadCloud className="h-4 w-4 text-blue-600" />
                  <span>Upload & Consolidação dos Projetos Complementares</span>
                </span>
                <span className="text-[11px] text-slate-500">
                  Selecione múltiplos PDFs por categoria. O sistema unifica as pranchas em um único documento para visualização e extração.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Projeto Executivo / Arquitetônico */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.executive.rawFiles.length > 0 ? 'bg-blue-50/70 border-blue-300' : 'bg-white border-slate-200 hover:border-blue-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Proj. Executivo</h4>
                          <span className="text-[10px] text-slate-400">Arquitetura / Alvenaria</span>
                        </div>
                      </div>
                      {projectDocs.executive.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('executive')}
                          className="text-slate-400 hover:text-rose-600 p-0.5 text-[11px] font-semibold"
                          title="Limpar todos os arquivos da categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 space-y-2">
                      {projectDocs.executive.isMerging ? (
                        <div className="flex items-center justify-center p-3 text-xs text-blue-700 bg-blue-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Consolidando PDFs...</span>
                        </div>
                      ) : projectDocs.executive.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2.5 rounded-lg border border-blue-200 space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-blue-900">
                                {projectDocs.executive.rawFiles.length} {projectDocs.executive.rawFiles.length === 1 ? 'prancha' : 'pranchas'}
                              </span>
                              {projectDocs.executive.mergedResult && (
                                <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-mono font-semibold">
                                  {projectDocs.executive.mergedResult.totalPages} págs
                                </span>
                              )}
                            </div>

                            {/* View & Download Actions */}
                            {projectDocs.executive.mergedResult && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('executive')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[11px] font-semibold transition shadow-2xs"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Visualizar</span>
                                </button>
                                <a
                                  href={projectDocs.executive.mergedResult.mergedUrl}
                                  download={projectDocs.executive.mergedResult.fileName}
                                  className="p-1 text-blue-700 hover:bg-blue-50 border border-blue-200 rounded-md transition"
                                  title="Baixar PDF unificado"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            )}

                            {/* Sheet Files List */}
                            <div className="max-h-20 overflow-y-auto space-y-1 pt-1 border-t border-slate-100">
                              {projectDocs.executive.rawFiles.map((f) => (
                                <div key={f.id} className="flex items-center justify-between text-[10px] text-slate-600">
                                  <span className="truncate max-w-[130px]" title={f.name}>{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCategoryFile('executive', f.id)}
                                    className="text-slate-400 hover:text-rose-500 ml-1"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          <label className="flex items-center justify-center space-x-1 p-1.5 border border-dashed border-blue-300 rounded-lg cursor-pointer hover:bg-blue-100/50 transition text-center">
                            <FolderPlus className="h-3 w-3 text-blue-600" />
                            <span className="text-[10px] font-semibold text-blue-700">+ Adicionar Pranchas</span>
                            <input
                              type="file"
                              multiple
                                                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                              onChange={(e) => handleFileUpload('executive', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 hover:border-blue-400 transition text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="text-[11px] font-semibold text-blue-700">Anexar Pranchas</span>
                          <span className="text-[9px] text-slate-400">Selecione 1 ou vários PDFs</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            onChange={(e) => handleFileUpload('executive', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Projeto Estrutural / Fundações */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.structural.rawFiles.length > 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-slate-200 hover:border-amber-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg">
                          <Layers className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Fundação & Estrutura</h4>
                          <span className="text-[10px] text-slate-400">Aço CA-50, Fck, Fôrmas</span>
                        </div>
                      </div>
                      {projectDocs.structural.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('structural')}
                          className="text-slate-400 hover:text-rose-600 p-0.5 text-[11px] font-semibold"
                          title="Limpar todos os arquivos da categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 space-y-2">
                      {projectDocs.structural.isMerging ? (
                        <div className="flex items-center justify-center p-3 text-xs text-amber-800 bg-amber-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Consolidando PDFs...</span>
                        </div>
                      ) : projectDocs.structural.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2.5 rounded-lg border border-amber-200 space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-900">
                                {projectDocs.structural.rawFiles.length} {projectDocs.structural.rawFiles.length === 1 ? 'prancha' : 'pranchas'}
                              </span>
                              {projectDocs.structural.mergedResult && (
                                <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-mono font-semibold">
                                  {projectDocs.structural.mergedResult.totalPages} págs
                                </span>
                              )}
                            </div>

                            {/* View & Download Actions */}
                            {projectDocs.structural.mergedResult && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('structural')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-md text-[11px] font-bold transition shadow-2xs"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Visualizar</span>
                                </button>
                                <a
                                  href={projectDocs.structural.mergedResult.mergedUrl}
                                  download={projectDocs.structural.mergedResult.fileName}
                                  className="p-1 text-amber-800 hover:bg-amber-50 border border-amber-200 rounded-md transition"
                                  title="Baixar PDF unificado"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            )}

                            {/* Sheet Files List */}
                            <div className="max-h-20 overflow-y-auto space-y-1 pt-1 border-t border-slate-100">
                              {projectDocs.structural.rawFiles.map((f) => (
                                <div key={f.id} className="flex items-center justify-between text-[10px] text-slate-600">
                                  <span className="truncate max-w-[130px]" title={f.name}>{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCategoryFile('structural', f.id)}
                                    className="text-slate-400 hover:text-rose-500 ml-1"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          <label className="flex items-center justify-center space-x-1 p-1.5 border border-dashed border-amber-300 rounded-lg cursor-pointer hover:bg-amber-100/50 transition text-center">
                            <FolderPlus className="h-3 w-3 text-amber-700" />
                            <span className="text-[10px] font-semibold text-amber-800">+ Adicionar Pranchas</span>
                            <input
                              type="file"
                              multiple
                                                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                              onChange={(e) => handleFileUpload('structural', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 hover:border-amber-400 transition text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="text-[11px] font-semibold text-amber-700">Anexar Pranchas</span>
                          <span className="text-[9px] text-slate-400">Selecione 1 ou vários PDFs (ex: 10+ pranchas)</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            onChange={(e) => handleFileUpload('structural', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Projeto Elétrico */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.electrical.rawFiles.length > 0 ? 'bg-purple-50/70 border-purple-300' : 'bg-white border-slate-200 hover:border-purple-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
                          <FileCode2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Projeto Elétrico</h4>
                          <span className="text-[10px] text-slate-400">Cabos, Eletrodutos, QGBT</span>
                        </div>
                      </div>
                      {projectDocs.electrical.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('electrical')}
                          className="text-slate-400 hover:text-rose-600 p-0.5 text-[11px] font-semibold"
                          title="Limpar todos os arquivos da categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 space-y-2">
                      {projectDocs.electrical.isMerging ? (
                        <div className="flex items-center justify-center p-3 text-xs text-purple-700 bg-purple-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Consolidando PDFs...</span>
                        </div>
                      ) : projectDocs.electrical.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2.5 rounded-lg border border-purple-200 space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-purple-900">
                                {projectDocs.electrical.rawFiles.length} {projectDocs.electrical.rawFiles.length === 1 ? 'prancha' : 'pranchas'}
                              </span>
                              {projectDocs.electrical.mergedResult && (
                                <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded font-mono font-semibold">
                                  {projectDocs.electrical.mergedResult.totalPages} págs
                                </span>
                              )}
                            </div>

                            {/* View & Download Actions */}
                            {projectDocs.electrical.mergedResult && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('electrical')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-md text-[11px] font-semibold transition shadow-2xs"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Visualizar</span>
                                </button>
                                <a
                                  href={projectDocs.electrical.mergedResult.mergedUrl}
                                  download={projectDocs.electrical.mergedResult.fileName}
                                  className="p-1 text-purple-700 hover:bg-purple-50 border border-purple-200 rounded-md transition"
                                  title="Baixar PDF unificado"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            )}

                            {/* Sheet Files List */}
                            <div className="max-h-20 overflow-y-auto space-y-1 pt-1 border-t border-slate-100">
                              {projectDocs.electrical.rawFiles.map((f) => (
                                <div key={f.id} className="flex items-center justify-between text-[10px] text-slate-600">
                                  <span className="truncate max-w-[130px]" title={f.name}>{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCategoryFile('electrical', f.id)}
                                    className="text-slate-400 hover:text-rose-500 ml-1"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          <label className="flex items-center justify-center space-x-1 p-1.5 border border-dashed border-purple-300 rounded-lg cursor-pointer hover:bg-purple-100/50 transition text-center">
                            <FolderPlus className="h-3 w-3 text-purple-600" />
                            <span className="text-[10px] font-semibold text-purple-700">+ Adicionar Pranchas</span>
                            <input
                              type="file"
                              multiple
                                                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                              onChange={(e) => handleFileUpload('electrical', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 hover:border-purple-400 transition text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="text-[11px] font-semibold text-purple-700">Anexar Pranchas</span>
                          <span className="text-[9px] text-slate-400">Selecione 1 ou vários PDFs</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            onChange={(e) => handleFileUpload('electrical', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Projeto Hidrossanitário */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.plumbing.rawFiles.length > 0 ? 'bg-cyan-50/70 border-cyan-300' : 'bg-white border-slate-200 hover:border-cyan-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-cyan-100 text-cyan-800 rounded-lg">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Hidrossanitário</h4>
                          <span className="text-[10px] text-slate-400">Tubos, Caixas, Registros</span>
                        </div>
                      </div>
                      {projectDocs.plumbing.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('plumbing')}
                          className="text-slate-400 hover:text-rose-600 p-0.5 text-[11px] font-semibold"
                          title="Limpar todos os arquivos da categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 space-y-2">
                      {projectDocs.plumbing.isMerging ? (
                        <div className="flex items-center justify-center p-3 text-xs text-cyan-800 bg-cyan-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Consolidando PDFs...</span>
                        </div>
                      ) : projectDocs.plumbing.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2.5 rounded-lg border border-cyan-200 space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-cyan-900">
                                {projectDocs.plumbing.rawFiles.length} {projectDocs.plumbing.rawFiles.length === 1 ? 'prancha' : 'pranchas'}
                              </span>
                              {projectDocs.plumbing.mergedResult && (
                                <span className="text-[10px] bg-cyan-100 text-cyan-800 px-1.5 py-0.5 rounded font-mono font-semibold">
                                  {projectDocs.plumbing.mergedResult.totalPages} págs
                                </span>
                              )}
                            </div>

                            {/* View & Download Actions */}
                            {projectDocs.plumbing.mergedResult && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('plumbing')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-1 bg-cyan-600 hover:bg-cyan-700 text-white rounded-md text-[11px] font-semibold transition shadow-2xs"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Visualizar</span>
                                </button>
                                <a
                                  href={projectDocs.plumbing.mergedResult.mergedUrl}
                                  download={projectDocs.plumbing.mergedResult.fileName}
                                  className="p-1 text-cyan-800 hover:bg-cyan-50 border border-cyan-200 rounded-md transition"
                                  title="Baixar PDF unificado"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            )}

                            {/* Sheet Files List */}
                            <div className="max-h-20 overflow-y-auto space-y-1 pt-1 border-t border-slate-100">
                              {projectDocs.plumbing.rawFiles.map((f) => (
                                <div key={f.id} className="flex items-center justify-between text-[10px] text-slate-600">
                                  <span className="truncate max-w-[130px]" title={f.name}>{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveCategoryFile('plumbing', f.id)}
                                    className="text-slate-400 hover:text-rose-500 ml-1"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          <label className="flex items-center justify-center space-x-1 p-1.5 border border-dashed border-cyan-300 rounded-lg cursor-pointer hover:bg-cyan-100/50 transition text-center">
                            <FolderPlus className="h-3 w-3 text-cyan-700" />
                            <span className="text-[10px] font-semibold text-cyan-800">+ Adicionar Pranchas</span>
                            <input
                              type="file"
                              multiple
                                                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                              onChange={(e) => handleFileUpload('plumbing', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 hover:border-cyan-400 transition text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="text-[11px] font-semibold text-cyan-700">Anexar Pranchas</span>
                          <span className="text-[9px] text-slate-400">Selecione 1 ou vários PDFs</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            onChange={(e) => handleFileUpload('plumbing', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Extraction Trigger Card */}
            <div className="flex w-full justify-center">
              <button
                type="button"
                onClick={handleExtractWithAi}
                disabled={isExtractingMaterials || !hasPendingExtractionFiles}
                className="w-full md:w-auto flex items-center justify-center space-x-2 px-5 py-2.5 bg-linear-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black rounded-xl text-xs shadow-md transition disabled:opacity-50"
              >
                {isExtractingMaterials ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-slate-950" />
                    <span>Processando com Claude...</span>
                  </>
                ) : (
                  hasPendingExtractionFiles ? (
                    <>
                      <Sparkles className="h-4 w-4 text-slate-950" />
                      <span>Extrair Lista de Materiais</span>
                    </>
                  ) : (
                    <span>Arquivos já processados</span>
                  )
                )}
              </button>
            </div>

            {/* Extraction Banner Feedback */}
            {extractionSourceInfo && (
              <div role="status" className={`p-3 border rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${extractionSourceInfo.startsWith('⚠️') ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">{extractionSourceInfo}</span>
                </div>
              </div>
            )}

            {formData.extractionReport && <MaterialReportView report={formData.extractionReport} />}

            {/* Cost & Summary Header */}
            <div className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Itens na lista: <strong className="text-slate-900 font-bold">{formData.initialMaterials.length} insumos</strong>
                {formData.initialMaterials.length === 0 && ' (lista em branco)'}
              </span>
              <span className="text-slate-800 font-mono">
                Custo total estimado inicial (com perdas): <strong className="text-sm text-slate-950 font-black">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalEstimatedMaterialsCost)}
                </strong>
              </span>
            </div>

            {/* Editable Lista de Materiais Table or Empty State */}
            {formData.initialMaterials.length === 0 ? (
              <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center space-y-3">
                <div className="inline-flex p-3 bg-white rounded-full text-slate-400 shadow-2xs">
                  <Package className="h-6 w-6" />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h4 className="text-sm font-bold text-slate-800">A Lista de Materiais está em branco</h4>
                  <p className="text-xs text-slate-500">
                    Faça o upload dos projetos executivo, estrutural, elétrico e hidráulico acima e clique em <strong>"Extrair Lista de Materiais"</strong> para preenchimento com IA, ou adicione itens manualmente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddMaterial}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-900 text-slate-900 text-xs font-medium rounded-full transition shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Cadastrar Primeiro Insumo Manual</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Table Header Labels */}
                <div className="grid grid-cols-12 gap-2 px-3 py-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <div className="col-span-4">Insumo / Especificação</div>
                  <div className="col-span-2">Origem / Projeto</div>
                  <div className="col-span-1 text-right">Qtd</div>
                  <div className="col-span-1">Un</div>
                  <div className="col-span-1 text-right">Unit. (R$)</div>
                  <div className="col-span-1 text-right">Perda %</div>
                  <div className="col-span-1 text-right">Total c/ Perda</div>
                  <div className="col-span-1 text-center">Ações</div>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {formData.initialMaterials.map((mat) => {
                    const baseQty = Number(mat.quantity) || 0;
                    const waste = 1 + ((Number(mat.wasteFactorPercent) || 0) / 100);
                    const subtotal = baseQty * waste * (Number(mat.estimatedUnitCost) || 0);

                    return (
                      <div
                        key={mat.id}
                        className="grid grid-cols-12 gap-2 items-center p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs hover:border-amber-300 transition text-xs"
                      >
                        {/* Nome */}
                        <div className="col-span-4">
                          <input
                            type="text"
                            value={mat.name}
                            onChange={(e) => handleUpdateMaterial(mat.id, 'name', e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-xs font-medium"
                            placeholder="Nome do material / especificação"
                          />
                        </div>

                        {/* Origem */}
                        <div className="col-span-2">
                          <span className="inline-block px-2 py-1 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 truncate max-w-full">
                            {mat.sourceProject || mat.category || 'Manual'}
                          </span>
                        </div>

                        {/* Qtd */}
                        <div className="col-span-1">
                          <input
                            type="number"
                            value={mat.quantity}
                            onChange={(e) => handleUpdateMaterial(mat.id, 'quantity', e.target.value)}
                            className="w-full px-2 py-1.5 text-right bg-slate-50 border border-slate-200 rounded-lg focus:bg-white font-mono text-xs"
                            min={0.1}
                            step={1}
                          />
                        </div>

                        {/* Unidade */}
                        <div className="col-span-1">
                          <select
                            value={mat.unit}
                            onChange={(e) => handleUpdateMaterial(mat.id, 'unit', e.target.value)}
                            className="w-full px-1.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-xs"
                          >
                            <option value="m³">m³</option>
                            <option value="kg">kg</option>
                            <option value="un">un</option>
                            <option value="m²">m²</option>
                            <option value="saco">saco</option>
                            <option value="barra">barra</option>
                            <option value="m">m</option>
                            <option value="ton">ton</option>
                            <option value="cx">cx</option>
                          </select>
                        </div>

                        {/* Preço Unitário */}
                        <div className="col-span-1">
                          <input
                            type="number"
                            value={mat.estimatedUnitCost}
                            onChange={(e) => handleUpdateMaterial(mat.id, 'estimatedUnitCost', e.target.value)}
                            className="w-full px-1.5 py-1.5 text-right bg-slate-50 border border-slate-200 rounded-lg focus:bg-white font-mono text-xs"
                            min={0}
                            step={0.5}
                          />
                        </div>

                        {/* Perda % */}
                        <div className="col-span-1">
                          <input
                            type="number"
                            value={mat.wasteFactorPercent || 0}
                            onChange={(e) => handleUpdateMaterial(mat.id, 'wasteFactorPercent', e.target.value)}
                            className="w-full px-1.5 py-1.5 text-right bg-slate-50 border border-slate-200 rounded-lg focus:bg-white font-mono text-xs text-amber-700 font-bold"
                            min={0}
                            max={50}
                            step={1}
                            title="Margem técnica de perda (%)"
                          />
                        </div>

                        {/* Subtotal c/ perda */}
                        <div className="col-span-1 text-right font-mono font-bold text-slate-800 text-[11px] truncate">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(subtotal)}
                        </div>

                        {/* Excluir */}
                        <div className="col-span-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveMaterial(mat.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            title="Remover material"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 7: Equipes de Campo & Fornecedores Preferenciais (100% Editável) */}
        {currentStep === 7 && (
          <div className="space-y-5">
            {/* Equipes */}
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 items-center justify-between border-b pb-2">
                <div className="flex flex-wrap gap-2 items-center text-slate-800 font-bold text-sm">
                  <Users className="h-4 w-4 text-blue-600" />
                  <span>Equipes & Mão de Obra de Campo</span>
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-bold">
                    Total: {totalCrewCount} operários
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleAddCrew}
                  className="flex items-center space-x-1 px-2.5 py-1 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition"
                >
                  <Plus className="h-3 w-3" />
                  <span>Adicionar Especialidade</span>
                </button>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {formData.crewTeam.map((c) => (
                  <div
                    key={c.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 bg-white rounded-xl border border-slate-200 shadow-2xs text-xs"
                  >
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={c.trade}
                        onChange={(e) => handleUpdateCrew(c.id, 'trade', e.target.value)}
                        className="w-full px-2.5 py-1 bg-slate-50 border rounded-lg focus:bg-white"
                        placeholder="Função (ex: Pedreiro)"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center space-x-1">
                      <input
                        type="number"
                        value={c.count}
                        onChange={(e) => handleUpdateCrew(c.id, 'count', e.target.value)}
                        className="w-16 px-2 py-1 text-center bg-slate-50 border rounded-lg focus:bg-white font-bold"
                        min={1}
                      />
                      <span className="text-slate-500 text-[11px]">prof.</span>
                    </div>
                    <div className="sm:col-span-3 flex items-center space-x-1">
                      <span className="text-slate-400 text-[10px]">R$</span>
                      <input
                        type="number"
                        value={c.hourlyRate}
                        onChange={(e) => handleUpdateCrew(c.id, 'hourlyRate', e.target.value)}
                        className="w-16 px-2 py-1 text-right bg-slate-50 border rounded-lg focus:bg-white font-mono"
                        min={1}
                      />
                      <span className="text-slate-500 text-[11px]">/hora</span>
                    </div>
                    <div className="sm:col-span-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveCrew(c.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Fornecedores Preferenciais */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap gap-2 items-center justify-between border-b pb-2">
                <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                  <Truck className="h-4 w-4 text-amber-600" />
                  <span>Fornecedores Preferenciais & Canais de Negociação</span>
                </div>

                <button
                  type="button"
                  onClick={handleAddSupplier}
                  className="flex items-center space-x-1 px-2.5 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition"
                >
                  <Plus className="h-3 w-3" />
                  <span>Adicionar Fornecedor</span>
                </button>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {formData.preferredSuppliers.length === 0 ? (
                  <div className="p-4 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-1">
                    <p className="text-xs text-slate-500">
                      Nenhum fornecedor adicionado nesta etapa.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Você pode adicionar parceiros manualmente aqui ou usar a <strong>Busca Automática por Região</strong> após criar a obra.
                    </p>
                  </div>
                ) : (
                  formData.preferredSuppliers.map((s) => (
                  <div
                    key={s.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 bg-white rounded-xl border border-slate-200 shadow-2xs text-xs"
                  >
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={s.name}
                        onChange={(e) => handleUpdateSupplier(s.id, 'name', e.target.value)}
                        className="w-full px-2.5 py-1 bg-slate-50 border rounded-lg focus:bg-white"
                        placeholder="Nome da empresa / loja"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={s.category}
                        onChange={(e) => handleUpdateSupplier(s.id, 'category', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-50 border rounded-lg focus:bg-white"
                        placeholder="Categoria (ex: Aço)"
                      />
                    </div>
                    <div className="sm:col-span-1 flex items-center space-x-1">
                      <input
                        type="number"
                        value={s.leadTimeDays}
                        onChange={(e) => handleUpdateSupplier(s.id, 'leadTimeDays', e.target.value)}
                        className="w-12 px-1.5 py-1 text-center bg-slate-50 border rounded-lg focus:bg-white font-mono"
                        min={1}
                      />
                      <span className="text-slate-500 text-[10px]">dias</span>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="tel"
                        value={s.phone ?? (s.contactChannel === 'WhatsApp' ? s.contact : '')}
                        onChange={(e) => {
                          handleUpdateSupplier(s.id, 'phone', e.target.value);
                          handleUpdateSupplier(s.id, 'contact', e.target.value);
                          handleUpdateSupplier(s.id, 'contactChannel', 'WhatsApp');
                        }}
                        className="w-full px-2 py-1 bg-slate-50 border rounded-lg focus:bg-white"
                        placeholder="Telefone"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="email"
                        value={s.email ?? (s.contactChannel === 'Email' ? s.contact : '')}
                        onChange={(e) => handleUpdateSupplier(s.id, 'email', e.target.value)}
                        className="w-full px-2 py-1 bg-slate-50 border rounded-lg focus:bg-white"
                        placeholder="E-mail"
                      />
                    </div>
                    <div className="sm:col-span-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveSupplier(s.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
              </div>
            </div>
          </div>
        )}

        {/* Step 8: Revisão & Salvar */}
        {currentStep === 8 && (
          <div className="space-y-4">
            <div className="flex items-center space-x-3 text-emerald-600 mb-2">
              <CheckCircle2 className="h-6 w-6" />
              <div>
                <h3 className="text-lg font-bold text-slate-800">Etapa 8: Revisão Geral & Inicialização</h3>
                <p className="text-xs text-slate-500">Confira todos os parâmetros cadastrados antes de salvar a nova obra.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs">
                <span className="font-bold text-slate-900 block border-b pb-1">Identificação & Localização</span>
                <div><strong>Obra:</strong> {formData.name}</div>
                <div><strong>Proprietário:</strong> {formData.ownerName} ({formData.ownerContact})</div>
                <div><strong>Resp. Técnico:</strong> {formData.engineerName} - {formData.creaCau}</div>
                {formData.otherParticipants.map(person => (
                  <div key={person.id}><strong>{person.role}:</strong> {person.name}{person.contact ? ` (${person.contact})` : ''}</div>
                ))}
                <div><strong>Localização:</strong> {formData.neighborhood}, {formData.city}/{formData.state}</div>
                <div><strong>Índices:</strong> {formData.referenceIndex || 'Não informado'} ({formData.taxRegime ? (formData.taxRegime === 'desonerado' ? 'Desonerado' : 'Não Desonerado') : 'Regime não informado'})</div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs">
                <span className="font-bold text-slate-900 block border-b pb-1">Áreas, Orçamento & Prazos</span>
                <div><strong>Área Construída:</strong> {formData.totalAreaM2} m² (Lote: {formData.lotAreaM2} m² • {formData.floorsCount} pav.)</div>
                <div><strong>Tipologia:</strong> {formData.typology}</div>
                <div><strong>Orçamento Previsto:</strong> {formData.budget === '' ? 'Não informado' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(formData.budget)}</div>
                <div><strong>Cronograma:</strong> {formData.startDate} até {formData.targetEndDate}</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-500 block">Etapas Construtivas</span>
                <span className="font-bold text-slate-800 text-sm">{formData.milestones.length} fases</span>
                <span className="text-[10px] text-emerald-600 block">Total: {totalMilestoneWeight}%</span>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-500 block">Insumos Lista de Materiais</span>
                <span className="font-bold text-slate-800 text-sm">{formData.initialMaterials.length} materiais</span>
                <span className="text-[10px] text-slate-500 block">
                  {formData.initialMaterials.length === 0 ? 'Em branco (obra inicial)' : 'Estimados com perda'}
                </span>
              </div>
              <div className="p-2 bg-slate-50 rounded-lg">
                <span className="text-[10px] text-slate-500 block">Efetivo de Campo</span>
                <span className="font-bold text-slate-800 text-sm">{totalCrewCount} operários</span>
                <span className="text-[10px] text-slate-500 block">{formData.crewTeam.length} especialidades</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between border-t border-slate-200 pt-4">
        <button
          onClick={prevStep}
          disabled={currentStep === 1}
          className="flex items-center space-x-1.5 px-5 py-2.5 border border-slate-300 bg-white rounded-full text-xs font-medium text-slate-900 hover:bg-slate-100 hover:border-slate-900 disabled:opacity-40 transition shadow-xs cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{t.onboarding.prev}</span>
        </button>

        {currentStep < 8 ? (
          <button
            onClick={nextStep}
            className="flex items-center space-x-1.5 px-6 py-2.5 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-900 text-slate-900 font-medium rounded-full text-xs shadow-xs transition cursor-pointer"
          >
            <span>{t.onboarding.next}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => {
              if (!formData.name.trim()) {
                alert('Informe o nome da obra.');
                setCurrentStep(1);
                return;
              }
              if (formData.otherParticipants.some(person => !person.name.trim() || !person.role.trim())) {
                alert('Informe o nome e a função de cada envolvido ou remova o registro.');
                setCurrentStep(1);
                return;
              }
              if (!formData.city.trim() || !formData.state.trim()) {
                alert('Informe cidade e estado no cadastro da obra.');
                setCurrentStep(2);
                return;
              }
              onComplete(formData);
            }}
            className="flex items-center space-x-2 px-6 py-2.5 border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-900 text-slate-900 font-medium rounded-full text-xs shadow-xs transition cursor-pointer"
          >
            <Rocket className="h-4 w-4" />
            <span>Criar e Salvar Obra</span>
          </button>
        )}
      </div>

      {/* Embedded Master PDF Viewer Modal */}
      <PdfViewerModal
        isOpen={viewerModal.isOpen}
        onClose={() => setViewerModal((prev) => ({ ...prev, isOpen: false }))}
        title={viewerModal.title}
        pdfUrl={viewerModal.pdfUrl}
        fileName={viewerModal.fileName}
        totalPages={viewerModal.totalPages}
        totalSizeFormatted={viewerModal.totalSizeFormatted}
        sheetNames={viewerModal.sheetNames}
      />
    </div>
  );
};

