// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState, useEffect } from 'react';
import { ProjectSummary } from './ProjectListView';
import { Supplier, DiscoveredSupplier } from '../types/supplier';
import { apiFetch } from '../services/apiClient';
import {
  MapPin,
  Search,
  Sliders,
  Building2,
  Sparkles,
  CheckSquare,
  Square,
  Check,
  X,
  Truck,
  Phone,
  Navigation,
  Loader2,
  Layers,
  Star
} from 'lucide-react';

interface SupplierDiscoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuppliers: (suppliers: Supplier[]) => void;
  projects: ProjectSummary[];
  selectedProjectId?: string;
}

const CATEGORY_OPTIONS = [
  { id: 'Todos', label: 'Todas as Categorias' },
  { id: 'Materiais Básicos / Cimento & Areia', label: 'Cimento, Areia & Agregados' },
  { id: 'Aço & Armações', label: 'Aço & Estruturas Metálicas' },
  { id: 'Elétrica & Iluminação', label: 'Material Elétrico & Iluminação' },
  { id: 'Hidrossanitário', label: 'Hidráulica, Tubos & Louças' },
  { id: 'Acabamentos & Revestimentos', label: 'Pisos, Revestimentos & Porcelanatos' },
  { id: 'Madeiras & Formas', label: 'Madeiras & Compensados' },
  { id: 'Esquadrias & Vidros', label: 'Esquadrias de Alumínio & Vidros' },
  { id: 'Tintas & Impermeabilização', label: 'Tintas, Texturas & Impermeabilizantes' },
  { id: 'Serviços & Empreitada', label: 'Serviços Especializados & Locação' }
];

const RADIUS_OPTIONS = [5, 10, 15, 25, 50, 100];

