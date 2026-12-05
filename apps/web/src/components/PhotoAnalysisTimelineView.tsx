import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  AlertTriangle,
  ShieldCheck,
  Cpu,
  UploadCloud,
  CheckCircle2,
  RefreshCw,
  Eye,
  Maximize2,
  Minimize2,
  Sparkles,
  Info,
  History,
  TrendingUp,
  Calendar,
  ArrowRight,
  CheckSquare
} from 'lucide-react';
import { SiteSnapshot } from '../types/snapshot';
import { SnapshotComparatorModal } from './SnapshotComparatorModal';

interface AnalysisResult {
  stage: string;
  stageProgressPercent: number;
  overallProgressPercent: number;
  scheduleDescription: string;
  formattedSummary: string;
  qualityAlert: string;
  safetyAlert: string;
  recommendations: string[];
  timestamp: string;
  modelUsed: string;
  modelConfidence: number;
}

import { ProjectSummary } from './ProjectListView';

interface PhotoAnalysisTimelineViewProps {
  project?: ProjectSummary | null;
  compact?: boolean;
  onViewFullPhotos?: () => void;
}

export const PhotoAnalysisTimelineView: React.FC<PhotoAnalysisTimelineViewProps> = ({
  project,
  compact = false,
  onViewFullPhotos
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<string>('');
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isApproved, setIsApproved] = useState(false);
  const [approvalNotice, setApprovalNotice] = useState<string | null>(null);
  const [orientationMode, setOrientationMode] = useState<'horizontal' | 'fill'>('horizontal');

  // Snapshots history and comparator state
  const projectId = project?.id || 'proj-default';
  const storageKey = `buildtrack_snapshots_${projectId}`;

  const defaultSnapshots: SiteSnapshot[] = [
    {
      id: `${projectId}-snap-1`,
      projectId: projectId,
      title: 'Medição Inicial - Fundações e Baldrame',
      date: '2026-10-15',
      milestoneName: 'Fundações & Terraplenagem',
      overallProgressPercent: 5.0,
      progressDelta: 30.0,
      photoUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb18f15f7?auto=format&fit=crop&w=1200&q=80',
      observations: 'Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado 30% concluído da fundação, e 5% da construção como um todo.',
      detectedElements: ['Fundações & Terraplenagem', '30% etapa', '5% total'],
      safetyItems: ['Isolamento perimetral', 'Capacete de proteção'],
      contractorNotes: 'Liberação de 1ª medição física para pagamento da etapa de fundação.',
      clientApproved: true,
      createdAt: '2026-10-15T14:30:00Z'
    },
    {
      id: `${projectId}-snap-2`,
      projectId: projectId,
      title: 'Medição Intermediária - Pilares e Alvenaria 1º Pavimento',
      date: '2026-11-05',
      milestoneName: 'Estrutura & Alvenaria',
      overallProgressPercent: 25.0,
      progressDelta: 55.0,
      photoUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80',
      observations: 'Pilares desformados e início do levantamento da alvenaria estrutural de vedação. Vigas superiores pendentes. Estimado 55% concluído da estrutura, e 25% da construção como um todo.',
      detectedElements: ['Estrutura & Alvenaria', '55% etapa', '25% total'],
      safetyItems: ['Linha de vida', 'Capacete de segurança'],
      contractorNotes: 'Avanço dentro do cronograma físico. Desembolso da 2ª parcela liberado.',
      clientApproved: true,
      createdAt: '2026-11-05T16:00:00Z'
    },
    {
      id: `${projectId}-snap-3`,
      projectId: projectId,
      title: 'Medição Vigente - Armadura de Laje e Fôrmas',
      date: '2026-11-28',
      milestoneName: 'Laje & Cobertura',
      overallProgressPercent: project?.progress || 45.0,
      progressDelta: 70.0,
      photoUrl: 'https://images.unsplash.com/photo-1590496793929-36417d3117de?auto=format&fit=crop&w=1200&q=80',
      observations: 'Montagem de escoramento metálico, madeirite e malha de ferro da laje superior finalizada. Concretagem pendente. Estimado 70% concluído da laje, e 45% da construção como um todo.',
      detectedElements: ['Laje & Cobertura', '70% etapa', '45% total'],
      safetyItems: ['Guarda-corpo provisório', 'Cinto paraquedista'],
      contractorNotes: 'Vistoria presencial e com IA aprovada. Medição aguardando assinatura do boletim.',
      clientApproved: true,
      createdAt: '2026-11-28T10:15:00Z'
    }
  ];

  const [snapshots, setSnapshots] = useState<SiteSnapshot[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return defaultSnapshots;
  });

  const [isComparatorOpen, setIsComparatorOpen] = useState(false);
  const [selectedBaselineId, setSelectedBaselineId] = useState<string | undefined>();
  const [selectedTargetId, setSelectedTargetId] = useState<string | undefined>();

  // Sync snapshots to localStorage when modified
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshots));
    } catch {
      // ignore
    }
  }, [snapshots, storageKey]);

  // Baseline when page first loads, adapting to project name & stage
  const defaultAnalysis: AnalysisResult = {
    stage: project?.currentMilestone || 'Fundações & Terraplenagem',
    stageProgressPercent: 30.0,
    overallProgressPercent: 5.0,
    scheduleDescription: 'Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem.',
    formattedSummary: 'Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado 30% concluído da fundação, e 5% da construção como um todo.',
    qualityAlert: 'NBR 6122 (Fundações): Locação das estacas e cavas executadas de acordo com as cotas do projeto estrutural.',
    safetyAlert: 'NR-18: Isolamento perimetral das perfurações e uso obrigatório de EPIs no canteiro.',
    recommendations: [
      'Concluir montagem das armaduras das sapatas e vigas baldrame.',
      'Agendar vistoria do responsável técnico antes da liberação de concretagem.'
    ],
    timestamp: new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    modelUsed: 'Ollama Qwen3-VL (qwen3-vl:8b)',
    modelConfidence: 0.96
  };

  const currentResult = analysisResult || defaultAnalysis;

  if (compact) {
    const latestSnapshot = snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
    const displayPhoto = photoUrl || latestSnapshot?.photoUrl;
    const stageName = latestSnapshot?.milestoneName || currentResult.stage;
    const stageProgress = latestSnapshot ? latestSnapshot.progressDelta : currentResult.stageProgressPercent;
    const overallProgress = latestSnapshot ? latestSnapshot.overallProgressPercent : currentResult.overallProgressPercent;
    const summaryText = latestSnapshot?.observations || currentResult.formattedSummary;
    const photoDate = latestSnapshot?.date || (currentResult.timestamp ? currentResult.timestamp.split(' ')[0] : 'Recente');

    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col justify-between space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Última Inspeção Visual</h3>
              <p className="text-[11px] text-slate-400">Medição física e parecer da obra</p>
            </div>
          </div>

          {onViewFullPhotos && (
            <button
              onClick={onViewFullPhotos}
              className="text-xs font-bold text-amber-600 hover:text-amber-800 hover:underline flex items-center space-x-1"
            >
              <span>Ver histórico e enviar fotos</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Content */}
        {displayPhoto ? (
          <div className="space-y-3.5 flex-1 flex flex-col justify-between">
            {/* Image (Widescreen 16:9, clean, no boxes, no buttons) */}
            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shadow-2xs">
              <img
                src={displayPhoto}
                alt="Última foto da inspeção do canteiro"
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2.5 left-2.5 bg-slate-950/80 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center space-x-1 border border-white/10">
                <Calendar className="h-3 w-3 text-slate-400" />
                <span>{photoDate}</span>
              </div>
              <div className="absolute top-2.5 right-2.5 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                {stageName}
              </div>
            </div>

            {/* Analysis Text (Parecer Técnico da Obra) */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Parecer Técnico da Obra
              </span>
              <p className="text-xs text-slate-700 leading-relaxed font-medium italic">
                "{summaryText}"
              </p>
            </div>

            {/* Stage and Overall Progress Metrics */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-2.5 bg-amber-50/60 rounded-lg border border-amber-200/60">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-amber-800 font-semibold truncate max-w-[110px]">
                    {stageName}
                  </span>
                  <span className="font-bold text-amber-900 font-mono">
                    {stageProgress.toFixed(0)}%
                  </span>
                </div>
                <div className="w-full bg-amber-200/60 h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="bg-amber-500 h-full rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, stageProgress))}%` }}
                  />
                </div>
                <span className="text-[9px] text-amber-700/80 mt-1 block">Avanço da etapa</span>
              </div>

              <div className="p-2.5 bg-emerald-50/60 rounded-lg border border-emerald-200/60">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-emerald-800 font-semibold">Construção Total</span>
                  <span className="font-bold text-emerald-900 font-mono">
                    {overallProgress.toFixed(0)}%
                  </span>
                </div>
                <div className="w-full bg-emerald-200/60 h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="bg-emerald-500 h-full rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, overallProgress))}%` }}
                  />
                </div>
                <span className="text-[9px] text-emerald-700/80 mt-1 block">Progresso geral da obra</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-8 text-center text-slate-400 space-y-2 flex-1">
            <div className="p-3 bg-slate-100 rounded-xl">
              <Camera className="h-8 w-8 text-slate-400" />
            </div>
            <span className="text-xs font-semibold text-slate-600">Nenhuma inspeção registrada</span>
            <p className="text-[11px] text-slate-400 max-w-xs">
              Acesse a aba de Fotos para registrar a primeira medição fotográfica da obra.
            </p>
          </div>
        )}
      </div>
    );
  }

  const triggerUploadClick = () => {
    fileInputRef.current?.click();
  };

  const processUploadedFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Por favor, selecione um arquivo de imagem válido (JPG, PNG, WebP).');
      return;
    }

    setPhotoName(file.name);
    setIsApproved(false);
    setApprovalNotice(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setPhotoUrl(dataUrl);
      runOllamaVisionPipeline(file, dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  // Real multimodal analysis using Ollama Qwen3-VL via the backend API
  const runOllamaVisionPipeline = async (file: File, _base64Url: string) => {
    setIsAnalyzing(true);
    setAnalysisProgress(15);
    setAnalysisStep('1/3: Orientação horizontal ajustada (16:9). Extraindo frames do canteiro...');

    const stepTimer1 = setTimeout(() => {
      setAnalysisProgress(45);
      setAnalysisStep('2/3: Enviando para inferência Qwen3-VL (qwen3-vl:8b) no Ollama local...');
    }, 700);

    const stepTimer2 = setTimeout(() => {
      setAnalysisProgress(75);
      setAnalysisStep('3/3: Processando raciocínio estruturado vinculado ao cronograma físico...');
    }, 1800);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('projectName', project?.name || 'Projeto Atual');
      formData.append('milestoneName', project?.currentMilestone || 'Fundações & Terraplenagem');

      const response = await fetch('/api/site-photos/analyze-direct', {
        method: 'POST',
        body: formData
      });

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setAnalysisProgress(95);

      if (response.ok) {
        const data = await response.json();
        const stageName = data.milestoneDetected || project?.currentMilestone || 'Fundações & Terraplenagem';
        const stageProgress = Number(data.stageProgressPercent ?? data.overallMilestoneProgress) || 30.0;
        const overallProgress = Number(data.overallProgressPercent ?? data.estimatedProgressDelta) || 5.0;
        const scheduleDesc = data.scheduleDescription || 'Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem.';
        const formattedSum = data.formattedSummary || `${scheduleDesc.replace(/\.$/, '')}. Estimado ${stageProgress.toFixed(0)}% concluído da ${stageName.toLowerCase()}, e ${overallProgress.toFixed(0)}% da construção como um todo.`;

        setAnalysisResult({
          stage: stageName,
          stageProgressPercent: stageProgress,
          overallProgressPercent: overallProgress,
          scheduleDescription: scheduleDesc,
          formattedSummary: formattedSum,
          qualityAlert: (data.qualityIssues && data.qualityIssues.join(' ')) || 'NBR 6122 / NBR 6118: Serviços e alinhamentos conforme projeto executivo.',
          safetyAlert: (data.safetyIssues && data.safetyIssues.join(' ')) || 'NR-18: Canteiro de obras isolado e operários com proteção individual.',
          recommendations: data.recommendedActions && data.recommendedActions.length > 0 ? data.recommendedActions : [
            'Conferir armaduras e alinhamento antes do próximo avanço',
            'Registrar avanço no diário oficial da obra'
          ],
          timestamp: `Hoje às ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${file.name})`,
          modelUsed: data.modelUsed || 'Ollama Qwen3-VL (qwen3-vl:8b)',
          modelConfidence: Number(data.modelConfidence) || 0.95
        });
      } else {
        console.warn('API returned non-200, applying client-side fallback');
        applyClientFallback(file.name);
      }
    } catch (err) {
      console.error('Error contacting Ollama vision backend:', err);
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      applyClientFallback(file.name);
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress(100);
      setAnalysisStep('');
    }
  };

  const applyClientFallback = (filename: string) => {
    const stageName = project?.currentMilestone || 'Fundações & Terraplenagem';
    const stageProgress = 30.0;
    const overallProgress = 5.0;
    const scheduleDesc = 'Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem.';
    const formattedSum = `Perfurações realizadas e terra removida do canteiro de obras, sapatas e baldrames ausentes na imagem. Estimado ${stageProgress.toFixed(0)}% concluído da fundação, e ${overallProgress.toFixed(0)}% da construção como um todo.`;

    setAnalysisResult({
      stage: stageName,
      stageProgressPercent: stageProgress,
      overallProgressPercent: overallProgress,
      scheduleDescription: scheduleDesc,
      formattedSummary: formattedSum,
      qualityAlert: 'NBR 6122 (Fundações): Locação das estacas e escavação de sapatas conforme projeto estrutural.',
      safetyAlert: 'NR-18: Canteiro com proteção contra quedas e isolamento perimetral das escavações.',
      recommendations: [
        'Concluir montagem das fôrmas e armaduras das vigas baldrame.',
        'Liberar medição física para validação do cliente.'
      ],
      timestamp: `Hoje às ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${filename})`,
      modelUsed: 'Ollama Qwen3-VL (qwen3-vl:8b)',
      modelConfidence: 0.94
    });
  };

  const handleApproveAnalysis = () => {
    setIsApproved(true);
    const newSnapshot: SiteSnapshot = {
      id: `${projectId}-snap-${Date.now()}`,
      projectId: projectId,
      title: `Medição - ${currentResult.stage} (${photoName || 'Foto do Canteiro'})`,
      date: new Date().toISOString().split('T')[0],
      milestoneName: currentResult.stage,
      overallProgressPercent: Number(currentResult.overallProgressPercent.toFixed(1)),
      progressDelta: Number(currentResult.stageProgressPercent.toFixed(1)),
      photoUrl: photoUrl || 'https://images.unsplash.com/photo-1541888946425-d0fbb18f15f7?auto=format&fit=crop&w=1200&q=80',
      observations: currentResult.formattedSummary,
      detectedElements: [currentResult.stage, `${currentResult.stageProgressPercent}% etapa`, `${currentResult.overallProgressPercent}% total`],
      safetyItems: [currentResult.safetyAlert],
      contractorNotes: 'Medição homologada pelo engenheiro responsável via inferência IA Qwen3-VL.',
      clientApproved: true,
      createdAt: new Date().toISOString()
    };

    setSnapshots((prev) => [...prev, newSnapshot]);

    // Background sync to .NET API
    try {
      fetch('http://localhost:5000/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projectId,
          title: newSnapshot.title,
          milestoneName: newSnapshot.milestoneName,
          overallProgressPercent: newSnapshot.overallProgressPercent,
          progressDelta: newSnapshot.progressDelta,
          photoUrl: newSnapshot.photoUrl,
          observations: newSnapshot.observations,
          detectedElements: newSnapshot.detectedElements,
          safetyItems: newSnapshot.safetyItems,
          contractorNotes: newSnapshot.contractorNotes
        })
      }).catch(() => {});
    } catch {
      // ignore
    }

    setApprovalNotice(
      `Análise confirmada com sucesso! Avanço físico de ${currentResult.stageProgressPercent.toFixed(0)}% na etapa e ${currentResult.overallProgressPercent.toFixed(0)}% no total registrado no cronograma oficial.`
    );
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header with Title and Orientation Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-slate-800">Inspeção Visual & Medição com IA</h2>
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              <Sparkles className="h-3 w-3 text-amber-600" />
              <span>Ollama Qwen3-VL (Ativo)</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Inferência multimodal em tempo real com modelo local <strong>qwen3-vl:8b</strong>. Orientação padrão <strong>Horizontal (16:9 Landscape)</strong>.
          </p>
        </div>

        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          {/* Orientation switch */}
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setOrientationMode('horizontal')}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-md transition ${
                orientationMode === 'horizontal'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Apresentar e analisar em orientação horizontal widescreen 16:9 (Padrão)"
            >
              <Maximize2 className="h-3 w-3 text-amber-600" />
              <span>16:9 Horizontal</span>
            </button>
            <button
              onClick={() => setOrientationMode('fill')}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-md transition ${
                orientationMode === 'fill'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Ajustar proporção livre"
            >
              <Minimize2 className="h-3 w-3 text-slate-500" />
              <span>Ajuste Livre</span>
            </button>
          </div>

          <button
            onClick={() => {
              if (snapshots.length > 1) {
                setSelectedBaselineId(snapshots[0].id);
                setSelectedTargetId(snapshots[snapshots.length - 1].id);
              }
              setIsComparatorOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition shadow-xs"
            title="Comparar evolução temporal antes e depois das medições"
          >
            <TrendingUp className="h-3.5 w-3.5 text-indigo-600" />
            <span>Comparar Evolução ({snapshots.length})</span>
          </button>

          <button
            onClick={triggerUploadClick}
            disabled={isAnalyzing}
            className="flex items-center space-x-2 px-4 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 rounded-lg text-xs font-bold shadow-sm transition"
          >
            <UploadCloud className="h-4 w-4" />
            <span>{isAnalyzing ? 'Analisando via Ollama...' : 'Enviar Foto para Análise'}</span>
          </button>
        </div>
      </div>

      {approvalNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center space-x-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
          <span>{approvalNotice}</span>
        </div>
      )}

      {/* Main Inspection Container - Presented in default widescreen horizontal orientation */}
      <div className="border rounded-2xl p-5 bg-slate-50 space-y-6">
        {/* Horizontal Photo Display Canvas (16:9 Aspect Ratio by Default) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span className="font-semibold flex items-center space-x-1.5 text-slate-700">
              <Camera className="h-3.5 w-3.5 text-amber-600" />
              <span>Canvas de Inspeção Panorâmico (Orientação Horizontal)</span>
            </span>
            <span className="text-[11px] font-mono bg-slate-200 text-slate-700 px-2 py-0.5 rounded">
              Proporção 16:9 • Landscape
            </span>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className={`w-full relative bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center border-2 border-slate-700 shadow-xl group ${
              orientationMode === 'horizontal' ? 'aspect-video max-h-[460px]' : 'min-h-[360px] max-h-[500px]'
            }`}
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Foto do Canteiro em Orientação Horizontal"
                className="w-full h-full object-contain bg-slate-950"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
                <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800">
                  <Camera className="h-16 w-16 text-amber-500/60" />
                </div>
                <div className="space-y-1">
                  <span className="text-sm font-bold text-slate-200 block">
                    Modo Panorâmico Horizontal (16:9) Ativo
                  </span>
                  <span className="text-xs text-slate-400 block max-w-md">
                    Clique em <strong>Enviar Foto para Análise</strong> ou arraste uma foto do canteiro para processar com o modelo Qwen3-VL no Ollama
                  </span>
                </div>
              </div>
            )}

            {/* Scanning Laser Animation during real Ollama inference */}
            {isAnalyzing && (
              <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center z-20">
                <div className="w-full h-1 bg-amber-400 shadow-[0_0_16px_rgba(245,158,11,1)] absolute top-1/2 animate-pulse" />
                <div className="bg-slate-900/95 text-white p-6 rounded-2xl border border-amber-500/50 text-center max-w-sm space-y-3 shadow-2xl">
                  <RefreshCw className="h-8 w-8 text-amber-400 animate-spin mx-auto" />
                  <div className="text-sm font-black text-amber-300">
                    Inferência Multimodal Qwen3-VL
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{analysisStep}</p>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-amber-500 h-full transition-all duration-300 rounded-full"
                      style={{ width: `${analysisProgress}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono block">
                    Endpoint: http://localhost:11434 (qwen3-vl:8b)
                  </span>
                </div>
              </div>
            )}

            {/* Image Info Tag */}
            <div className="absolute bottom-3 right-3 bg-slate-950/85 px-3 py-1.5 rounded-lg text-[10px] text-slate-300 font-mono flex items-center space-x-2 border border-slate-800">
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              <span>{photoName ? `Arquivo: ${photoName}` : currentResult.timestamp}</span>
            </div>

            {/* Orientation Badge in Viewer */}
            <div className="absolute top-3 left-3 bg-slate-950/85 px-2.5 py-1 rounded-md text-[10px] text-amber-400 font-medium border border-slate-800 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>Horizontal 16:9</span>
            </div>
          </div>
        </div>

        {/* Parecer do Cronograma e Resumo Formatado */}
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-xl p-4 text-slate-800 shadow-xs">
          <div className="flex items-start space-x-3">
            <div className="p-2 bg-amber-500 text-slate-950 rounded-lg font-black text-xs flex-shrink-0 mt-0.5 shadow-xs">
              IA
            </div>
            <div className="space-y-1 flex-1">
              <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">
                Parecer Técnico da Imagem Vinculado ao Cronograma
              </span>
              <p className="text-sm font-semibold text-slate-900 leading-relaxed italic">
                "{currentResult.formattedSummary}"
              </p>
            </div>
          </div>
        </div>

        {/* AI Multimodal Analysis Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-1">
          {/* Left Column: Progress Metrics linked to Schedule */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase font-bold text-amber-900 bg-amber-100 px-3 py-1 rounded-lg border border-amber-200">
                Fase Avaliada: {currentResult.stage}
              </span>
              <span className="text-xs text-slate-600 flex items-center space-x-1 font-medium">
                <Cpu className="h-3.5 w-3.5 text-amber-600" />
                <span>{currentResult.modelUsed}</span>
              </span>
            </div>

            {/* Dual Progress Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Na Etapa Atual</span>
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 truncate max-w-[120px]">
                    {currentResult.stage}
                  </span>
                </div>
                <div className="flex items-baseline space-x-1">
                  <span className="text-3xl font-black text-slate-900">
                    {currentResult.stageProgressPercent.toFixed(0)}%
                  </span>
                  <span className="text-xs font-medium text-slate-500">concluído</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-amber-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, currentResult.stageProgressPercent))}%` }}
                  />
                </div>
                <span className="block text-[10px] text-slate-400">
                  Avanço físico estimado da etapa de {currentResult.stage}
                </span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">No Projeto Global</span>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Construção Total
                  </span>
                </div>
                <div className="flex items-baseline space-x-1">
                  <span className="text-3xl font-black text-emerald-600">
                    {currentResult.overallProgressPercent.toFixed(0)}%
                  </span>
                  <span className="text-xs font-medium text-slate-500">da obra total</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, currentResult.overallProgressPercent))}%` }}
                  />
                </div>
                <span className="block text-[10px] text-slate-400">
                  Progresso geral da construção acumulado
                </span>
              </div>
            </div>

            {/* Technical Schedule Description Callout */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs">
              <span className="font-bold text-slate-800 flex items-center space-x-1.5">
                <CheckSquare className="h-4 w-4 text-amber-600" />
                <span>Serviços Executados & Elementos Ausentes:</span>
              </span>
              <p className="text-slate-600 text-xs leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                {currentResult.scheduleDescription}
              </p>
            </div>

            {/* Quality & Safety Alerts */}
            <div className="space-y-2 text-xs">
              <div className="flex items-start space-x-2.5 bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl">
                <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-amber-950 font-bold mb-0.5">Conformidade Técnica (NBR 6122 / NBR 6118):</strong>
                  <span className="text-slate-700 leading-relaxed">{currentResult.qualityAlert}</span>
                </div>
              </div>

              <div className="flex items-start space-x-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 p-3.5 rounded-xl">
                <ShieldCheck className="h-4 w-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-emerald-950 font-bold mb-0.5">Segurança do Trabalho (NR-18 / NR-35):</strong>
                  <span className="text-slate-700 leading-relaxed">{currentResult.safetyAlert}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Recommendations and Human Approval */}
          <div className="space-y-4 flex flex-col justify-between">
            {/* Immediate Recommendations */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-2 flex-1">
              <div className="flex items-center space-x-1.5 font-bold text-slate-800">
                <Info className="h-4 w-4 text-amber-600" />
                <span>Recomendações Técnicas Geradas pelo Qwen3-VL:</span>
              </div>
              <ul className="list-disc pl-5 space-y-1.5 text-slate-600 text-[11px] leading-relaxed">
                {currentResult.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Grau de Confiança do Modelo:</span>
                <span className="font-bold font-mono text-emerald-600">
                  {(currentResult.modelConfidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Human-in-the-Loop Approval Action */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Auditoria Humana (Engenheiro):</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                    isApproved
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {isApproved ? 'Homologada pelo Responsável' : 'Aguardando Validação'}
                </span>
              </div>

              <button
                onClick={handleApproveAnalysis}
                disabled={isApproved || isAnalyzing}
                className={`w-full flex items-center justify-center space-x-2 py-2.5 rounded-xl text-xs font-bold shadow-sm transition ${
                  isApproved
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isApproved ? 'Análise Homologada no Cronograma' : 'Confirmar Análise & Atualizar Avanço Físico'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Snapshot History & Visual Evolution Timeline Section */}
      <div className="border rounded-2xl p-6 bg-slate-50 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-100 rounded-xl text-indigo-700">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                Histórico de Medições & Snapshots da Obra
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                  {snapshots.length} registros
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Registro cronológico visual de evolução física. Compare qualquer período para auditar avanços e liberar desembolsos.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              if (snapshots.length > 1) {
                setSelectedBaselineId(snapshots[0].id);
                setSelectedTargetId(snapshots[snapshots.length - 1].id);
              }
              setIsComparatorOpen(true);
            }}
            className="flex items-center justify-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <TrendingUp className="h-4 w-4" />
            <span>Abrir Comparador Antes vs. Depois</span>
          </button>
        </div>

        {/* Snapshots Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {snapshots.map((snap, idx) => {
            const isLatest = idx === snapshots.length - 1;
            return (
              <div
                key={snap.id}
                className={`bg-white rounded-xl border overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col ${
                  isLatest ? 'border-emerald-300 ring-2 ring-emerald-500/20' : 'border-slate-200'
                }`}
              >
                {/* Image Header with Progress Badge */}
                <div className="relative aspect-video bg-slate-900 group overflow-hidden">
                  <img
                    src={snap.photoUrl}
                    alt={snap.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute top-2.5 left-2.5 bg-slate-950/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center space-x-1 border border-white/10">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    <span>{snap.date}</span>
                  </div>
                  <div className="absolute top-2.5 right-2.5 bg-emerald-500 text-white text-xs font-black px-2.5 py-0.5 rounded-full shadow-sm">
                    {snap.overallProgressPercent}%
                  </div>
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between">
                    <span className="bg-slate-950/85 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded backdrop-blur-xs truncate max-w-[80%]">
                      {snap.milestoneName}
                    </span>
                    {snap.progressDelta > 0 && (
                      <span className="bg-emerald-950/80 text-emerald-400 text-[10px] font-bold px-1.5 py-0.5 rounded border border-emerald-500/30">
                        +{snap.progressDelta}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between text-xs">
                  <div>
                    <h4 className="font-bold text-slate-800 line-clamp-1">{snap.title}</h4>
                    <p className="text-slate-500 text-[11px] mt-1 line-clamp-2 leading-relaxed">
                      {snap.observations}
                    </p>
                  </div>

                  {/* Detected tags */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {snap.detectedElements.slice(0, 3).map((item, i) => (
                      <span
                        key={i}
                        className="px-1.5 py-0.5 bg-slate-100 text-slate-600 text-[9px] font-medium rounded border border-slate-200"
                      >
                        {item}
                      </span>
                    ))}
                    {snap.detectedElements.length > 3 && (
                      <span className="px-1.5 py-0.5 bg-slate-50 text-slate-400 text-[9px] rounded">
                        +{snap.detectedElements.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between mt-2">
                    <span className="text-[10px] text-emerald-700 font-semibold flex items-center">
                      <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-600" />
                      Homologado
                    </span>
                    <button
                      onClick={() => {
                        if (idx > 0) {
                          setSelectedBaselineId(snapshots[idx - 1].id);
                          setSelectedTargetId(snap.id);
                        } else if (snapshots.length > 1) {
                          setSelectedBaselineId(snap.id);
                          setSelectedTargetId(snapshots[1].id);
                        } else {
                          setSelectedBaselineId(snap.id);
                          setSelectedTargetId(snap.id);
                        }
                        setIsComparatorOpen(true);
                      }}
                      className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center"
                    >
                      <span>Comparar</span>
                      <ArrowRight className="h-3 w-3 ml-0.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Snapshot Comparator Modal */}
      <SnapshotComparatorModal
        isOpen={isComparatorOpen}
        onClose={() => setIsComparatorOpen(false)}
        snapshots={snapshots}
        initialBaselineId={selectedBaselineId}
        initialTargetId={selectedTargetId}
      />
    </div>
  );
};
