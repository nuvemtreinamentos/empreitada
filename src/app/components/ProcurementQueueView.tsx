// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState } from 'react';
import {
  MessageSquare,
  Package,
  Filter,
  Sparkles,
  Trash2,
  Edit2,
  Plus,
  X,
  Save,
  CheckCircle2,
  ArrowRight,
  Clock
} from 'lucide-react';
import { MaterialItem, SupplierItem } from './OnboardingWizard';
import { ProjectSummary } from './ProjectListView';
import { MaterialAiExtractionModal } from './MaterialAiExtractionModal';
import { MaterialReportView } from './MaterialReportView';
import { MaterialGroups, materialProjectType } from './MaterialGroups';
import { PurchaseStatusSelect } from './PurchaseStatusSelect';
import { isInStock, keepStock } from '../services/stock';
import { PROJECT_TYPE_KEYS, PROJECT_TYPES, ProjectType } from '../services/projectTypes';
import type { MaterialReport } from '../services/materialExtraction';

const byName = (a: MaterialItem, b: MaterialItem) =>
  a.name.localeCompare(b.name, 'pt-BR', { numeric: true });

interface ProcurementQueueViewProps {
  project?: ProjectSummary | null;
  onUpdateMaterials?: (materials: MaterialItem[], report?: MaterialReport) => void;
  compact?: boolean;
  onViewFullProcurement?: () => void;
}