export const SupplierDiscoveryModal: React.FC<SupplierDiscoveryModalProps> = ({
  isOpen,
  onClose,
  onImportSuppliers,
  projects,
  selectedProjectId
}) => {
  // Reference project selection
  const [refProjectId, setRefProjectId] = useState<string>(selectedProjectId || (projects[0]?.id || ''));
  
  // Location parameters
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [postalCode, setPostalCode] = useState('');
  
  // Search parameters
  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [keywords, setKeywords] = useState<string>('');

  // Search execution & results
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [discoveredList, setDiscoveredList] = useState<DiscoveredSupplier[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);

  // Sync city/state when reference project changes
  useEffect(() => {
    if (refProjectId) {
      const proj = projects.find(p => p.id === refProjectId);
      if (proj && proj.location) {
        // Parse "Cidade, UF" or "Cidade - UF"
        const parts = proj.location.split(/[,-]/).map(s => s.trim());
        if (parts.length >= 2) {
          setCity(parts[0]);
          setState(parts[1].substring(0, 2).toUpperCase());
        } else if (parts.length === 1 && parts[0]) {
          setCity(parts[0]);
        }
      }
    }
  }, [refProjectId, projects]);

  if (!isOpen) return null;

  // Handle Automatic Search
  const handleExecuteSearch = async () => {
    setIsSearching(true);
    setSearchFeedback(null);
    setHasSearched(false);
    setDiscoveredList([]);
    setSelectedIds(new Set());

    try {
      const response = await apiFetch('/api/suppliers/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city: city.trim(),
          state: state.trim().toUpperCase(),
          neighborhood: neighborhood.trim() || undefined,
          postalCode: postalCode.trim() || undefined,
          radiusKm,
          category: selectedCategory,
          keywords: keywords.trim() || undefined
        })
      });

      if (response.ok) {
        const data: DiscoveredSupplier[] = await response.json();
        setDiscoveredList(data);
        // Pre-select all returned candidates
        setSelectedIds(new Set(data.map(d => d.id)));
        setHasSearched(true);
        if (data.length === 0) {
          setSearchFeedback('Nenhum fornecedor encontrado para o raio e filtros selecionados. Tente aumentar o raio ou usar termos mais amplos.');
        }
      } else {
        throw new Error(await response.text() || `Erro ${response.status}`);
      }
    } catch (err) {
      console.error('Erro na busca de fornecedores:', err);
      setSearchFeedback(`Não foi possível buscar fornecedores: ${err instanceof Error ? err.message : 'erro desconhecido'}.`);
    } finally {
      setIsSearching(false);
    }
  };
  const toggleSelectSupplier = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === discoveredList.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(discoveredList.map(d => d.id)));
    }
  };

  const handleConfirmImport = () => {
    const toImport = discoveredList.filter(d => selectedIds.has(d.id));
    if (toImport.length === 0) return;

    // Convert DiscoveredSupplier to regular Supplier
    const newSuppliers: Supplier[] = toImport.map(d => ({
      id: d.id,
      name: d.name,
      tradeName: d.tradeName,
      cnpj: d.cnpj,
      category: d.category,
      contactChannel: d.contactChannel,
      contact: d.contact,
      contactPerson: d.contactPerson,
      leadTimeDays: d.leadTimeDays,
      paymentTerms: d.paymentTerms,
      city: d.city,
      state: d.state,
      rating: d.rating,
      notes: d.notes,
      address: d.address,
      neighborhood: d.neighborhood,
      distanceKm: d.distanceKm,
      specialties: d.specialties
    }));

    onImportSuppliers(newSuppliers);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-6 bg-linear-to-r from-indigo-900 via-indigo-800 to-blue-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 backdrop-blur-md rounded-xl border border-indigo-400/30 text-indigo-200">
              <Sparkles className="w-6 h-6 text-amber-300 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Busca Automática de Fornecedores por Região</h2>
              <p className="text-xs text-indigo-200 mt-0.5">
                Dados do OpenStreetMap, sujeitos à disponibilidade e atualização pela comunidade. Distâncias em linha reta.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-indigo-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* Reference Project & Location Grid */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider">
              <MapPin className="w-4 h-4 text-indigo-600" />
              1. Ponto de Referência e Região da Obra
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {projects.length > 0 && (
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Vincular com Obra Cadastrada
                  </label>
                  <select
                    value={refProjectId}
                    onChange={(e) => setRefProjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="">Personalizado (Digitar localização)</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.location ? `(${p.location})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={projects.length > 0 ? 'md:col-span-1' : 'md:col-span-2'}>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Cidade *
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex: Campinas"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Estado (UF) *
                </label>
                <input
                  type="text"
                  maxLength={2}
                  value={state}
                  onChange={(e) => setState(e.target.value.toUpperCase())}
                  placeholder="SP"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 uppercase focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Bairro (Opcional)
                </label>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Ex: Cambuí"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  CEP da Obra (Opcional)
                </label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="13010-000"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Filters: Radius, Category, Keywords */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider">
              <Sliders className="w-4 h-4 text-indigo-600" />
              2. Critérios de Busca e Distância
            </div>

            {/* Radius Selector */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Raio Máximo de Distância da Obra:
                </label>
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                  Até {radiusKm} km
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-600 font-medium mt-1">
                {RADIUS_OPTIONS.map(r => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRadiusKm(r)}
                    className={`hover:text-indigo-600 transition-colors ${radiusKm === r ? 'text-indigo-700 font-bold underline' : ''}`}
                  >
                    {r} km
                  </button>
                ))}
              </div>
            </div>

            {/* Category & Keywords Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tipo de Material ou Especialidade
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium"
                >
                  {CATEGORY_OPTIONS.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Palavras-chave ou Insumos Específicos
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    placeholder="Ex: cimento CP-II, tubos tigre, caçamba, andaimes"
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Search Trigger Button */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleExecuteSearch}
                disabled={isSearching || !city.trim() || state.trim().length !== 2}
                className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-medium rounded-full text-xs shadow-xs transition cursor-pointer"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mapeando fornecedores na região...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Mapear Fornecedores no Raio de {radiusKm} km</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Search Feedback Message */}
          {searchFeedback && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800 flex items-center gap-2">
              <Building2 className="w-4 h-4 shrink-0 text-amber-600" />
              <span>{searchFeedback}</span>
            </div>
          )}

          {/* Discovered Results Table / Cards */}
          {hasSearched && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Fornecedores Encontrados ({discoveredList.length})
                  </span>
                  <span className="text-xs text-slate-600">
                    em {city} - {state} (até {radiusKm} km)
                  </span>
                </div>

                {discoveredList.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    {selectedIds.size === discoveredList.length ? (
                      <>
                        <CheckSquare className="w-4 h-4" />
                        Desmarcar Todos
                      </>
                    ) : (
                      <>
                        <Square className="w-4 h-4" />
                        Selecionar Todos ({discoveredList.length})
                      </>
                    )}
                  </button>
                )}
              </div>

              {discoveredList.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                  <Truck className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-medium text-slate-700">Nenhuma empresa mapeada com os filtros atuais</p>
                  <p className="text-xs text-slate-600 mt-1">Aumente o raio para 50 km ou selecione "Todas as Categorias".</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 max-h-[360px] overflow-y-auto pr-1">
                  {discoveredList.map((sup) => {
                    const isSelected = selectedIds.has(sup.id);
                    return (
                      <div
                        key={sup.id}
                        onClick={() => toggleSelectSupplier(sup.id)}
                        className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                          isSelected
                            ? 'bg-indigo-50/70 border-indigo-300 ring-1 ring-indigo-200'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                        }`}
                      >
                        <div className="pt-0.5 shrink-0">
                          {isSelected ? (
                            <CheckSquare className="w-5 h-5 text-indigo-600" />
                          ) : (
                            <Square className="w-5 h-5 text-slate-400" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900 truncate">
                                {sup.tradeName || sup.name}
                              </h4>
                              {sup.rating && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                  {sup.rating.toFixed(1)}
                                </span>
                              )}
                            </div>
                            {sup.distanceKm !== undefined && (
                              <span className="shrink-0 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                                <Navigation className="w-3 h-3 text-emerald-600" />
                                {sup.distanceKm} km do ponto de busca
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-600 mt-0.5 font-medium truncate">
                            {sup.name} {sup.cnpj ? `• CNPJ: ${sup.cnpj}` : ''}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              <Layers className="w-3 h-3 text-slate-500" />
                              {sup.category}
                            </span>
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {sup.address || 'Endereço não informado'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                              <Phone className="w-3 h-3 text-emerald-600" />
                              {sup.contact ? `${sup.contactChannel}: ${sup.contact}` : 'Contato não informado'}
                            </span>
                          </div>

                          {sup.specialties && sup.specialties.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {sup.specialties.map((spec, i) => (
                                <span
                                  key={i}
                                  className="text-[10px] font-medium text-indigo-700 bg-indigo-50/80 px-2 py-0.5 rounded-md border border-indigo-100"
                                >
                                  {spec}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-600">
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>{' · '}
            {selectedIds.size > 0 ? (
              <span className="font-semibold text-indigo-900">
                {selectedIds.size} de {discoveredList.length} fornecedores selecionados para importação
              </span>
            ) : (
              <span>Selecione fornecedores para adicionar ao catálogo da sua empresa</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-medium rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={selectedIds.size === 0}
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Importar {selectedIds.size} Selecionados para o Catálogo</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
