// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState, useMemo, useEffect } from 'react';
import { ProjectSummary } from './ProjectListView';
import { BomItem } from './OnboardingWizard';
import { Supplier, ProjectQuotation, QuotedMaterialItem } from '../types/supplier';
import { SupplierDiscoveryModal } from './SupplierDiscoveryModal';
import {
  Truck,
  PlusCircle,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Search,
  Filter,
  Phone,
  Mail,
  Edit2,
  Trash2,
  Check,
  FileText,
  Send,
  Copy,
  Award,
  ArrowUpDown,
  X,
  MessageSquare,
  MapPin,
  Layers,
  Sparkles
} from 'lucide-react';

interface SuppliersManagementViewProps {
  projects: ProjectSummary[];
  onBack: () => void;
  onUpdateProjectMaterials?: (projectId: string, updatedMaterials: BomItem[]) => void;
  initialProjectId?: string;
}

const SUPPLIERS_STORAGE_KEY = 'buildtrack_suppliers_catalog';
const QUOTATIONS_STORAGE_KEY = 'buildtrack_project_quotations';

// Initial supplier list is completely empty - no mocks!
const DEFAULT_SUPPLIERS: Supplier[] = [];

const SUPPLIER_CATEGORIES = [
  'Todos',
  'Materiais Básicos / Cimento & Areia',
  'Aço & Armações',
  'Elétrica & Iluminação',
  'Hidrossanitário',
  'Acabamentos & Revestimentos',
  'Madeiras & Formas',
  'EPIs & Ferramentas',
  'Geral'
];