export const ProcurementQueueView: React.FC<ProcurementQueueViewProps> = ({
  project,
  onUpdateMaterials,
  compact = false,
  onViewFullProcurement
}) => {
  const materials: MaterialItem[] = project?.materials || [];
  const suppliers: SupplierItem[] = project?.preferredSuppliers || [];

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [draftSuccess, setDraftSuccess] = useState<string | null>(null);
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [showReport, setShowReport] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<MaterialItem | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);

  const categories = Array.from(new Set(materials.map((m) => m.category || 'Geral')));

  const filteredMaterials = selectedCategory === 'all'
    ? materials
    : materials.filter((m) => (m.category || 'Geral') === selectedCategory);

  // Derive supplier matching and order dates based on project start date and material category
  const getSupplierForCategory = (category?: string) => {
    const cat = (category || '').toLowerCase();
    if (!cat) return undefined;
    const matched = suppliers.find((s) =>
      s.category && (s.category.toLowerCase().includes(cat) || cat.includes(s.category.toLowerCase()))
    );
    if (matched) return matched;
    return undefined;
  };

  const calculateLeadTimeInfo = (material: MaterialItem, index: number) => {
    const supplier = getSupplierForCategory(material.category);
    const qty = Number(material.quantity) || 0;
    const wasteMultiplier = 1 + ((Number(material.wasteFactorPercent) || 0) / 100);
    const unitPrice = Number(material.estimatedUnitCost) || 0;
    const totalWithWaste = qty * wasteMultiplier * unitPrice;

    return {
      supplier,
      totalWithWaste,
      effectiveQty: Math.round(qty * wasteMultiplier * 10) / 10
    };
  };

  // Determine current and next stages for predictive procurement
  const milestones = project?.milestones || [];
  let activeIndex = 0;
  if (milestones.length > 0) {
    const foundIndex = milestones.findIndex(
      (m) => m.status === 'in_progress' || (m.progressPercent !== undefined && m.progressPercent > 0 && m.progressPercent < 100)
    );
    if (foundIndex >= 0) {
      activeIndex = foundIndex;
    } else {
      const pendingIndex = milestones.findIndex((m) => m.status !== 'completed' && (m.progressPercent || 0) < 100);
      activeIndex = pendingIndex >= 0 ? pendingIndex : 0;
    }
  }

  const currentMilestoneName = project?.currentMilestone || (milestones[activeIndex]?.name ?? 'Não informada');
  const currentStage = milestones[activeIndex] || {
    id: 'current',
    name: currentMilestoneName,
    progressPercent: Math.round(project?.progress || 0),
    status: 'pending'
  };

  const nextStage = activeIndex < milestones.length - 1 ? milestones[activeIndex + 1] : null;
  const stageProgress = currentStage.progressPercent ?? Math.round(project?.progress || 0);

  // If current stage is in the final stretch (>= 75% or completed), focus on next stage!
  const isFinalStretch = stageProgress >= 75 || currentStage.status === 'completed';
  const targetStage = isFinalStretch && nextStage ? nextStage : currentStage;
  const isUpcomingReminder = isFinalStretch && nextStage !== null;

  const prioritizedMaterials = materials;

  // COMPACT MODE FOR PROJECT OVERVIEW
  if (compact) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col justify-between space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Package className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Previsão de Materiais</h3>
              <p className="text-[11px] text-slate-400">Insumos para as etapas da obra</p>
            </div>
          </div>

          {onViewFullProcurement && (
            <button
              onClick={onViewFullProcurement}
              className="text-xs font-bold text-amber-600 hover:text-amber-800 hover:underline flex items-center space-x-1"
            >
              <span>Ver todos os materiais e gerenciar compras</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Stage Context Banner: Demanda Imediata vs Antecipação de Compras */}
        <div
          className={`p-3 rounded-xl border flex items-start space-x-3 ${
            isUpcomingReminder
              ? 'bg-indigo-50/80 border-indigo-200/80 text-indigo-900'
              : 'bg-amber-50/80 border-amber-200/80 text-amber-900'
          }`}
        >
          <div
            className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
              isUpcomingReminder ? 'bg-indigo-500 text-white' : 'bg-amber-500 text-slate-950'
            }`}
          >
            {isUpcomingReminder ? <Clock className="h-4 w-4" /> : <Package className="h-4 w-4" />}
          </div>

          <div className="space-y-0.5 flex-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs">
                {isUpcomingReminder
                  ? `Próxima etapa: ${targetStage.name}`
                  : `Etapa atual: ${targetStage.name}`}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isUpcomingReminder
                    ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {isUpcomingReminder ? 'Próxima Etapa' : `Etapa Atual (${stageProgress}%)`}
              </span>
            </div>

            <p className="text-[11px] opacity-90 leading-relaxed">
              {isUpcomingReminder
                ? `Etapa atual: ${currentStage.name} (${stageProgress}% concluído).`
                : 'Os materiais abaixo foram cadastrados para a obra; a prioridade de compra não foi determinada.'}
            </p>
          </div>
        </div>

        {/* Prioritized Materials Table / List - Clean, no buttons */}
        <div className="space-y-2 flex-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Insumos Necessários ({prioritizedMaterials.length}):
          </span>

          {prioritizedMaterials.length > 0 ? (
            <MaterialGroups items={prioritizedMaterials}>
              {(group) => (
              <table className="w-full table-fixed text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[11px]">
                    <th className="p-2.5 font-semibold">Insumo / Especificação</th>
                    <th className="p-2.5 font-semibold w-1/4">Categoria</th>
                    <th className="p-2.5 font-semibold text-right w-1/4">Qtd Estimada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {group.map((mat, idx) => (
                    <tr key={mat.id || idx} className="hover:bg-slate-50/80 transition align-top">
                      <td className="p-2.5 font-semibold text-slate-800 wrap-break-word">
                        <div>{mat.name}</div>
                        {mat.sourceProject && (
                          <span className="text-[10px] text-slate-400 font-normal">
                            Ref: {mat.sourceProject}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-slate-600">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium">
                          {mat.category || 'Geral'}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                        {mat.quantity} {mat.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              )}
            </MaterialGroups>
          ) : (
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 text-center text-xs text-slate-500">
              Nenhum insumo extraído ainda para esta obra.
            </div>
          )}
        </div>

        {/* Footer info: Total materials in project */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Exibindo <strong>{prioritizedMaterials.length} insumos cadastrados</strong>
          </span>
          <span className="text-[11px] text-slate-400 font-medium">
            Total da obra: {materials.length} itens cadastrados
          </span>
        </div>
      </div>
    );
  }

  const handleGenerateQuoteDraft = (itemName: string, supplierName: string) => {
    setDraftSuccess(`Mensagem de cotação para "${itemName}" gerada para ${supplierName} e enviada para a fila de aprovação!`);
    setTimeout(() => setDraftSuccess(null), 4000);
  };

  // Clear all materials
  const handleClearAllMaterials = () => {
    const stockCount = materials.filter(isInStock).length;
    const question = stockCount
      ? `Apagar os ${materials.length - stockCount} materiais pendentes de compra? Os ${stockCount} itens do estoque serão mantidos.`
      : `Tem certeza que deseja apagar todos os ${materials.length} materiais desta obra? Você poderá extrair novamente a partir dos PDFs executivos.`;
    if (window.confirm(question)) {
      onUpdateMaterials?.(keepStock(materials, []));
      setDraftSuccess(stockCount ? 'Materiais pendentes removidos. O estoque foi mantido.' : 'Todos os materiais foram removidos com sucesso.');
      setTimeout(() => setDraftSuccess(null), 3500);
    }
  };

  // Delete single material
  const handleDeleteItem = (itemId: string, itemName: string) => {
    if (window.confirm(`Deseja excluir o insumo "${itemName}"?`)) {
      const updated = materials.filter((m) => m.id !== itemId);
      onUpdateMaterials?.(updated);
    }
  };

  // Start creating new manual material
  const handleOpenCreateModal = () => {
    setEditingItem({
      id: `manual-material-list-${Date.now()}`,
      name: '',
      category: 'Geral',
      quantity: 1,
      unit: 'un',
      estimatedUnitCost: 50,
      wasteFactorPercent: 5,
      sourceProject: 'Manual',
      projectType: 'other'
    });
    setIsCreatingNew(true);
  };

  // Open edit modal for existing item
  const handleOpenEditModal = (item: MaterialItem) => {
    setEditingItem({ ...item });
    setIsCreatingNew(false);
  };

  // Save edited or created item
  const handleSaveItemModal = () => {
    if (!editingItem || !editingItem.name.trim()) {
      alert('Por favor, informe a descrição do insumo.');
      return;
    }

    if (isCreatingNew) {
      const updated = [editingItem, ...materials];
      onUpdateMaterials?.(updated);
    } else {
      const updated = materials.map((m) => (m.id === editingItem.id ? editingItem : m));
      onUpdateMaterials?.(updated);
    }

    setEditingItem(null);
  };

  // Apply AI-extracted materials
  const handleApplyAiMaterials = (
    newMaterials: MaterialItem[],
    mode: 'replace' | 'append',
    report?: MaterialReport
  ) => {
    if (mode === 'replace') {
      onUpdateMaterials?.(keepStock(materials, newMaterials), report);
      setDraftSuccess(`Lista recriada com sucesso: ${newMaterials.length} insumos extraídos via Claude.`);
    } else {
      const combined = [...materials, ...newMaterials];
      onUpdateMaterials?.(combined, report);
      setDraftSuccess(`Mesclagem concluída: ${newMaterials.length} novos insumos adicionados via Claude.`);
    }
    setTimeout(() => setDraftSuccess(null), 4000);
  };

  const totalProcurementBudget = materials.reduce((acc, m) => {
    const qty = Number(m.quantity) || 0;
    const waste = 1 + ((Number(m.wasteFactorPercent) || 0) / 100);
    const cost = Number(m.estimatedUnitCost) || 0;
    return acc + (qty * waste * cost);
  }, 0);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Header & Global Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-slate-800">Materiais, Suprimentos & Fila de Compras</h2>
            <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full font-bold">
              {materials.length} Insumos
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Gerencie, edite ou recrie a lista real de materiais extraídos dos projetos executivos com IA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Action: Clear All */}
          {materials.length > 0 && (
            <button
              onClick={handleClearAllMaterials}
              className="flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition"
              title="Apagar toda a lista de materiais para recriar do zero"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpar Lista</span>
            </button>
          )}

          {/* Action: Add Manual Item */}
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center space-x-1 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ Novo Insumo</span>
          </button>

          {project?.extractionReport && (
            <button
              onClick={() => setShowReport((value) => !value)}
              aria-expanded={showReport}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              <span>Relatório da Extração</span>
            </button>
          )}

          {/* Action: Recreate / Extract with AI */}
          {project && (
            <button
              onClick={() => setShowAiModal(true)}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-bold bg-linear-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 rounded-lg shadow-sm transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Recriar com IA (Claude)</span>
            </button>
          )}

          <div className="text-right pl-3 border-l border-slate-200 ml-1">
            <span className="text-slate-400 block text-[10px]">Orçamento Total Lista de Materiais</span>
            <span className="text-sm font-black text-slate-900 font-mono">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalProcurementBudget)}
            </span>
          </div>
        </div>
      </div>

      {showReport && project?.extractionReport && <MaterialReportView report={project.extractionReport} />}

      {draftSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center space-x-2 shadow-2xs">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{draftSuccess}</span>
        </div>
      )}

      {/* Category Filter Pills */}
      {categories.length > 1 && (
        <div className="flex items-center space-x-1.5 overflow-x-auto text-xs pb-1">
          <span className="text-slate-400 font-semibold mr-1 flex items-center space-x-1 text-[11px]">
            <Filter className="h-3 w-3" />
            <span>Filtrar:</span>
          </span>
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1 rounded-lg font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todos ({materials.length})
          </button>
          {categories.map((cat) => {
            const count = materials.filter((m) => (m.category || 'Geral') === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-lg font-semibold transition whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Materials Table or Empty Notice */}
      {materials.length === 0 ? (
        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <div className="inline-flex p-4 bg-white rounded-full text-slate-400 shadow-2xs">
            <Package className="h-8 w-8 text-amber-500" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h4 className="text-base font-bold text-slate-800">Nenhum insumo cadastrado para esta obra</h4>
            <p className="text-xs text-slate-500">
              Você pode recriar a lista anexando as pranchas executivas para extração multimodal com a Claude ou cadastrar materiais manualmente.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            {project && (
              <button
                onClick={() => setShowAiModal(true)}
                className="flex items-center space-x-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs shadow transition"
              >
                <Sparkles className="h-4 w-4" />
                <span>Extrair Insumos com IA (Claude)</span>
              </button>
            )}
            <button
              onClick={handleOpenCreateModal}
              className="flex items-center space-x-1.5 px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold rounded-xl text-xs shadow-2xs transition"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar Insumo Manual</span>
            </button>
          </div>
        </div>
      ) : (
        <MaterialGroups items={filteredMaterials} collapsible>
          {(group) => (
          <table className="w-full min-w-[944px] table-fixed text-left text-sm border-collapse">
            <thead>
              <tr className="border-b text-xs text-slate-500 bg-slate-50">
                <th className="p-3 font-semibold">Material / Especificação</th>
                <th className="p-3 font-semibold w-56">Situação</th>
                <th className="p-3 font-semibold w-36">Qtd + Perda</th>
                <th className="p-3 font-semibold w-32">Custo Unit. (R$)</th>
                <th className="p-3 font-semibold w-48">Fornecedor Sugerido</th>
                <th className="p-3 font-semibold text-right w-36">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {[...group].sort(byName).map((mat, idx) => {
                const info = calculateLeadTimeInfo(mat, idx);

                return (
                  <tr key={mat.id || idx} className="hover:bg-slate-50 transition group align-top">
                    <td className="p-3 font-medium text-slate-800 wrap-break-word">
                      <div className="font-bold text-slate-900">{mat.name}</div>
                      <span className="text-[10px] text-slate-400 block">
                        {[mat.category || 'Geral', mat.sourceProject].filter(Boolean).join(' · ')}
                      </span>
                    </td>
                    <td className="p-3">
                      <PurchaseStatusSelect
                        item={mat}
                        onChange={(changed) =>
                          onUpdateMaterials?.(materials.map((m) => (m.id === changed.id ? changed : m)))
                        }
                      />
                    </td>
                    <td className="p-3 font-mono">
                      <div>
                        <strong>{mat.quantity} {mat.unit}</strong>
                      </div>
                      {mat.wasteFactorPercent > 0 && (
                        <span className="text-[10px] text-slate-400 block">
                          +{mat.wasteFactorPercent}% perda ({info.effectiveQty} {mat.unit})
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(mat.estimatedUnitCost || 0)}
                    </td>
                    <td className="p-3">
                      <span className="text-slate-800 font-medium block">{info.supplier?.name || 'Não informado'}</span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        Total c/ perda: {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(info.totalWithWaste)}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        {info.supplier && <button
                          onClick={() => handleGenerateQuoteDraft(mat.name, info.supplier.name)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg font-bold text-xs shadow-2xs transition"
                          title="Gerar rascunho de cotação para o fornecedor"
                        >
                          <MessageSquare className="h-3 w-3" />
                          <span>Cotar</span>
                        </button>}

                        <button
                          onClick={() => handleOpenEditModal(mat)}
                          className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                          title="Editar material"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteItem(mat.id, mat.name)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Excluir material"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
        </MaterialGroups>
      )}

      {/* Edit / Create Material Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isCreatingNew ? 'Novo Insumo / Material' : 'Editar Insumo'}
              </h3>
              <button
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Descrição do Material / Especificação
                </label>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  placeholder="Ex: Porta Pronta Lisa 80x210cm com Marco"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label htmlFor="material-project-type" className="block text-slate-700 font-semibold mb-1">Projeto</label>
                <select
                  id="material-project-type"
                  value={materialProjectType(editingItem)}
                  onChange={(e) => setEditingItem({ ...editingItem, projectType: e.target.value as ProjectType })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  {PROJECT_TYPE_KEYS.map((type) => (
                    <option key={type} value={type}>{PROJECT_TYPES[type].boxTitle}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Categoria</label>
                  <input
                    type="text"
                    value={editingItem.category || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                    placeholder="Ex: Portas e Esquadrias"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Origem / Projeto</label>
                  <input
                    type="text"
                    value={editingItem.sourceProject || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, sourceProject: e.target.value })}
                    placeholder="Ex: Projeto Executivo"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Quantidade</label>
                  <input
                    type="number"
                    value={editingItem.quantity}
                    onChange={(e) => setEditingItem({ ...editingItem, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold"
                    min={0}
                    step="any"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Unidade</label>
                  <select
                    value={editingItem.unit}
                    onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="un">un</option>
                    <option value="m²">m²</option>
                    <option value="m³">m³</option>
                    <option value="kg">kg</option>
                    <option value="saco">saco</option>
                    <option value="barra">barra</option>
                    <option value="m">m</option>
                    <option value="cx">cx</option>
                    <option value="ton">ton</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Perda Técnica %</label>
                  <input
                    type="number"
                    value={editingItem.wasteFactorPercent}
                    onChange={(e) => setEditingItem({ ...editingItem, wasteFactorPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-amber-700 font-bold"
                    min={0}
                    max={50}
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Custo Unitário Estimado (R$)
                </label>
                <input
                  type="number"
                  value={editingItem.estimatedUnitCost}
                  onChange={(e) => setEditingItem({ ...editingItem, estimatedUnitCost: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold"
                  min={0}
                  step="any"
                />
              </div>

              <div className="p-3 bg-slate-50 border rounded-xl flex items-center justify-between text-xs">
                <span className="text-slate-500">Custo Total com Perda:</span>
                <span className="font-mono font-bold text-slate-900 text-sm">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                    (Number(editingItem.quantity) || 0) *
                    (1 + ((Number(editingItem.wasteFactorPercent) || 0) / 100)) *
                    (Number(editingItem.estimatedUnitCost) || 0)
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveItemModal}
                className="flex items-center space-x-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-2xs"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Salvar Insumo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Extraction Modal */}
      {project && showAiModal && (
        <MaterialAiExtractionModal
          isOpen={showAiModal}
          onClose={() => setShowAiModal(false)}
          project={project}
          onApplyMaterials={handleApplyAiMaterials}
        />
      )}
    </div>
  );
};
