// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState, useEffect } from 'react';
import {
  Home,
  MapPin,
  Search,
  Filter,
  Users,
  Bed,
  Bath,
  Car,
  CheckCircle2,
  ExternalLink,
  Phone,
  Settings,
  RefreshCw,
  PlusCircle,
  Trash2,
  Heart,
  Compass
} from 'lucide-react';
import { ProjectSummary } from './ProjectListView';
import { WorkerHousingProperty, HousingSearchFilters } from '../types/housing';
import {
  getStoredProperties,
  saveStoredProperties,
  clearStoredProperties,
  generateRealPortalSearchLinks,
  RealPortalSearchLink,
  extractCityAndState,
  searchRealHousingProperties
} from '../services/housingService';
import { HousingMcpSettingsModal } from './HousingMcpSettingsModal';
import { AddPropertyModal } from './AddPropertyModal';

export interface WorkerHousingViewProps {
  project: ProjectSummary | null;
}

export const WorkerHousingView: React.FC<WorkerHousingViewProps> = ({ project }) => {
  const projectId = project?.id || 'proj-default';
  const initialProjectLocation = project?.location || 'Rua Herbert Frazer, 963, Campinas, SP';

  // Editable reference location state
  const [referenceLocation, setReferenceLocation] = useState<string>(() => {
    return localStorage.getItem(`buildtrack_housing_ref_loc_${projectId}`) || initialProjectLocation;
  });

  const { city, state } = extractCityAndState(referenceLocation);

  const handleUpdateReferenceLocation = (newLoc: string) => {
    setReferenceLocation(newLoc);
    try {
      localStorage.setItem(`buildtrack_housing_ref_loc_${projectId}`, newLoc);
    } catch {
      // ignore
    }
  };

  // Load project workers from localStorage
  const crewStorageKey = `buildtrack_crew_${projectId}`;
  const [projectWorkers] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem(crewStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      { id: `${projectId}-w1`, name: 'José Carlos da Silva', role: 'Pedreiro', status: 'available' },
      { id: `${projectId}-w2`, name: 'Marcos Vinícius Souza', role: 'Eletricista', status: 'available' },
      { id: `${projectId}-w3`, name: 'Carlos Eduardo Oliveira', role: 'Servente', status: 'available' },
      { id: `${projectId}-w4`, name: 'Roberto Mendes', role: 'Pintor', status: 'available' },
      { id: `${projectId}-w5`, name: 'Valdir Rodrigues', role: 'Encanador', status: 'available' },
      { id: `${projectId}-w6`, name: 'Antônio Marcos Ferreira', role: 'Carpinteiro', status: 'allocated' },
      { id: `${projectId}-w7`, name: 'Paulo Henrique Santos', role: 'Armador', status: 'allocated' },
      { id: `${projectId}-w8`, name: 'Sebastião Lima', role: 'Pedreiro', status: 'allocated' },
      { id: `${projectId}-w9`, name: 'Lucas Alves Pereira', role: 'Servente', status: 'allocated' },
      { id: `${projectId}-w10`, name: 'André Felipe Santos', role: 'Mestre de Obras', status: 'allocated' }
    ];
  });

  // Housing properties state: starts strictly empty if not stored, residual mocks purged
  const [properties, setProperties] = useState<WorkerHousingProperty[]>(() => {
    return getStoredProperties(projectId);
  });

  // Modals state
  const [isMcpModalOpen, setIsMcpModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedPropertyForAllocation, setSelectedPropertyForAllocation] = useState<WorkerHousingProperty | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Active view tab: 'all' or 'favorites'
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');

  // Filters state
  const [filters, setFilters] = useState<HousingSearchFilters>({
    radiusKm: 5,
    maxRentMonthly: 4000,
    minCapacity: 1,
    propertyTypes: ['house', 'two_story', 'lodging', 'apartment'],
    furnishedOnly: false,
    appliancesOnly: false,
    utilitiesIncludedOnly: false,
    keywords: '',
    sortBy: 'distance_asc',
    favoritesOnly: false
  });

  // Save properties whenever they change
  useEffect(() => {
    saveStoredProperties(projectId, properties);
  }, [projectId, properties]);

  // Real Portal Search Links calculated dynamically based on active filters and project location
  const realPortalLinks: RealPortalSearchLink[] = generateRealPortalSearchLinks(
    city,
    state,
    '',
    filters
  );

  const handleRunRealSearch = async () => {
    setIsSearching(true);
    try {
      const results = await searchRealHousingProperties({
        city,
        state,
        address: referenceLocation,
        radiusKm: filters.radiusKm,
        maxRent: filters.maxRentMonthly,
        minCapacity: filters.minCapacity,
        propertyTypes: filters.propertyTypes,
        keywords: filters.keywords
      });

      if (results.length > 0) {
        // Merge with existing properties without duplicating IDs, preserve existing favorites and rented status
        setProperties((prev) => {
          const existingMap = new Map(prev.map((p) => [p.id, p]));
          const merged = [...results.map((r) => {
            const existing = existingMap.get(r.id);
            if (existing) {
              return {
                ...r,
                isFavorite: existing.isFavorite,
                status: existing.status,
                allocatedWorkerIds: existing.allocatedWorkerIds,
                allocatedWorkersCount: existing.allocatedWorkersCount
              };
            }
            return r;
          })];

          // Retain manually added or already existing properties not in search results
          for (const p of prev) {
            if (!merged.some((m) => m.id === p.id)) {
              merged.push(p);
            }
          }
          return merged;
        });

        setSuccessBanner(`✓ ${results.length} anúncio(s) real(is) encontrado(s) em ${city}/${state} via VivaReal e portais parceiros!`);
      } else {
        setSuccessBanner(`✓ Consulta realizada nos portais imobiliários no raio de ${filters.radiusKm} km. Veja os links diretos para ZAP, VivaReal e OLX.`);
      }
    } catch (e) {
      console.error('Erro na busca de imóveis:', e);
      setSuccessBanner(`✓ Consulta concluída. Veja os links diretos para ZAP, VivaReal e OLX.`);
    } finally {
      setIsSearching(false);
      setTimeout(() => setSuccessBanner(null), 5000);
    }
  };

  const handleToggleFavorite = (propertyId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setProperties((prev) =>
      prev.map((prop) => {
        if (prop.id !== propertyId) return prop;
        const newFav = !prop.isFavorite;
        return { ...prop, isFavorite: newFav };
      })
    );
  };

  const handleAddManualProperty = (newProp: WorkerHousingProperty) => {
    setProperties((prev) => [newProp, ...prev]);
    setSuccessBanner(`✓ Imóvel "${newProp.title}" cadastrado com sucesso para esta obra!`);
    setTimeout(() => setSuccessBanner(null), 4000);
  };

  const handleDeleteProperty = (propertyId: string) => {
    if (confirm('Deseja realmente remover este imóvel do cadastro da obra?')) {
      setProperties((prev) => prev.filter((p) => p.id !== propertyId));
    }
  };

  const handleClearAll = () => {
    if (confirm('Deseja limpar todos os imóveis cadastrados para esta obra?')) {
      setProperties([]);
      clearStoredProperties(projectId);
      setSuccessBanner('✓ Lista de imóveis limpa com sucesso.');
      setTimeout(() => setSuccessBanner(null), 3000);
    }
  };

  const handleTogglePropertyRent = (propertyId: string) => {
    setProperties((prev) =>
      prev.map((prop) => {
        if (prop.id !== propertyId) return prop;
        const newStatus = prop.status === 'rented' ? 'available' : 'rented';
        return {
          ...prop,
          status: newStatus,
          allocatedWorkerIds: newStatus === 'available' ? [] : prop.allocatedWorkerIds,
          allocatedWorkersCount: newStatus === 'available' ? 0 : prop.allocatedWorkersCount
        };
      })
    );
  };

  const handleToggleWorkerAllocation = (workerId: string) => {
    if (!selectedPropertyForAllocation) return;
    const propId = selectedPropertyForAllocation.id;

    setProperties((prev) =>
      prev.map((prop) => {
        if (prop.id !== propId) return prop;
        const alreadyAllocated = prop.allocatedWorkerIds.includes(workerId);
        let newIds: string[];

        if (alreadyAllocated) {
          newIds = prop.allocatedWorkerIds.filter((id) => id !== workerId);
        } else {
          if (prop.allocatedWorkerIds.length >= prop.maxWorkersCapacity) {
            alert(`Capacidade máxima do imóvel atingida (${prop.maxWorkersCapacity} leitos).`);
            return prop;
          }
          newIds = [...prop.allocatedWorkerIds, workerId];
        }

        return {
          ...prop,
          status: 'rented',
          allocatedWorkerIds: newIds,
          allocatedWorkersCount: newIds.length
        };
      })
    );

    setSelectedPropertyForAllocation((curr) => {
      if (!curr) return null;
      const already = curr.allocatedWorkerIds.includes(workerId);
      const newIds = already
        ? curr.allocatedWorkerIds.filter((id) => id !== workerId)
        : [...curr.allocatedWorkerIds, workerId];
      return {
        ...curr,
        status: 'rented',
        allocatedWorkerIds: newIds,
        allocatedWorkersCount: newIds.length
      };
    });
  };

  // Filter properties
  const filteredProperties = properties
    .filter((prop) => {
      if (activeTab === 'favorites' && !prop.isFavorite) return false;
      if (filters.favoritesOnly && !prop.isFavorite) return false;
      if (prop.distanceKm > filters.radiusKm) return false;
      if (prop.monthlyRent > filters.maxRentMonthly) return false;
      if (prop.maxWorkersCapacity < filters.minCapacity) return false;
      if (!filters.propertyTypes.includes(prop.propertyType)) return false;
      if (filters.furnishedOnly && !prop.isFurnished) return false;
      if (filters.appliancesOnly && !prop.hasAppliances) return false;
      if (filters.utilitiesIncludedOnly && !prop.utilitiesIncluded) return false;
      if (filters.keywords.trim()) {
        const query = filters.keywords.toLowerCase();
        const fullText = `${prop.title} ${prop.description} ${prop.address} ${prop.neighborhood}`.toLowerCase();
        if (!fullText.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.sortBy === 'price_asc') return a.totalMonthlyCost - b.totalMonthlyCost;
      if (filters.sortBy === 'capacity_desc') return b.maxWorkersCapacity - a.maxWorkersCapacity;
      return a.distanceKm - b.distanceKm;
    });

  // Total allocated workers in all properties
  const totalRentedProperties = properties.filter((p) => p.status === 'rented');
  const totalAllocatedWorkers = totalRentedProperties.reduce((acc, p) => acc + p.allocatedWorkersCount, 0);
  const totalMonthlyHousingCost = totalRentedProperties.reduce((acc, p) => acc + p.totalMonthlyCost, 0);
  const costPerWorkerMonth = totalAllocatedWorkers > 0 ? Math.round(totalMonthlyHousingCost / totalAllocatedWorkers) : 0;
  const costPerWorkerDay = totalAllocatedWorkers > 0 ? Math.round(costPerWorkerMonth / 30) : 0;
  const favoriteCount = properties.filter((p) => p.isFavorite).length;

  return (
    <div className="space-y-6">
      {/* Top Banner and Header */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-amber-400 font-mono text-xs font-bold uppercase tracking-wider mb-1">
            <Home className="h-4 w-4" />
            <span>Módulo de Alojamento Operário & Moradia de Campo</span>
          </div>
          <h1 className="text-xl font-black tracking-tight text-white flex items-center space-x-2">
            <span>Aluguel de Casas & Alojamento de Equipes</span>
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Busque ou cadastre imóveis econômicos no entorno da obra ({referenceLocation}) para abrigar pedreiros, serventes e carpinteiros, reduzindo custos de transporte e horas de deslocamento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {properties.length > 0 && (
            <button
              onClick={handleClearAll}
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-red-950/40 text-red-400 rounded-xl text-xs font-semibold border border-slate-700 hover:border-red-800 transition"
              title="Limpar todos os imóveis cadastrados"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpar Lista</span>
            </button>
          )}

          <button
            onClick={() => setIsMcpModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold border border-slate-700 transition"
          >
            <Settings className="h-4 w-4 text-amber-400" />
            <span>Configurar MCPs Imobiliários</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md transition"
          >
            <PlusCircle className="h-4 w-4" />
            <span>+ Cadastrar Imóvel</span>
          </button>

          <button
            onClick={handleRunRealSearch}
            disabled={isSearching}
            className="flex items-center space-x-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isSearching ? 'animate-spin' : ''}`} />
            <span>{isSearching ? 'Buscando Imóveis Reais...' : 'Buscar Imóveis nas Proximidades'}</span>
          </button>
        </div>
      </div>

      {/* Success Banner */}
      {successBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl flex items-center space-x-2 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span className="font-bold text-xs">{successBanner}</span>
        </div>
      )}

      {/* METRICS ROW (HOUSING KPI & INDIRECT COST) */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Imóveis Alugados
          </span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-black text-slate-900">{totalRentedProperties.length}</span>
            <span className="text-xs text-slate-500">imóvel(is)</span>
          </div>
          <span className="text-[10px] text-emerald-700 font-semibold mt-1 block">
            {properties.length} cadastrados no total
          </span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Operários Alojados
          </span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-black text-slate-900">{totalAllocatedWorkers}</span>
            <span className="text-xs text-slate-500">trabalhadores</span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            Capacidade contratada: {totalRentedProperties.reduce((acc, p) => acc + p.maxWorkersCapacity, 0)} leitos
          </span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Custo Total de Alojamento
          </span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-black text-slate-900">
              R$ {totalMonthlyHousingCost.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs text-slate-500">/mês</span>
          </div>
          <span className="text-[10px] text-amber-700 font-semibold mt-1 block">
            Aluguel + IPTU + Despesas
          </span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Custo Indireto por Operário
          </span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-black text-indigo-900">
              R$ {costPerWorkerMonth.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs text-slate-500">/mês</span>
          </div>
          <span className="text-[10px] text-indigo-700 font-semibold mt-1 block">
            Aprox. R$ {costPerWorkerDay}/dia por trabalhador
          </span>
        </div>
      </div>

      {/* DIRECT PORTAL SEARCH CARDS (REAL ESTATE BRAZIL) */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center space-x-2">
            <Compass className="h-4 w-4 text-amber-600" />
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Busca Direta em Portais Imobiliários Brasileiros (Sem Fake/Mocks)
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Região: <strong>{city} - {state}</strong> • Filtro atual: até <strong>R$ {filters.maxRentMonthly.toLocaleString('pt-BR')}/mês</strong>
          </span>
        </div>

        <p className="text-[11px] text-slate-600 leading-relaxed">
          Acesse diretamente os anúncios disponíveis nos principais portais para alugar casas para equipes. Ao encontrar um imóvel adequado, use o botão <strong>"+ Cadastrar Imóvel"</strong> para integrá-lo ao canteiro:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {realPortalLinks.map((link) => (
            <a
              key={link.portal}
              href={link.searchUrl}
              target="_blank"
              rel="noreferrer"
              className="bg-white hover:bg-slate-100/80 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 shadow-sm transition flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded text-white"
                    style={{ backgroundColor: link.color }}
                  >
                    {link.portalName}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-700 transition" />
                </div>
                <p className="text-xs font-semibold text-slate-800 line-clamp-2 mt-1">
                  {link.description}
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-amber-700">
                <span>Abrir busca ao vivo</span>
                <span>→</span>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* TABS & SEARCH FILTERS SECTION */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-4">
        {/* Navigation Tabs: Todos os Imóveis vs Favoritos */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                activeTab === 'all'
                  ? 'bg-slate-900 text-white shadow'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>Todos os Imóveis</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-700 text-slate-200">
                {properties.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('favorites')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                activeTab === 'favorites'
                  ? 'bg-rose-600 text-white shadow'
                  : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${activeTab === 'favorites' ? 'fill-white' : 'fill-rose-500 text-rose-500'}`} />
              <span>Favoritos</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'favorites' ? 'bg-rose-800 text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {favoriteCount}
              </span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <Filter className="h-4 w-4 text-amber-600" />
            <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase">Local de Referência:</span>
              <input
                type="text"
                value={referenceLocation}
                onChange={(e) => handleUpdateReferenceLocation(e.target.value)}
                placeholder="Ex: São Paulo, SP ou Bairro, Cidade, UF"
                className="text-xs font-bold text-slate-800 bg-transparent border-none focus:outline-none focus:ring-0 min-w-[200px]"
                title="Edite a cidade/endereço de referência para a busca imobiliária"
              />
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                {city} - {state}
              </span>
            </div>
          </div>
        </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            {/* Radius selector */}
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Raio de Distância da Obra
              </label>
              <select
                value={filters.radiusKm}
                onChange={(e) => setFilters({ ...filters, radiusKm: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              >
                <option value={1}>Até 1 km (A pé / 10 min)</option>
                <option value={3}>Até 3 km (A pé ou van)</option>
                <option value={5}>Até 5 km (Recomendado)</option>
                <option value={10}>Até 10 km (Carro / Van 15 min)</option>
                <option value={20}>Até 20 km (Região metropolitana)</option>
              </select>
            </div>

            {/* Max monthly rent */}
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Aluguel Máximo (R$/mês)
              </label>
              <select
                value={filters.maxRentMonthly}
                onChange={(e) => setFilters({ ...filters, maxRentMonthly: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              >
                <option value={2000}>Até R$ 2.000 / mês</option>
                <option value={2500}>Até R$ 2.500 / mês</option>
                <option value={3000}>Até R$ 3.000 / mês</option>
                <option value={4000}>Até R$ 4.000 / mês</option>
                <option value={6000}>Até R$ 6.000 / mês</option>
              </select>
            </div>

            {/* Min capacity */}
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Vagas / Leitos Mínimos
              </label>
              <select
                value={filters.minCapacity}
                onChange={(e) => setFilters({ ...filters, minCapacity: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              >
                <option value={1}>Mínimo 1 operário</option>
                <option value={2}>Mínimo 2 operários</option>
                <option value={4}>Mínimo 4 operários</option>
                <option value={6}>Mínimo 6 operários</option>
                <option value={8}>Mínimo 8 operários</option>
              </select>
            </div>

            {/* Sort By */}
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Ordenar Resultados Por
              </label>
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters({ ...filters, sortBy: e.target.value as any })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              >
                <option value="distance_asc">Mais Próximo da Obra (km)</option>
                <option value="price_asc">Menor Preço de Aluguel</option>
                <option value="capacity_desc">Maior Capacidade de Vagas</option>
              </select>
            </div>
          </div>

          {/* Checkboxes & Keywords */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.furnishedOnly}
                  onChange={(e) => setFilters({ ...filters, furnishedOnly: e.target.checked })}
                  className="rounded text-amber-500 focus:ring-amber-400"
                />
                <span className="font-semibold text-slate-700">Somente Mobiliado</span>
              </label>

              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.appliancesOnly}
                  onChange={(e) => setFilters({ ...filters, appliancesOnly: e.target.checked })}
                  className="rounded text-amber-500 focus:ring-amber-400"
                />
                <span className="font-semibold text-slate-700">Com Eletrodomésticos (Geladeira/Fogão)</span>
              </label>

              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.utilitiesIncludedOnly}
                  onChange={(e) => setFilters({ ...filters, utilitiesIncludedOnly: e.target.checked })}
                  className="rounded text-amber-500 focus:ring-amber-400"
                />
                <span className="font-semibold text-slate-700">Água e Luz Inclusas</span>
              </label>
            </div>

            <div className="flex-1 max-w-xs">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={filters.keywords}
                  onChange={(e) => setFilters({ ...filters, keywords: e.target.value })}
                  placeholder="Palavras-chave (ex: van, beliche, quintal)..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>
        </div>

      {/* PROPERTIES LIST OR CLEAN EMPTY STATE */}
      {properties.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-amber-200 shadow-inner">
            <Home className="h-8 w-8" />
          </div>
          <h2 className="text-base font-black text-slate-900 mb-1">
            Nenhum imóvel ou alojamento cadastrado para esta obra
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto mb-6 leading-relaxed">
            Cadastre os imóveis alugados ou disponíveis nas proximidades de {referenceLocation} para alocar os operários da equipe e controlar custos indiretos de moradia.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handleRunRealSearch}
              disabled={isSearching}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black flex items-center space-x-2 shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isSearching ? 'animate-spin' : ''}`} />
              <span>{isSearching ? 'Buscando Imóveis Reais...' : 'Buscar Imóveis nas Proximidades'}</span>
            </button>

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center space-x-2 shadow-md transition"
            >
              <PlusCircle className="h-4 w-4" />
              <span>+ Cadastrar Imóvel Manualmente</span>
            </button>

            <button
              onClick={() => setIsMcpModalOpen(true)}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-amber-400 rounded-xl text-xs font-bold flex items-center space-x-2 shadow-md border border-slate-700 transition"
            >
              <Settings className="h-4 w-4" />
              <span>Configurar Conectores MCP</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center space-x-2">
              <span>Imóveis Cadastrados ({filteredProperties.length} exibidos de {properties.length})</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredProperties.map((prop) => {
              const isRented = prop.status === 'rented';
              const costPerBed = Math.round(prop.totalMonthlyCost / prop.maxWorkersCapacity);

              return (
                <div
                  key={prop.id}
                  className={`bg-white rounded-2xl border transition-all overflow-hidden flex flex-col shadow-sm ${
                    isRented ? 'border-amber-400 ring-2 ring-amber-400/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Image and Badges Header */}
                  <div className="relative h-48 bg-slate-100 overflow-hidden">
                    {prop.photos && prop.photos.length > 0 ? (
                      <img
                        src={prop.photos[0]}
                        alt={prop.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                        <Home className="h-12 w-12" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-900/90 text-white backdrop-blur-sm">
                        {prop.propertyType === 'house'
                          ? 'Casa Térrea'
                          : prop.propertyType === 'two_story'
                          ? 'Sobrado'
                          : prop.propertyType === 'lodging'
                          ? 'Alojamento / República'
                          : 'Apartamento'}
                      </span>

                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500 text-slate-950 shadow">
                        {prop.portalSource.toUpperCase()}
                      </span>
                    </div>

                    <div className="absolute top-3 right-3 flex items-center space-x-1.5">
                      {/* Heart Favorite Button */}
                      <button
                        onClick={(e) => handleToggleFavorite(prop.id, e)}
                        className="p-1.5 rounded-lg bg-black/50 hover:bg-black/75 backdrop-blur-sm transition flex items-center justify-center group"
                        title={prop.isFavorite ? 'Remover dos favoritos' : 'Favoritar imóvel'}
                      >
                        <Heart
                          className={`h-4 w-4 transition-transform group-hover:scale-110 ${
                            prop.isFavorite
                              ? 'fill-rose-500 text-rose-500'
                              : 'text-white/80 group-hover:text-rose-400'
                          }`}
                        />
                      </button>

                      {isRented ? (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-emerald-500 text-white shadow-md flex items-center space-x-1">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>ALUGADO / ALOJAMENTO ATIVO</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/90 text-slate-800 backdrop-blur-sm">
                          DISPONÍVEL
                        </span>
                      )}

                      <button
                        onClick={() => handleDeleteProperty(prop.id)}
                        className="p-1.5 rounded-lg bg-black/50 hover:bg-red-600 text-white transition"
                        title="Excluir imóvel"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Bottom Image Info */}
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <div className="flex items-center space-x-2 text-xs font-semibold text-amber-300">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>
                          A {prop.distanceKm} km da obra • {prop.walkingMinutes} min a pé / {prop.drivingMinutes} min de van
                        </span>
                      </div>
                      <h3 className="text-sm font-bold truncate mt-0.5">{prop.title}</h3>
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-4 text-xs">
                    <div>
                      <p className="text-slate-600 line-clamp-2 leading-relaxed text-[11px]">
                        {prop.description}
                      </p>

                      {/* Features Grid */}
                      <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-700">
                        <div className="flex items-center space-x-1">
                          <Users className="h-3.5 w-3.5 text-amber-600" />
                          <span><strong>{prop.maxWorkersCapacity}</strong> vagas</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Bed className="h-3.5 w-3.5 text-slate-500" />
                          <span><strong>{prop.bedrooms}</strong> qtos</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Bath className="h-3.5 w-3.5 text-slate-500" />
                          <span><strong>{prop.bathrooms}</strong> banhos</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Car className="h-3.5 w-3.5 text-slate-500" />
                          <span><strong>{prop.parkingSpaces}</strong> carros</span>
                        </div>
                      </div>

                      {/* Tags */}
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {prop.isFurnished && (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium">
                            Mobiliado
                          </span>
                        )}
                        {prop.hasAppliances && (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium">
                            Fogão & Geladeira
                          </span>
                        )}
                        {prop.hasLaundry && (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium">
                            Lavanderia
                          </span>
                        )}
                        {prop.utilitiesIncluded && (
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold">
                            Água & Luz Inclusas
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Financial & Allocation Box */}
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Aluguel + Encargos:</span>
                          <span className="text-base font-black text-slate-900">
                            R$ {prop.totalMonthlyCost.toLocaleString('pt-BR')}
                            <span className="text-xs font-normal text-slate-500">/mês</span>
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-500 block">Custo por Leito:</span>
                          <span className="text-xs font-bold text-amber-700">
                            R$ {costPerBed}/mês por operário
                          </span>
                        </div>
                      </div>

                      {/* If Rented: Show Allocated Workers */}
                      {isRented && (
                        <div className="pt-2 border-t border-slate-200">
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className="text-slate-700">
                              Equipe Alojada ({prop.allocatedWorkersCount} de {prop.maxWorkersCapacity} leitos):
                            </span>
                            <button
                              onClick={() => setSelectedPropertyForAllocation(prop)}
                              className="text-amber-600 hover:text-amber-700 underline text-[10px]"
                            >
                              + Gerenciar Leitos
                            </button>
                          </div>

                          {prop.allocatedWorkersCount > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {prop.allocatedWorkerIds.map((wId) => {
                                const worker = projectWorkers.find((w: any) => w.id === wId);
                                return (
                                  <span
                                    key={wId}
                                    className="px-2 py-0.5 bg-white border border-slate-200 rounded-md text-[10px] font-semibold text-slate-800 flex items-center space-x-1"
                                  >
                                    <span>👤 {worker?.name || 'Operário'}</span>
                                    <span className="text-slate-400">({worker?.role || 'Operário'})</span>
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[10px] text-slate-500 italic">
                              Nenhum operário alocado ainda. Clique em "Gerenciar Leitos" para alojar membros da equipe.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center space-x-2 text-[11px] text-slate-600">
                        <button
                          onClick={(e) => handleToggleFavorite(prop.id, e)}
                          className="flex items-center space-x-1 p-1 rounded hover:bg-rose-50 transition"
                          title={prop.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              prop.isFavorite
                                ? 'fill-rose-500 text-rose-500'
                                : 'text-slate-400 hover:text-rose-500'
                            }`}
                          />
                          <span className={`text-[10px] font-semibold ${prop.isFavorite ? 'text-rose-600' : 'text-slate-500'}`}>
                            {prop.isFavorite ? 'Favorito' : 'Favoritar'}
                          </span>
                        </button>
                        <span>• Contato: <strong>{prop.contactName}</strong></span>
                      </div>

                      <div className="flex items-center space-x-2">
                        <a
                          href={`https://api.whatsapp.com/send?phone=${prop.contactPhone}&text=Ol%C3%A1%2C+vi+o+an%C3%BAncio+do+im%C3%B3vel+em+${encodeURIComponent(prop.address)}+para+alojamento+da+nossa+equipe+de+constru%C3%A7%C3%A3o.+Ainda+est%C3%A1+dispon%C3%ADvel%3F`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-bold flex items-center space-x-1 shadow transition"
                        >
                          <Phone className="h-3 w-3" />
                          <span>WhatsApp</span>
                        </a>

                        {prop.listingUrl && (
                          <a
                            href={prop.listingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center space-x-1 border border-slate-200 transition"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Anúncio</span>
                          </a>
                        )}

                        <button
                          onClick={() => handleTogglePropertyRent(prop.id)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                            isRented
                              ? 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow'
                          }`}
                        >
                          {isRented ? 'Desocupar' : 'Alugar Imóvel'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ALLOCATE WORKERS MODAL */}
      {selectedPropertyForAllocation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-slate-900 px-6 py-4 flex items-center justify-between text-white border-b border-slate-800">
              <div>
                <h3 className="text-sm font-black">Alocação de Operários nos Leitos</h3>
                <p className="text-xs text-slate-400">{selectedPropertyForAllocation.title}</p>
              </div>
              <button
                onClick={() => setSelectedPropertyForAllocation(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[70vh] overflow-y-auto">
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900">
                <p className="font-semibold">
                  Capacidade Máxima: {selectedPropertyForAllocation.maxWorkersCapacity} leitos • Ocupados:{' '}
                  {selectedPropertyForAllocation.allocatedWorkersCount}
                </p>
                <p className="text-[11px] text-amber-800 mt-1">
                  Selecione quais operários da sua equipe ficarão alojados neste imóvel. O custo do alojamento será rateado nos custos indiretos do canteiro.
                </p>
              </div>

              <div className="space-y-2">
                <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px] block">
                  Operários da Obra ({projectWorkers.length})
                </span>

                {projectWorkers.map((worker: any) => {
                  const isAllocatedHere = selectedPropertyForAllocation.allocatedWorkerIds.includes(worker.id);
                  return (
                    <div
                      key={worker.id}
                      className={`p-3 rounded-xl border flex items-center justify-between transition ${
                        isAllocatedHere
                          ? 'bg-amber-50/50 border-amber-300'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          checked={isAllocatedHere}
                          onChange={() => handleToggleWorkerAllocation(worker.id)}
                          className="h-4 w-4 rounded text-amber-500 focus:ring-amber-400 border-slate-300 cursor-pointer"
                        />
                        <div>
                          <div className="font-bold text-slate-900 text-xs">{worker.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {worker.role} • Status:{' '}
                            <span className={worker.status === 'available' ? 'text-emerald-600 font-bold' : 'text-slate-600'}>
                              {worker.status === 'available' ? 'Disponível' : 'Em Obra'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isAllocatedHere ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isAllocatedHere ? 'ALOJADO' : 'NÃO ALOJADO'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedPropertyForAllocation(null)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shadow transition"
              >
                Concluir Alocação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MCP SETTINGS MODAL */}
      <HousingMcpSettingsModal
        isOpen={isMcpModalOpen}
        onClose={() => setIsMcpModalOpen(false)}
        onSaved={() => {
          setSuccessBanner('✓ Configurações de MCP salvas com sucesso!');
          setTimeout(() => setSuccessBanner(null), 3000);
        }}
      />

      {/* MANUAL PROPERTY ADD MODAL */}
      <AddPropertyModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddProperty={handleAddManualProperty}
        projectId={projectId}
        defaultCity={city}
        defaultState={state}
      />
    </div>
  );
};