export const SuppliersManagementView: React.FC<SuppliersManagementViewProps> = ({
  projects,
  onBack,
  onUpdateProjectMaterials,
  initialProjectId
}) => {
  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'catalog' | 'request' | 'comparison'>('catalog');

  // Persistence: Suppliers Catalog (Zero mocks by default, filtering legacy static IDs)
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    try {
      const saved = localStorage.getItem(SUPPLIERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Purge legacy mock IDs (sup-1 to sup-6)
          const nonMocks = parsed.filter(
            (s: any) => !['sup-1', 'sup-2', 'sup-3', 'sup-4', 'sup-5', 'sup-6'].includes(s?.id)
          );
          return nonMocks;
        }
      }
    } catch (e) {
      console.warn('Failed to parse suppliers from localStorage:', e);
    }
    return DEFAULT_SUPPLIERS;
  });

  // State: Automatic Supplier Discovery Modal
  const [discoveryModalOpen, setDiscoveryModalOpen] = useState(false);

  const handleImportDiscoveredSuppliers = (newSuppliers: Supplier[]) => {
    // Avoid duplicate names
    const existingNames = new Set(suppliers.map(s => s.name.trim().toLowerCase()));
    const toAdd = newSuppliers.filter(ns => !existingNames.has(ns.name.trim().toLowerCase()));
    const updated = [...toAdd, ...suppliers];
    saveSuppliers(updated);
    alert(`${toAdd.length} fornecedor(es) importado(s) com sucesso para o catálogo!`);
  };

  // Persistence: Project Quotations
  const [quotations, setQuotations] = useState<ProjectQuotation[]>(() => {
    try {
      const saved = localStorage.getItem(QUOTATIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Failed to parse quotations from localStorage:', e);
    }
    return [];
  });

  const saveSuppliers = (newSuppliers: Supplier[]) => {
    setSuppliers(newSuppliers);
    try {
      localStorage.setItem(SUPPLIERS_STORAGE_KEY, JSON.stringify(newSuppliers));
    } catch (e) {
      console.error('Failed to save suppliers:', e);
    }
  };

  const saveQuotations = (newQuotations: ProjectQuotation[]) => {
    setQuotations(newQuotations);
    try {
      localStorage.setItem(QUOTATIONS_STORAGE_KEY, JSON.stringify(newQuotations));
    } catch (e) {
      console.error('Failed to save quotations:', e);
    }
  };

  // Selected Project for Quotations and Comparison
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    if (initialProjectId && projects.some((p) => p.id === initialProjectId)) {
      return initialProjectId;
    }
    return projects[0]?.id || '';
  });

  const selectedProject = useMemo(() => {
    return projects.find((p) => p.id === selectedProjectId) || projects[0] || null;
  }, [projects, selectedProjectId]);

  // Catalog Filters & Search
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('Todos');

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
        (s.tradeName && s.tradeName.toLowerCase().includes(catalogSearch.toLowerCase())) ||
        s.category.toLowerCase().includes(catalogSearch.toLowerCase()) ||
        s.contact.toLowerCase().includes(catalogSearch.toLowerCase()) ||
        (s.contactPerson && s.contactPerson.toLowerCase().includes(catalogSearch.toLowerCase()));

      const matchesCat =
        selectedCategoryFilter === 'Todos' ||
        s.category.toLowerCase().includes(selectedCategoryFilter.toLowerCase());

      return matchesSearch && matchesCat;
    });
  }, [suppliers, catalogSearch, selectedCategoryFilter]);

  // Modal: Add / Edit Supplier
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supplierFormData, setSupplierFormData] = useState<Partial<Supplier>>({
    name: '',
    tradeName: '',
    cnpj: '',
    category: 'Materiais Básicos / Cimento & Areia',
    contactChannel: 'WhatsApp',
    contact: '',
    contactPerson: '',
    leadTimeDays: 3,
    paymentTerms: '28 DDL',
    city: 'São Paulo',
    state: 'SP',
    notes: '',
    rating: 5.0
  });

  const handleOpenAddSupplier = () => {
    setEditingSupplier(null);
    setSupplierFormData({
      name: '',
      tradeName: '',
      cnpj: '',
      category: 'Materiais Básicos / Cimento & Areia',
      contactChannel: 'WhatsApp',
      contact: '',
      contactPerson: '',
      leadTimeDays: 3,
      paymentTerms: '28 DDL',
      city: 'São Paulo',
      state: 'SP',
      notes: '',
      rating: 5.0
    });
    setSupplierModalOpen(true);
  };

  const handleOpenEditSupplier = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setSupplierFormData({ ...supplier });
    setSupplierModalOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierFormData.name || !supplierFormData.contact) {
      alert('Por favor, informe ao menos o nome do fornecedor e o contato.');
      return;
    }

    if (editingSupplier) {
      const updated = suppliers.map((s) =>
        s.id === editingSupplier.id ? ({ ...s, ...supplierFormData } as Supplier) : s
      );
      saveSuppliers(updated);
    } else {
      const newSup: Supplier = {
        id: `sup-${Date.now()}`,
        name: supplierFormData.name || 'Novo Fornecedor',
        tradeName: supplierFormData.tradeName,
        cnpj: supplierFormData.cnpj,
        category: supplierFormData.category || 'Geral',
        contactChannel: supplierFormData.contactChannel || 'WhatsApp',
        contact: supplierFormData.contact || '',
        contactPerson: supplierFormData.contactPerson,
        leadTimeDays: Number(supplierFormData.leadTimeDays) || 3,
        paymentTerms: supplierFormData.paymentTerms || 'À vista',
        city: supplierFormData.city,
        state: supplierFormData.state,
        notes: supplierFormData.notes,
        rating: Number(supplierFormData.rating) || 5.0
      };
      saveSuppliers([newSup, ...suppliers]);
    }
    setSupplierModalOpen(false);
  };

  const handleDeleteSupplier = (id: string, name: string) => {
    if (window.confirm(`Tem certeza que deseja remover o fornecedor "${name}" do catálogo?`)) {
      const updated = suppliers.filter((s) => s.id !== id);
      saveSuppliers(updated);
    }
  };

  // --- Quotation Request State (Tab 2) ---
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [selectedSupplierIds, setSelectedSupplierIds] = useState<string[]>([]);
  const [requestNotes, setRequestNotes] = useState('Solicitamos envio de proposta comercial com urgência para a obra.');
  const [copiedMessageFeedback, setCopiedMessageFeedback] = useState(false);
  const [quoteSuccessMessage, setQuoteSuccessMessage] = useState<string | null>(null);

  // Available project materials for quotation
  const projectMaterials: BomItem[] = useMemo(() => {
    if (!selectedProject) return [];
    if (selectedProject.materials && selectedProject.materials.length > 0) {
      return selectedProject.materials;
    }
    // Fallback standard items if project has no materials extracted yet
    return [
      { id: 'mat-fb-1', name: 'Cimento Portland CP II-Z-32 (Saco 50kg)', quantity: 250, unit: 'sc', estimatedUnitCost: 36.5, wasteFactorPercent: 5, category: 'Materiais Básicos' },
      { id: 'mat-fb-2', name: 'Areia Média Lavada', quantity: 35, unit: 'm³', estimatedUnitCost: 110, wasteFactorPercent: 8, category: 'Materiais Básicos' },
      { id: 'mat-fb-3', name: 'Brita 1 (19mm)', quantity: 28, unit: 'm³', estimatedUnitCost: 95, wasteFactorPercent: 5, category: 'Materiais Básicos' },
      { id: 'mat-fb-4', name: 'Aço CA-50 10.0mm (Barra 12m)', quantity: 180, unit: 'br', estimatedUnitCost: 62, wasteFactorPercent: 10, category: 'Aço & Armações' },
      { id: 'mat-fb-5', name: 'Aço CA-60 5.0mm (Rolo 50kg)', quantity: 8, unit: 'rl', estimatedUnitCost: 380, wasteFactorPercent: 8, category: 'Aço & Armações' },
      { id: 'mat-fb-6', name: 'Tubo PVC Soldável 25mm 3/4 (Barra 6m)', quantity: 45, unit: 'br', estimatedUnitCost: 18.5, wasteFactorPercent: 5, category: 'Hidrossanitário' },
      { id: 'mat-fb-7', name: 'Cabo Flexível 2,5mm² 750V (Rolo 100m)', quantity: 6, unit: 'rl', estimatedUnitCost: 195, wasteFactorPercent: 5, category: 'Elétrica' }
    ];
  }, [selectedProject]);

  // When project changes, reset selection
  useEffect(() => {
    if (projectMaterials.length > 0) {
      setSelectedMaterialIds(projectMaterials.slice(0, 4).map((m) => m.id));
    } else {
      setSelectedMaterialIds([]);
    }
  }, [selectedProjectId, projectMaterials]);

  const toggleSelectAllMaterials = () => {
    if (selectedMaterialIds.length === projectMaterials.length) {
      setSelectedMaterialIds([]);
    } else {
      setSelectedMaterialIds(projectMaterials.map((m) => m.id));
    }
  };

  const toggleMaterialSelection = (id: string) => {
    setSelectedMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSupplierSelection = (id: string) => {
    setSelectedSupplierIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Selected material objects
  const selectedMaterialsToQuote = useMemo(() => {
    return projectMaterials.filter((m) => selectedMaterialIds.includes(m.id));
  }, [projectMaterials, selectedMaterialIds]);

  // Auto-generate formal quotation request message
  const generatedQuotationMessage = useMemo(() => {
    if (!selectedProject || selectedMaterialsToQuote.length === 0) {
      return '';
    }

    const itemsText = selectedMaterialsToQuote
      .map((item, idx) => {
        const totalQty = Math.round(
          Number(item.quantity) * (1 + (Number(item.wasteFactorPercent) || 0) / 100)
        );
        return `${idx + 1}. *${item.name}* - Qtd: ${totalQty} ${item.unit}`;
      })
      .join('\n');

    return `*SOLICITAÇÃO DE COTAÇÃO - BUILDTRACK*\n` +
      `*Obra:* ${selectedProject.name} (${selectedProject.code})\n` +
      `*Endereço de Entrega:* ${selectedProject.location || 'Conforme alinhamento'}\n` +
      `*Data da Solicitação:* ${new Date().toLocaleDateString('pt-BR')}\n\n` +
      `Prezado fornecedor, solicitamos proposta de preço e prazo para o fornecimento dos seguintes itens:\n\n` +
      `${itemsText}\n\n` +
      `*Observações:* ${requestNotes}\n\n` +
      `Por favor, informe:\n` +
      `• Preços unitários e valor total\n` +
      `• Prazo de entrega no canteiro da obra\n` +
      `• Condições de faturamento e frete (CIF/FOB)\n` +
      `• Validade da proposta\n\n` +
      `Agradecemos o retorno breve.`;
  }, [selectedProject, selectedMaterialsToQuote, requestNotes]);

  const handleCopyMessage = () => {
    if (!generatedQuotationMessage) return;
    navigator.clipboard.writeText(generatedQuotationMessage);
    setCopiedMessageFeedback(true);
    setTimeout(() => setCopiedMessageFeedback(false), 2500);
  };

  const handleRegisterQuotationRequests = () => {
    if (!selectedProject) {
      alert('Selecione uma obra.');
      return;
    }
    if (selectedMaterialsToQuote.length === 0) {
      alert('Selecione ao menos um material para cotar.');
      return;
    }
    if (selectedSupplierIds.length === 0) {
      alert('Selecione ao menos um fornecedor para enviar a cotação.');
      return;
    }

    const targetSuppliers = suppliers.filter((s) => selectedSupplierIds.includes(s.id));
    const newQuotations: ProjectQuotation[] = targetSuppliers.map((sup) => {
      const items: QuotedMaterialItem[] = selectedMaterialsToQuote.map((mat) => ({
        materialId: mat.id,
        name: mat.name,
        category: mat.category,
        quantity: Math.round(Number(mat.quantity) * (1 + (Number(mat.wasteFactorPercent) || 0) / 100)),
        unit: mat.unit,
        referenceUnitCost: Number(mat.estimatedUnitCost) || 50
      }));

      const totalRef = items.reduce((acc, it) => acc + (it.quantity * it.referenceUnitCost), 0);

      return {
        id: `quote-${Date.now()}-${sup.id}`,
        projectId: selectedProject.id,
        projectName: selectedProject.name,
        supplierId: sup.id,
        supplierName: sup.name,
        supplierContact: sup.contact,
        supplierChannel: sup.contactChannel,
        requestedAt: new Date().toLocaleDateString('pt-BR'),
        status: 'requested',
        items,
        totalReferenceCost: totalRef,
        notes: requestNotes
      };
    });

    saveQuotations([...newQuotations, ...quotations]);
    setQuoteSuccessMessage(
      `Cotação registrada com sucesso para ${targetSuppliers.length} ${
        targetSuppliers.length === 1 ? 'fornecedor' : 'fornecedores'
      }! Você pode acompanhar as respostas na aba Mapa Comparativo.`
    );
    setSelectedSupplierIds([]);
    setTimeout(() => setQuoteSuccessMessage(null), 5000);
  };

  // Helper to open WhatsApp directly with pre-filled message
  const openWhatsAppForSupplier = (supplier: Supplier) => {
    const rawNumber = supplier.contact.replace(/\D/g, '');
    const phone = rawNumber.startsWith('55') ? rawNumber : `55${rawNumber}`;
    const textEncoded = encodeURIComponent(generatedQuotationMessage);
    const url = `https://wa.me/${phone}?text=${textEncoded}`;
    window.open(url, '_blank');
  };

  // --- Comparison & Returned Quotes State (Tab 3) ---
  const projectQuotations = useMemo(() => {
    if (!selectedProjectId) return [];
    return quotations.filter((q) => q.projectId === selectedProjectId);
  }, [quotations, selectedProjectId]);

  // Modal: Register Quote Return from Supplier
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [quoteToReturn, setQuoteToReturn] = useState<ProjectQuotation | null>(null);
  const [returnItemPrices, setReturnItemPrices] = useState<Record<string, number>>({});
  const [returnLeadTime, setReturnLeadTime] = useState<number>(3);
  const [returnValidUntil, setReturnValidUntil] = useState<string>('15 dias');
  const [returnFreightIncluded, setReturnFreightIncluded] = useState<boolean>(true);
  const [returnPaymentTerms, setReturnPaymentTerms] = useState<string>('28 DDL');

  const handleOpenRegisterReturn = (quote: ProjectQuotation) => {
    setQuoteToReturn(quote);
    const initialPrices: Record<string, number> = {};
    quote.items.forEach((it) => {
      // Default to reference cost with slight competitive variation if empty
      initialPrices[it.materialId] = it.quotedUnitCost !== undefined ? it.quotedUnitCost : Math.round(it.referenceUnitCost * 0.95 * 100) / 100;
    });
    setReturnItemPrices(initialPrices);
    setReturnLeadTime(quote.quotedLeadTimeDays || 3);
    setReturnValidUntil(quote.validUntil || '15 dias');
    setReturnFreightIncluded(quote.freightIncluded ?? true);
    setReturnPaymentTerms(quote.paymentConditions || '28 DDL');
    setReturnModalOpen(true);
  };

  const handleSaveReturnedQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteToReturn) return;

    const updatedItems = quoteToReturn.items.map((it) => ({
      ...it,
      quotedUnitCost: Number(returnItemPrices[it.materialId]) || it.referenceUnitCost
    }));

    const totalQuoted = updatedItems.reduce(
      (acc, it) => acc + (it.quantity * (it.quotedUnitCost || it.referenceUnitCost)),
      0
    );

    const updated = quotations.map((q) => {
      if (q.id === quoteToReturn.id) {
        return {
          ...q,
          status: 'received' as const,
          items: updatedItems,
          totalQuotedCost: totalQuoted,
          quotedLeadTimeDays: Number(returnLeadTime) || 3,
          validUntil: returnValidUntil,
          freightIncluded: returnFreightIncluded,
          paymentConditions: returnPaymentTerms,
          updatedAt: new Date().toLocaleDateString('pt-BR')
        };
      }
      return q;
    });

    saveQuotations(updated);
    setReturnModalOpen(false);
  };

  // Approve winning quote
  const handleApproveQuote = (quote: ProjectQuotation) => {
    if (
      window.confirm(
        `Deseja aprovar a cotação do fornecedor "${quote.supplierName}" no valor total de ${formatCurrency(
          quote.totalQuotedCost || quote.totalReferenceCost
        )}?\n\nIsso atualizará os custos dos insumos no projeto selecionado.`
      )
    ) {
      // Update quotation statuses: set this one approved, others for the same project stay received or rejected
      const updatedQuotes = quotations.map((q) => {
        if (q.id === quote.id) {
          return { ...q, status: 'approved' as const };
        }
        return q;
      });
      saveQuotations(updatedQuotes);

      // Update materials on the actual project if callback provided
      if (onUpdateProjectMaterials && selectedProject && selectedProject.materials) {
        const updatedMaterials = selectedProject.materials.map((mat) => {
          const quotedMatch = quote.items.find((qi) => qi.materialId === mat.id);
          if (quotedMatch && quotedMatch.quotedUnitCost) {
            return {
              ...mat,
              estimatedUnitCost: quotedMatch.quotedUnitCost
            };
          }
          return mat;
        });
        onUpdateProjectMaterials(selectedProject.id, updatedMaterials);
      }

      alert(`Cotação de "${quote.supplierName}" aprovada com sucesso! Os custos foram atualizados no projeto.`);
    }
  };

  function formatCurrency(val: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  }

  return (
    <div className="space-y-6">
      {/* Top Banner Navigation */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center space-x-1.5 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-xs rounded-lg border border-slate-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Voltar para as Obras</span>
              </button>
              <span className="text-xs text-slate-400 font-mono">
                {suppliers.length} Fornecedores Cadastrados
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white flex items-center space-x-3">
              <Truck className="h-7 w-7 text-amber-400" />
              <span>Gestão de Fornecedores & Cotações</span>
            </h1>
            <p className="text-xs md:text-sm text-slate-300 max-w-2xl">
              Gerencie sua rede de parceiros comerciais, dispare cotações personalizadas via WhatsApp/E-mail para insumos da obra e compare as melhores propostas em um mapa visual.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDiscoveryModalOpen(true)}
              className="flex items-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow-md transition transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-amber-300 animate-pulse" />
              <span>Buscar Fornecedores Automaticamente</span>
            </button>
            <button
              onClick={handleOpenAddSupplier}
              className="flex items-center space-x-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs shadow-md transition transform hover:-translate-y-0.5 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>+ Novo Fornecedor</span>
            </button>
          </div>
        </div>

        {/* Ambient graphic */}
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 opacity-5 pointer-events-none">
          <Truck className="w-80 h-80 text-white" />
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('catalog')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'catalog'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Truck className="h-4 w-4 text-amber-400" />
          <span>Catálogo de Fornecedores</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-800 text-amber-400 font-mono">
            {suppliers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('request')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'request'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Send className="h-4 w-4 text-blue-400" />
          <span>Solicitar Cotações por Obra</span>
        </button>

        <button
          onClick={() => setActiveTab('comparison')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'comparison'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Award className="h-4 w-4 text-emerald-400" />
          <span>Mapa Comparativo & Retornos</span>
          {projectQuotations.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
              {projectQuotations.length}
            </span>
          )}
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: CATÁLOGO DE FORNECEDORES                           */}
      {/* ========================================================= */}
      {activeTab === 'catalog' && (
        <div className="space-y-6">
          {/* Search and Category Filter Bar */}
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-80">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Buscar por nome, contato ou categoria..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition"
              />
            </div>

            <div className="flex items-center space-x-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              <Filter className="h-3.5 w-3.5 text-slate-400 mr-1 shrink-0" />
              {SUPPLIER_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    selectedCategoryFilter === cat
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Suppliers Grid */}
          {filteredSuppliers.length === 0 ? (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center space-y-4">
              <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto border border-indigo-100">
                <Truck className="h-8 w-8 text-indigo-600" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-800">
                  {suppliers.length === 0 ? 'Nenhum fornecedor cadastrado ainda' : 'Nenhum fornecedor encontrado para os filtros'}
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {suppliers.length === 0
                    ? 'Você pode buscar automaticamente empresas, distribuidores e fábricas no raio de interesse da sua obra, ou cadastrar contatos manualmente.'
                    : 'Tente alterar os termos de busca ou selecionar outra categoria.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDiscoveryModalOpen(true)}
                  className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs shadow-sm transition cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Buscar Fornecedores Automaticamente</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddSupplier}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs border border-slate-200 transition cursor-pointer"
                >
                  + Cadastrar Manualmente
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSuppliers.map((supplier) => (
                <div
                  key={supplier.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono">
                          {supplier.category}
                        </span>
                        <h3 className="text-base font-bold text-slate-900 mt-1">
                          {supplier.name}
                        </h3>
                        {supplier.tradeName && (
                          <p className="text-xs text-slate-400 font-medium">
                            {supplier.tradeName}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleOpenEditSupplier(supplier)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Editar fornecedor"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSupplier(supplier.id, supplier.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Excluir fornecedor"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Quick Specs */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Prazo Médio</span>
                        <span className="font-bold text-slate-800 flex items-center space-x-1">
                          <Clock className="h-3 w-3 text-amber-500" />
                          <span>{supplier.leadTimeDays} {supplier.leadTimeDays === 1 ? 'dia útil' : 'dias úteis'}</span>
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Condição Comercial</span>
                        <span className="font-bold text-slate-800 truncate block" title={supplier.paymentTerms}>
                          {supplier.paymentTerms}
                        </span>
                      </div>
                    </div>

                    {/* Location & Person */}
                    <div className="space-y-1 text-xs text-slate-600">
                      {supplier.city && (
                        <div className="flex items-center space-x-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{supplier.city}, {supplier.state}</span>
                        </div>
                      )}
                      {supplier.contactPerson && (
                        <div className="flex items-center space-x-1.5 text-slate-500">
                          <span className="font-medium text-slate-700">Contato:</span>
                          <span>{supplier.contactPerson}</span>
                        </div>
                      )}
                      {supplier.notes && (
                        <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-100">
                          "{supplier.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Contact Action Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-mono text-slate-500 flex items-center space-x-1">
                      {supplier.contactChannel === 'WhatsApp' ? (
                        <span className="inline-flex items-center space-x-1 text-emerald-700 font-semibold">
                          <Phone className="h-3 w-3" />
                          <span>{supplier.contact}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-blue-700 font-semibold">
                          <Mail className="h-3 w-3" />
                          <span className="truncate max-w-[130px]">{supplier.contact}</span>
                        </span>
                      )}
                    </span>

                    {supplier.contactChannel === 'WhatsApp' ? (
                      <a
                        href={`https://wa.me/55${supplier.contact.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>Conversar</span>
                      </a>
                    ) : (
                      <a
                        href={`mailto:${supplier.contact}`}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                      >
                        <Mail className="h-3 w-3" />
                        <span>E-mail</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: SOLICITAR COTAÇÕES POR OBRA                        */}
      {/* ========================================================= */}
      {activeTab === 'request' && (
        <div className="space-y-6">
          {/* Project Selector Header */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wide">
                Passo 1: Selecione a Obra Destino
              </span>
              <h2 className="text-lg font-bold text-slate-800">
                Obra para Solicitação de Orçamento
              </h2>
            </div>

            <div className="w-full md:w-80">
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code}) - {p.location}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Success Notification Alert */}
          {quoteSuccessMessage && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 flex items-center space-x-3 text-emerald-800 text-xs shadow-xs animate-in fade-in">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <div className="flex-1">
                <span className="font-bold">Solicitação Registrada:</span> {quoteSuccessMessage}
              </div>
              <button
                onClick={() => setActiveTab('comparison')}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs"
              >
                Ver Comparativo →
              </button>
            </div>
          )}

          {/* Dual Column: Material Selection & Supplier Dispatch */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Material Selection from Project (7 cols) */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <span className="text-[10px] font-bold text-blue-600 uppercase">Passo 2</span>
                  <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                    <Layers className="h-4 w-4 text-blue-500" />
                    <span>Insumos da Obra a Cotar</span>
                  </h3>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-xs text-slate-400 font-mono">
                    {selectedMaterialIds.length} de {projectMaterials.length} selecionados
                  </span>
                  <button
                    type="button"
                    onClick={toggleSelectAllMaterials}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold hover:underline"
                  >
                    {selectedMaterialIds.length === projectMaterials.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
                  </button>
                </div>
              </div>

              {projectMaterials.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <FileText className="h-8 w-8 text-slate-300 mx-auto" />
                  <p>Nenhum insumo extraído para este projeto.</p>
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                  {projectMaterials.map((mat) => {
                    const isSelected = selectedMaterialIds.includes(mat.id);
                    const totalQty = Math.round(Number(mat.quantity) * (1 + (Number(mat.wasteFactorPercent) || 0) / 100));

                    return (
                      <div
                        key={mat.id}
                        onClick={() => toggleMaterialSelection(mat.id)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-blue-50/70 border-blue-300 shadow-2xs'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}} // handled by parent div
                            className="h-4 w-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                          />
                          <div>
                            <span className="font-bold text-slate-900 block">{mat.name}</span>
                            <span className="text-[10px] text-slate-400">
                              Cat: {mat.category || 'Geral'} • Perda: +{mat.wasteFactorPercent || 0}%
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-bold text-slate-800 text-xs block font-mono">
                            {totalQty} {mat.unit}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            Ref: {formatCurrency(mat.estimatedUnitCost || 50)}/{mat.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Custom Request Notes */}
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <label className="text-[11px] font-bold text-slate-700 block">
                  Instruções Adicionais para a Proposta:
                </label>
                <input
                  type="text"
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  placeholder="Ex: Entrega parcelada em 3 remessas, frete incluso para o canteiro..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Right Column: Suppliers Selection & Instant Message Preview (5 cols) */}
            <div className="lg:col-span-5 space-y-5">
              {/* Supplier Selection */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between border-b pb-2.5">
                  <div>
                    <span className="text-[10px] font-bold text-amber-600 uppercase">Passo 3</span>
                    <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-1.5">
                      <Truck className="h-4 w-4 text-amber-500" />
                      <span>Escolha os Fornecedores</span>
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400 font-mono">
                    {selectedSupplierIds.length} selecionados
                  </span>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                  {suppliers.map((sup) => {
                    const isSelected = selectedSupplierIds.includes(sup.id);
                    return (
                      <div
                        key={sup.id}
                        onClick={() => toggleSupplierSelection(sup.id)}
                        className={`p-2.5 rounded-lg border text-xs cursor-pointer transition flex items-center justify-between ${
                          isSelected
                            ? 'bg-amber-50/70 border-amber-400 shadow-2xs'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="h-4 w-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                          />
                          <div>
                            <span className="font-bold text-slate-800 block truncate max-w-[180px]">
                              {sup.name}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {sup.category} • {sup.leadTimeDays}d lead
                            </span>
                          </div>
                        </div>

                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200">
                          {sup.contactChannel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Generated Message Preview */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Prévia da Mensagem Gerada</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center space-x-1 text-[11px] text-slate-600 hover:text-slate-900 font-bold"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedMessageFeedback ? 'Copiado!' : 'Copiar Texto'}</span>
                  </button>
                </div>

                <div className="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-[11px] max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {generatedQuotationMessage || 'Selecione materiais para gerar a mensagem de cotação.'}
                </div>

                {/* Dispatch & Save Actions */}
                <div className="space-y-2 pt-1">
                  {/* WhatsApp Quick Dispatches for Selected Suppliers */}
                  {selectedSupplierIds.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">
                        Disparo Imediato via WhatsApp:
                      </span>
                      {suppliers
                        .filter((s) => selectedSupplierIds.includes(s.id) && s.contactChannel === 'WhatsApp')
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => openWhatsAppForSupplier(s)}
                            className="w-full flex items-center justify-between px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                          >
                            <span className="flex items-center space-x-2">
                              <MessageSquare className="h-3.5 w-3.5" />
                              <span className="truncate">Enviar para {s.name}</span>
                            </span>
                            <span className="text-[10px] opacity-80">{s.contact} ↗</span>
                          </button>
                        ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleRegisterQuotationRequests}
                    disabled={selectedMaterialsToQuote.length === 0 || selectedSupplierIds.length === 0}
                    className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-md"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Registrar Solicitação no Sistema</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: MAPA COMPARATIVO & RETORNOS DE COTAÇÃO             */}
      {/* ========================================================= */}
      {activeTab === 'comparison' && (
        <div className="space-y-6">
          {/* Project Selector Header */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide">
                Mapa de Cotação da Obra
              </span>
              <h2 className="text-lg font-bold text-slate-800">
                Comparativo de Preços e Prazos dos Fornecedores
              </h2>
              <p className="text-xs text-slate-500">
                Compare as propostas recebidas para cada insumo da obra e aprove a melhor cotação comercial.
              </p>
            </div>

            <div className="w-full md:w-80">
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {projectQuotations.length === 0 ? (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center space-y-3">
              <Award className="h-10 w-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800">Nenhuma cotação registrada para esta obra</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Acesse a aba "Solicitar Cotações por Obra" para escolher os insumos do projeto e disparar as solicitações para os fornecedores.
              </p>
              <button
                onClick={() => setActiveTab('request')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition"
              >
                + Fazer Nova Solicitação
              </button>
            </div>
          ) : (
            <>
              {/* Proposals Status Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {projectQuotations.map((quote) => {
                  const isApproved = quote.status === 'approved';
                  const isReceived = quote.status === 'received';
                  const total = quote.totalQuotedCost || quote.totalReferenceCost;
                  const diffRef = quote.totalQuotedCost
                    ? ((quote.totalQuotedCost - quote.totalReferenceCost) / quote.totalReferenceCost) * 100
                    : 0;

                  return (
                    <div
                      key={quote.id}
                      className={`bg-white rounded-xl border p-5 shadow-sm space-y-3 flex flex-col justify-between ${
                        isApproved
                          ? 'border-emerald-500 ring-2 ring-emerald-400/30'
                          : isReceived
                          ? 'border-blue-300'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              isApproved
                                ? 'bg-emerald-100 text-emerald-800'
                                : isReceived
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isApproved
                              ? '✓ Cotação Vencedora'
                              : isReceived
                              ? 'Proposta Recebida'
                              : 'Aguardando Retorno'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {quote.requestedAt}
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-slate-900">{quote.supplierName}</h4>
                        <p className="text-xs text-slate-500">
                          {quote.items.length} {quote.items.length === 1 ? 'insumo cotado' : 'insumos cotados'}
                        </p>

                        <div className="pt-2 border-t border-slate-100 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">Valor Total:</span>
                            <span className="font-bold text-slate-900 text-sm font-mono">
                              {formatCurrency(total)}
                            </span>
                          </div>

                          {isReceived && (
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-400">vs. Estimativa:</span>
                              <span
                                className={`font-bold font-mono ${
                                  diffRef <= 0 ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {diffRef <= 0 ? `-${Math.abs(diffRef).toFixed(1)}% economia` : `+${diffRef.toFixed(1)}%`}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Prazo de Entrega:</span>
                            <span className="font-bold text-slate-800">
                              {quote.quotedLeadTimeDays || 3} dias úteis
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="pt-2 border-t border-slate-100 flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => handleOpenRegisterReturn(quote)}
                          className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs transition"
                        >
                          {isReceived ? 'Editar Preços' : 'Lançar Retorno'}
                        </button>

                        {isReceived && !isApproved && (
                          <button
                            type="button"
                            onClick={() => handleApproveQuote(quote)}
                            className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition flex items-center space-x-1"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Aprovar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Comprehensive Comparison Matrix Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center space-x-2">
                    <ArrowUpDown className="h-4 w-4 text-slate-500" />
                    <span>Quadro Comparativo de Preços por Item</span>
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    O menor preço por insumo é destacado em verde
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3">Insumo</th>
                        <th className="p-3 text-right">Qtd</th>
                        <th className="p-3 text-right">Custo Ref. (SINAPI)</th>
                        {projectQuotations.map((q) => (
                          <th key={q.id} className="p-3 text-right min-w-[140px]">
                            <div className="truncate font-bold">{q.supplierName}</div>
                            <span className="text-[10px] font-normal text-slate-500 font-mono">
                              Prazo: {q.quotedLeadTimeDays || 3}d
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {projectQuotations[0]?.items.map((item) => {
                        // Find lowest price among quotes that provided a price
                        const prices = projectQuotations
                          .map((q) => {
                            const match = q.items.find((it) => it.materialId === item.materialId);
                            return match?.quotedUnitCost;
                          })
                          .filter((p): p is number => p !== undefined && p > 0);

                        const minPrice = prices.length > 0 ? Math.min(...prices) : null;

                        return (
                          <tr key={item.materialId} className="hover:bg-slate-50/70">
                            <td className="p-3 font-semibold text-slate-800">
                              {item.name}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-600">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-500">
                              {formatCurrency(item.referenceUnitCost)}
                            </td>

                            {projectQuotations.map((q) => {
                              const match = q.items.find((it) => it.materialId === item.materialId);
                              const quotedPrice = match?.quotedUnitCost;
                              const isLowest = minPrice !== null && quotedPrice === minPrice;

                              return (
                                <td key={q.id} className="p-3 text-right font-mono">
                                  {quotedPrice ? (
                                    <div className="inline-flex flex-col items-end">
                                      <span
                                        className={`font-bold ${
                                          isLowest ? 'text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded' : 'text-slate-800'
                                        }`}
                                      >
                                        {formatCurrency(quotedPrice)}
                                      </span>
                                      <span className="text-[10px] text-slate-400">
                                        Total: {formatCurrency(quotedPrice * item.quantity)}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 italic">Pendente</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-slate-50 font-bold border-t-2 border-slate-200">
                      <tr>
                        <td className="p-3 font-bold text-slate-900" colSpan={3}>
                          TOTAL GERAL COTADO
                        </td>
                        {projectQuotations.map((q) => {
                          const total = q.totalQuotedCost;
                          return (
                            <td key={q.id} className="p-3 text-right font-mono text-sm font-black text-slate-900">
                              {total ? formatCurrency(total) : 'Pendente'}
                            </td>
                          );
                        })}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CADASTRAR / EDITAR FORNECEDOR                      */}
      {/* ========================================================= */}
      {supplierModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <Truck className="h-5 w-5 text-amber-500" />
                <span>{editingSupplier ? 'Editar Fornecedor' : 'Cadastrar Novo Fornecedor'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Razão Social / Nome da Empresa *</label>
                <input
                  type="text"
                  required
                  value={supplierFormData.name || ''}
                  onChange={(e) => setSupplierFormData({ ...supplierFormData, name: e.target.value })}
                  placeholder="Ex: Distribuidora Cimentão Ltda"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome Fantasia</label>
                  <input
                    type="text"
                    value={supplierFormData.tradeName || ''}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, tradeName: e.target.value })}
                    placeholder="Ex: Cimentão Express"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">CNPJ</label>
                  <input
                    type="text"
                    value={supplierFormData.cnpj || ''}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, cnpj: e.target.value })}
                    placeholder="00.000.000/0001-00"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Categoria Principal</label>
                  <select
                    value={supplierFormData.category || 'Geral'}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  >
                    {SUPPLIER_CATEGORIES.filter((c) => c !== 'Todos').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Canal de Contato Preferencial</label>
                  <select
                    value={supplierFormData.contactChannel || 'WhatsApp'}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, contactChannel: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Email">E-mail</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Contato (Tel / WhatsApp ou E-mail) *</label>
                  <input
                    type="text"
                    required
                    value={supplierFormData.contact || ''}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, contact: e.target.value })}
                    placeholder="(11) 99999-0000 ou vendas@fornecedor.com"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Nome do Contato / Vendedor</label>
                  <input
                    type="text"
                    value={supplierFormData.contactPerson || ''}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, contactPerson: e.target.value })}
                    placeholder="Ex: Carlos Santos"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Prazo Médio de Entrega (dias)</label>
                  <input
                    type="number"
                    min="1"
                    value={supplierFormData.leadTimeDays || 3}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, leadTimeDays: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Condições de Pagamento</label>
                  <input
                    type="text"
                    value={supplierFormData.paymentTerms || '28 DDL'}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, paymentTerms: e.target.value })}
                    placeholder="Ex: 28 DDL ou À vista com desc."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Cidade</label>
                  <input
                    type="text"
                    value={supplierFormData.city || ''}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, city: e.target.value })}
                    placeholder="São Paulo"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Estado (UF)</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={supplierFormData.state || 'SP'}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, state: e.target.value.toUpperCase() })}
                    placeholder="SP"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Observações Comerciais</label>
                <textarea
                  rows={2}
                  value={supplierFormData.notes || ''}
                  onChange={(e) => setSupplierFormData({ ...supplierFormData, notes: e.target.value })}
                  placeholder="Informações adicionais sobre frete, volume mínimo, etc."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:bg-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-xl hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl transition shadow-xs"
                >
                  Salvar Fornecedor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: REGISTRAR RETORNO DE COTAÇÃO                       */}
      {/* ========================================================= */}
      {returnModalOpen && quoteToReturn && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-[10px] font-bold text-blue-600 uppercase">
                  Registro de Proposta Comercial
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Retorno de Cotação: {quoteToReturn.supplierName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReturnModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReturnedQuote} className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Prazo de Entrega (dias)</label>
                  <input
                    type="number"
                    min="1"
                    value={returnLeadTime}
                    onChange={(e) => setReturnLeadTime(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Validade da Proposta</label>
                  <input
                    type="text"
                    value={returnValidUntil}
                    onChange={(e) => setReturnValidUntil(e.target.value)}
                    placeholder="Ex: 15 dias"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Condições Pagamento</label>
                  <input
                    type="text"
                    value={returnPaymentTerms}
                    onChange={(e) => setReturnPaymentTerms(e.target.value)}
                    placeholder="Ex: 28 DDL"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="freightIncluded"
                  checked={returnFreightIncluded}
                  onChange={(e) => setReturnFreightIncluded(e.target.checked)}
                  className="h-4 w-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                />
                <label htmlFor="freightIncluded" className="font-bold text-slate-700 cursor-pointer">
                  Frete incluso até o canteiro da obra (CIF)
                </label>
              </div>

              {/* Items Price Table */}
              <div className="space-y-2 border-t pt-3">
                <span className="font-bold text-slate-800 block">
                  Preços Unitários Cotados pelos Itens:
                </span>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {quoteToReturn.items.map((it) => (
                    <div
                      key={it.materialId}
                      className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200"
                    >
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-900 block">{it.name}</span>
                        <span className="text-[10px] text-slate-400">
                          Qtd: {it.quantity} {it.unit} • Ref: {formatCurrency(it.referenceUnitCost)}
                        </span>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-slate-500">R$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={returnItemPrices[it.materialId] ?? it.referenceUnitCost}
                          onChange={(e) =>
                            setReturnItemPrices({
                              ...returnItemPrices,
                              [it.materialId]: Number(e.target.value)
                            })
                          }
                          className="w-28 px-2 py-1 text-right bg-white border border-slate-300 rounded-md font-mono font-bold text-slate-900"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setReturnModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-bold rounded-xl hover:bg-slate-100 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition shadow-xs"
                >
                  Salvar Retorno da Cotação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: BUSCA AUTOMÁTICA DE FORNECEDORES POR REGIÃO         */}
      {/* ========================================================= */}
      <SupplierDiscoveryModal
        isOpen={discoveryModalOpen}
        onClose={() => setDiscoveryModalOpen(false)}
        onImportSuppliers={handleImportDiscoveredSuppliers}
        projects={projects}
        selectedProjectId={selectedProjectId}
      />
    </div>
  );
};
export default SuppliersManagementView;
