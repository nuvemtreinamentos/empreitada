// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState } from 'react';
import {
  UploadCloud,
  FileText,
  Sparkles,
  Loader2,
  X,
  Layers,
  Eye,
  Download,
  FolderPlus,
  CheckCircle2,
  Building2,
  Plus,
  Trash2,
  Check,
  Terminal
} from 'lucide-react';
import { mergePdfFiles, MergedPdfResult } from '../utils/pdfMerger';
import { PdfViewerModal } from './PdfViewerModal';
import { BomItem } from './OnboardingWizard';
import { ProjectSummary } from './ProjectListView';
import { DocumentExtractionLog } from '../types/extractionLogs';
import { ExtractionLogsModal } from './ExtractionLogsModal';
import { apiFetch } from '../services/apiClient';
import { persistSourceFiles } from '../services/userStorage';

interface MaterialAiExtractionModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectSummary;
  onApplyMaterials: (materials: BomItem[], mode: 'replace' | 'append', logs?: DocumentExtractionLog[]) => void;
}

interface ProjectDocState {
  rawFiles: { id: string; name: string; file: File }[];
  mergedResult: MergedPdfResult | null;
  isMerging: boolean;
}

export const MaterialAiExtractionModal: React.FC<MaterialAiExtractionModalProps> = ({
  isOpen,
  onClose,
  project,
  onApplyMaterials
}) => {
  const [projectDocs, setProjectDocs] = useState<Record<'executive' | 'structural' | 'electrical' | 'plumbing', ProjectDocState>>({
    executive: { rawFiles: [], mergedResult: null, isMerging: false },
    structural: { rawFiles: [], mergedResult: null, isMerging: false },
    electrical: { rawFiles: [], mergedResult: null, isMerging: false },
    plumbing: { rawFiles: [], mergedResult: null, isMerging: false }
  });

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

  const [isExtractingBom, setIsExtractingBom] = useState(false);
  const [extractedItems, setExtractedItems] = useState<BomItem[]>([]);
  const [extractedLogs, setExtractedLogs] = useState<DocumentExtractionLog[]>([]);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [extractionFeedback, setExtractionFeedback] = useState<string | null>(null);
  const [applyMode, setApplyMode] = useState<'replace' | 'append'>('replace');

  if (!isOpen) return null;

  const handleFileUpload = async (
    type: 'executive' | 'structural' | 'electrical' | 'plumbing',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newRaw = Array.from(files).map((f) => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: f.name,
      file: f
    }));

    const updatedRaw = [...projectDocs[type].rawFiles, ...newRaw];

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
      console.error('Falha ao consolidar arquivos:', err);
      setProjectDocs((prev) => ({
        ...prev,
        [type]: { ...prev[type], isMerging: false }
      }));
    }
  };

  const handleRemoveCategoryFile = (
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

    mergePdfFiles(updatedRaw.map((item) => item.file))
      .then((merged) => {
        setProjectDocs((prev) => ({
          ...prev,
          [type]: { rawFiles: updatedRaw, mergedResult: merged, isMerging: false }
        }));
      })
      .catch(() => {
        setProjectDocs((prev) => ({
          ...prev,
          [type]: { ...prev[type], isMerging: false }
        }));
      });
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

  const handleExtractWithQwen3VL = async () => {
    const attachedTypes = (['executive', 'structural', 'electrical', 'plumbing'] as const).filter(
      (k) => projectDocs[k].rawFiles.length > 0
    );

    if (attachedTypes.length === 0) {
      alert('Por favor, anexe ao menos uma prancha ou projeto executivo para a IA extrair os quantitativos.');
      return;
    }

    setIsExtractingBom(true);
    setExtractionFeedback(null);

    try {
      const docsPayload = attachedTypes.map((typeKey) => {
        const doc = projectDocs[typeKey];
        const typeLabels: Record<string, string> = {
          executive: 'Projeto Executivo / Arquitetônico',
          structural: 'Projeto Estrutural / Fundações',
          electrical: 'Projeto Elétrico',
          plumbing: 'Projeto Hidrossanitário'
        };
        return {
          documentType: typeLabels[typeKey] || typeKey,
          fileName: doc.mergedResult?.fileName || `${typeKey}-consolidado.pdf`,
          base64Content: doc.mergedResult?.mergedBase64 || ''
        };
      });
      await persistSourceFiles(attachedTypes.flatMap((typeKey) => projectDocs[typeKey].rawFiles.map((item) => item.file)), {
        projectName: project.name, projectId: project.id,
      });

      const response = await apiFetch('/api/bom/extract-from-documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: project.name,
          typology: project.typology,
          totalAreaM2: Number(project.areaSqm) || 0,
          floorsCount: 2,
          documents: docsPayload
        })
      });

      if (response.ok) {
        const data = await response.json();
        const itemsList = Array.isArray(data) ? data : (data?.items || []);
        const logsList: DocumentExtractionLog[] = Array.isArray(data?.logs) ? data.logs : [];

        if (logsList.length > 0) {
          setExtractedLogs(logsList);
        }

        if (itemsList.length > 0) {
          const newItems: BomItem[] = itemsList.map((d: any, idx: number) => ({
            id: `qwen-bom-${Date.now()}-${idx}`,
            name: d.name,
            category: d.category || 'Geral',
            quantity: Number(d.quantity) || 0,
            unit: d.unit || 'un',
            estimatedUnitCost: Number(d.estimatedUnitCost) || 0,
            wasteFactorPercent: Number(d.wastePercent) || 0,
            sourceProject: d.sourceDocument || ''
          }));

          setExtractedItems(newItems);
          const totalSheets = attachedTypes.reduce((acc, k) => acc + projectDocs[k].rawFiles.length, 0);
          setExtractionFeedback(`✨ ${newItems.length} insumos, esquadrias e materiais extraídos com sucesso pelo Qwen3.5:9b das ${totalSheets} pranchas!`);
          setIsExtractingBom(false);
          return;
        } else {
          setExtractionFeedback('⚠️ O Qwen3.5:9b analisou os documentos anexados, mas nenhum quadro ou especificação de insumos foi encontrado no texto/tabelas do arquivo.');
          setIsExtractingBom(false);
          return;
        }
      } else {
        const errText = await response.text();
        console.error('API error on extraction:', errText);
      }
    } catch (e) {
      console.error('API call failed:', e);
    }

    setExtractionFeedback('⚠️ Falha na comunicação com o backend de extração. Verifique se a API está ativa.');
    setIsExtractingBom(false);
  };

  const handleUpdateExtractedItem = (id: string, field: keyof BomItem, value: any) => {
    setExtractedItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [field]: (field === 'quantity' || field === 'estimatedUnitCost' || field === 'wasteFactorPercent') ? Number(value) : value } : item
      )
    );
  };

  const handleRemoveExtractedItem = (id: string) => {
    setExtractedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddManualItem = () => {
    const newItem: BomItem = {
      id: `manual-bom-${Date.now()}`,
      name: 'Novo Insumo / Material',
      category: 'Geral',
      quantity: 1,
      unit: 'un',
      estimatedUnitCost: 50,
      wasteFactorPercent: 5,
      sourceProject: 'Manual'
    };
    setExtractedItems((prev) => [newItem, ...prev]);
  };

  const handleSaveAndApply = () => {
    if (extractedItems.length === 0) {
      alert('Nenhum insumo extraído ou cadastrado para aplicar.');
      return;
    }
    onApplyMaterials(extractedItems, applyMode, extractedLogs);
    onClose();
  };

  const totalSheetsCount = (['executive', 'structural', 'electrical', 'plumbing'] as const).reduce(
    (acc, k) => acc + projectDocs[k].rawFiles.length,
    0
  );

  const totalCost = extractedItems.reduce((acc, m) => {
    const qty = Number(m.quantity) || 0;
    const waste = 1 + ((Number(m.wasteFactorPercent) || 0) / 100);
    const cost = Number(m.estimatedUnitCost) || 0;
    return acc + (qty * waste * cost);
  }, 0);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
        <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden my-6 max-h-[92vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-amber-500 text-slate-950 rounded-xl">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                  <span>Extração Inteligente de Insumos & BOM</span>
                  <span className="text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded">
                    Qwen3.5:9b + PdfPig
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  Obra: <strong>{project.name}</strong> ({project.code}) — Anexe pranchas e documentos para recriar a lista de materiais.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
            {/* 4 Dedicated Upload Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                  <UploadCloud className="h-4 w-4 text-blue-600" />
                  <span>Projetos & Pranchas da Obra (Unificação Automática de Múltiplos PDFs)</span>
                </span>
                <span className="text-[11px] text-slate-500">
                  {totalSheetsCount} arquivos anexados
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* 1. Executivo */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.executive.rawFiles.length > 0 ? 'bg-blue-50/70 border-blue-300' : 'bg-slate-50 border-slate-200 hover:border-blue-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Proj. Executivo</h4>
                          <span className="text-[10px] text-slate-400">Portas, esquadrias, áreas</span>
                        </div>
                      </div>
                      {projectDocs.executive.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('executive')}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Limpar categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 space-y-2">
                      {projectDocs.executive.isMerging ? (
                        <div className="flex items-center justify-center p-2 text-xs text-blue-700 bg-blue-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Mesclando...</span>
                        </div>
                      ) : projectDocs.executive.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2 rounded-lg border border-blue-200 space-y-1">
                            <div className="flex items-center justify-between font-bold text-blue-900">
                              <span>{projectDocs.executive.rawFiles.length} pranchas</span>
                              {projectDocs.executive.mergedResult && (
                                <span className="text-[10px] bg-blue-100 text-blue-800 px-1 rounded font-mono">
                                  {projectDocs.executive.mergedResult.totalPages}p
                                </span>
                              )}
                            </div>
                            {projectDocs.executive.mergedResult && (
                              <div className="flex items-center gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('executive')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-semibold"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Ver PDF</span>
                                </button>
                                <a
                                  href={projectDocs.executive.mergedResult.mergedUrl}
                                  download={projectDocs.executive.mergedResult.fileName}
                                  className="p-0.5 text-blue-700 hover:bg-blue-50 border border-blue-200 rounded"
                                  title="Baixar"
                                >
                                  <Download className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                          </div>
                          <label className="flex items-center justify-center space-x-1 p-1 border border-dashed border-blue-300 rounded cursor-pointer hover:bg-blue-100/50 text-[10px] font-semibold text-blue-700">
                            <FolderPlus className="h-3 w-3 text-blue-600" />
                            <span>+ Anexar Mais</span>
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                              onChange={(e) => handleFileUpload('executive', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 hover:border-blue-400 text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="font-semibold text-blue-700 text-[11px]">Anexar PDFs</span>
                          <span className="text-[9px] text-slate-400">1 ou vários arquivos</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                            onChange={(e) => handleFileUpload('executive', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Estrutural */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.structural.rawFiles.length > 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-slate-50 border-slate-200 hover:border-amber-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg">
                          <Layers className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Fundação / Estrutura</h4>
                          <span className="text-[10px] text-slate-400">Aço CA-50, Fck, Fôrmas</span>
                        </div>
                      </div>
                      {projectDocs.structural.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('structural')}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Limpar categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 space-y-2">
                      {projectDocs.structural.isMerging ? (
                        <div className="flex items-center justify-center p-2 text-xs text-amber-800 bg-amber-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Mesclando...</span>
                        </div>
                      ) : projectDocs.structural.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2 rounded-lg border border-amber-200 space-y-1">
                            <div className="flex items-center justify-between font-bold text-amber-900">
                              <span>{projectDocs.structural.rawFiles.length} pranchas</span>
                              {projectDocs.structural.mergedResult && (
                                <span className="text-[10px] bg-amber-100 text-amber-800 px-1 rounded font-mono">
                                  {projectDocs.structural.mergedResult.totalPages}p
                                </span>
                              )}
                            </div>
                            {projectDocs.structural.mergedResult && (
                              <div className="flex items-gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('structural')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded text-[10px] font-bold"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Ver PDF</span>
                                </button>
                                <a
                                  href={projectDocs.structural.mergedResult.mergedUrl}
                                  download={projectDocs.structural.mergedResult.fileName}
                                  className="p-0.5 text-amber-800 hover:bg-amber-50 border border-amber-200 rounded ml-1"
                                  title="Baixar"
                                >
                                  <Download className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                          </div>
                          <label className="flex items-center justify-center space-x-1 p-1 border border-dashed border-amber-300 rounded cursor-pointer hover:bg-amber-100/50 text-[10px] font-semibold text-amber-800">
                            <FolderPlus className="h-3 w-3 text-amber-700" />
                            <span>+ Anexar Mais</span>
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                              onChange={(e) => handleFileUpload('structural', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 hover:border-amber-400 text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="font-semibold text-amber-700 text-[11px]">Anexar PDFs</span>
                          <span className="text-[9px] text-slate-400">10+ pranchas suportadas</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                            onChange={(e) => handleFileUpload('structural', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Elétrico */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.electrical.rawFiles.length > 0 ? 'bg-purple-50/70 border-purple-300' : 'bg-slate-50 border-slate-200 hover:border-purple-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Proj. Elétrico</h4>
                          <span className="text-[10px] text-slate-400">Pontos, cabos, quadros</span>
                        </div>
                      </div>
                      {projectDocs.electrical.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('electrical')}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Limpar categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 space-y-2">
                      {projectDocs.electrical.isMerging ? (
                        <div className="flex items-center justify-center p-2 text-xs text-purple-700 bg-purple-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Mesclando...</span>
                        </div>
                      ) : projectDocs.electrical.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2 rounded-lg border border-purple-200 space-y-1">
                            <div className="flex items-center justify-between font-bold text-purple-900">
                              <span>{projectDocs.electrical.rawFiles.length} pranchas</span>
                              {projectDocs.electrical.mergedResult && (
                                <span className="text-[10px] bg-purple-100 text-purple-800 px-1 rounded font-mono">
                                  {projectDocs.electrical.mergedResult.totalPages}p
                                </span>
                              )}
                            </div>
                            {projectDocs.electrical.mergedResult && (
                              <div className="flex items-center gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('electrical')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-0.5 bg-purple-600 hover:bg-purple-700 text-white rounded text-[10px] font-semibold"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Ver PDF</span>
                                </button>
                                <a
                                  href={projectDocs.electrical.mergedResult.mergedUrl}
                                  download={projectDocs.electrical.mergedResult.fileName}
                                  className="p-0.5 text-purple-700 hover:bg-purple-50 border border-purple-200 rounded"
                                  title="Baixar"
                                >
                                  <Download className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                          </div>
                          <label className="flex items-center justify-center space-x-1 p-1 border border-dashed border-purple-300 rounded cursor-pointer hover:bg-purple-100/50 text-[10px] font-semibold text-purple-700">
                            <FolderPlus className="h-3 w-3 text-purple-600" />
                            <span>+ Anexar Mais</span>
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                              onChange={(e) => handleFileUpload('electrical', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 hover:border-purple-400 text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="font-semibold text-purple-700 text-[11px]">Anexar PDFs</span>
                          <span className="text-[9px] text-slate-400">1 ou vários arquivos</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                            onChange={(e) => handleFileUpload('electrical', e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Hidrossanitário */}
                <div className={`p-3 rounded-xl border flex flex-col justify-between transition ${projectDocs.plumbing.rawFiles.length > 0 ? 'bg-cyan-50/70 border-cyan-300' : 'bg-slate-50 border-slate-200 hover:border-cyan-400'}`}>
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="p-1.5 bg-cyan-100 text-cyan-800 rounded-lg">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Proj. Hidráulico</h4>
                          <span className="text-[10px] text-slate-400">Tubulações, registros</span>
                        </div>
                      </div>
                      {projectDocs.plumbing.rawFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCategoryFile('plumbing')}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Limpar categoria"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 space-y-2">
                      {projectDocs.plumbing.isMerging ? (
                        <div className="flex items-center justify-center p-2 text-xs text-cyan-800 bg-cyan-100/60 rounded-lg space-x-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Mesclando...</span>
                        </div>
                      ) : projectDocs.plumbing.rawFiles.length > 0 ? (
                        <>
                          <div className="text-[11px] bg-white p-2 rounded-lg border border-cyan-200 space-y-1">
                            <div className="flex items-center justify-between font-bold text-cyan-900">
                              <span>{projectDocs.plumbing.rawFiles.length} pranchas</span>
                              {projectDocs.plumbing.mergedResult && (
                                <span className="text-[10px] bg-cyan-100 text-cyan-800 px-1 rounded font-mono">
                                  {projectDocs.plumbing.mergedResult.totalPages}p
                                </span>
                              )}
                            </div>
                            {projectDocs.plumbing.mergedResult && (
                              <div className="flex items-center gap-1 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdfViewer('plumbing')}
                                  className="flex-1 flex items-center justify-center space-x-1 px-2 py-0.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded text-[10px] font-semibold"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Ver PDF</span>
                                </button>
                                <a
                                  href={projectDocs.plumbing.mergedResult.mergedUrl}
                                  download={projectDocs.plumbing.mergedResult.fileName}
                                  className="p-0.5 text-cyan-800 hover:bg-cyan-50 border border-cyan-200 rounded"
                                  title="Baixar"
                                >
                                  <Download className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                          </div>
                          <label className="flex items-center justify-center space-x-1 p-1 border border-dashed border-cyan-300 rounded cursor-pointer hover:bg-cyan-100/50 text-[10px] font-semibold text-cyan-800">
                            <FolderPlus className="h-3 w-3 text-cyan-700" />
                            <span>+ Anexar Mais</span>
                            <input
                              type="file"
                              multiple
                              accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                              onChange={(e) => handleFileUpload('plumbing', e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 hover:border-cyan-400 text-center">
                          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
                          <span className="font-semibold text-cyan-700 text-[11px]">Anexar PDFs</span>
                          <span className="text-[9px] text-slate-400">1 ou vários arquivos</span>
                          <input
                            type="file"
                            multiple
                            accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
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

            {/* AI Extraction Trigger */}
            <div className="bg-linear-to-r from-slate-900 via-slate-800 to-indigo-950 text-white p-4 rounded-xl shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 border border-slate-700">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <Sparkles className="h-5 w-5 text-amber-400 animate-pulse" />
                  <span className="font-bold text-sm text-white">Extração Automática com Qwen3.5:9b</span>
                </div>
                <p className="text-xs text-slate-300">
                  O pipeline executa extração espacial de tabelas via PdfPig e analisa especificações técnicas via Qwen3.5:9b (portas, esquadrias, vegetação, aço e instalações).
                </p>
              </div>

              <button
                type="button"
                onClick={handleExtractWithQwen3VL}
                disabled={isExtractingBom}
                className="w-full md:w-auto flex items-center justify-center space-x-2 px-5 py-2.5 bg-linear-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black rounded-xl text-xs shadow-md transition disabled:opacity-50"
              >
                {isExtractingBom ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-slate-950" />
                    <span>Processando Pranchas...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-slate-950" />
                    <span>Iniciar Extração com IA</span>
                  </>
                )}
              </button>
            </div>

            {/* Feedback notification */}
            {extractionFeedback && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">{extractionFeedback}</span>
                </div>
                {extractedLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowLogsModal(true)}
                    className="flex items-center space-x-1.5 px-3 py-1 bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold rounded-lg border border-slate-700 text-[11px] self-start sm:self-auto transition shadow-xs"
                  >
                    <Terminal className="h-3.5 w-3.5 text-amber-400" />
                    <span>Ver Logs de Extração ({extractedLogs.length})</span>
                  </button>
                )}
              </div>
            )}

            {/* Extracted Items Section */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    Prévia dos Insumos ({extractedItems.length} itens)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Você pode editar qualquer valor, quantidade, margem de perda ou adicionar novos insumos antes de salvar.
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleAddManualItem}
                    className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ Insumo Manual</span>
                  </button>
                </div>
              </div>

              {extractedItems.length > 0 ? (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 font-semibold border-b">
                        <th className="p-2.5">Insumo / Especificação</th>
                        <th className="p-2.5">Origem</th>
                        <th className="p-2.5 w-20">Qtd</th>
                        <th className="p-2.5 w-20">Un</th>
                        <th className="p-2.5 w-24">Unit. (R$)</th>
                        <th className="p-2.5 w-20">Perda %</th>
                        <th className="p-2.5 w-28">Total c/ Perda</th>
                        <th className="p-2.5 text-center w-12">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {extractedItems.map((item) => {
                        const qty = Number(item.quantity) || 0;
                        const waste = 1 + ((Number(item.wasteFactorPercent) || 0) / 100);
                        const cost = Number(item.estimatedUnitCost) || 0;
                        const totalItem = qty * waste * cost;

                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="p-2">
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) => handleUpdateExtractedItem(item.id, 'name', e.target.value)}
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded focus:border-amber-500 font-medium text-slate-900"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="text"
                                value={item.sourceProject || ''}
                                onChange={(e) => handleUpdateExtractedItem(item.id, 'sourceProject', e.target.value)}
                                className="w-24 px-1.5 py-1 text-[11px] border border-slate-200 rounded text-slate-600"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => handleUpdateExtractedItem(item.id, 'quantity', e.target.value)}
                                className="w-16 px-1.5 py-1 text-xs border border-slate-200 rounded text-center font-bold"
                                min={0}
                                step="any"
                              />
                            </td>
                            <td className="p-2">
                              <select
                                value={item.unit}
                                onChange={(e) => handleUpdateExtractedItem(item.id, 'unit', e.target.value)}
                                className="px-1.5 py-1 text-xs border border-slate-200 rounded bg-white"
                              >
                                <option value="un">un</option>
                                <option value="m²">m²</option>
                                <option value="m³">m³</option>
                                <option value="kg">kg</option>
                                <option value="saco">saco</option>
                                <option value="barra">barra</option>
                                <option value="m">m</option>
                                <option value="cx">cx</option>
                              </select>
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                value={item.estimatedUnitCost}
                                onChange={(e) => handleUpdateExtractedItem(item.id, 'estimatedUnitCost', e.target.value)}
                                className="w-20 px-1.5 py-1 text-xs border border-slate-200 rounded text-right font-mono"
                                min={0}
                                step="any"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                value={item.wasteFactorPercent}
                                onChange={(e) => handleUpdateExtractedItem(item.id, 'wasteFactorPercent', e.target.value)}
                                className="w-14 px-1.5 py-1 text-xs border border-slate-200 rounded text-center font-mono text-amber-700"
                                min={0}
                                max={50}
                              />
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-900 text-right">
                              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalItem)}
                            </td>
                            <td className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveExtractedItem(item.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                                title="Remover item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-8 text-center space-y-2">
                  <Building2 className="h-6 w-6 text-slate-400 mx-auto" />
                  <p className="font-medium text-slate-700">Nenhum insumo extraído ainda nesta sessão</p>
                  <p className="text-[11px] text-slate-400">
                    Faça o upload das pranchas nos cards acima e clique em "Iniciar Extração com IA", ou adicione insumos manualmente.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Footer with Apply Options */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <span className="text-xs font-semibold text-slate-600">Modo de Aplicação:</span>
              <label className="flex items-center space-x-1.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="applyMode"
                  value="replace"
                  checked={applyMode === 'replace'}
                  onChange={() => setApplyMode('replace')}
                  className="text-amber-500 focus:ring-amber-500"
                />
                <span><strong>Substituir</strong> toda a lista atual da obra</span>
              </label>

              <label className="flex items-center space-x-1.5 text-xs text-slate-800 cursor-pointer">
                <input
                  type="radio"
                  name="applyMode"
                  value="append"
                  checked={applyMode === 'append'}
                  onChange={() => setApplyMode('append')}
                  className="text-amber-500 focus:ring-amber-500"
                />
                <span><strong>Mesclar</strong> (adicionar à lista existente)</span>
              </label>
            </div>

            <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
              <div className="text-right mr-2 hidden sm:block">
                <span className="text-[10px] text-slate-400 block">Total com Perdas</span>
                <span className="text-xs font-bold font-mono text-slate-900">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalCost)}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-100 transition text-xs"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleSaveAndApply}
                disabled={extractedItems.length === 0}
                className="flex items-center space-x-1.5 px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black rounded-xl text-xs shadow transition"
              >
                <Check className="h-4 w-4" />
                <span>Salvar & Atualizar Obra ({extractedItems.length})</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewerModal.isOpen && (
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
      )}

      {showLogsModal && (
        <ExtractionLogsModal
          isOpen={showLogsModal}
          onClose={() => setShowLogsModal(false)}
          logs={extractedLogs}
          projectName={project.name}
        />
      )}
    </>
  );
};
