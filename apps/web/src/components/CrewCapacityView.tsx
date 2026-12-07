import React, { useState, useEffect } from 'react';
import {
  Users,
  UserCheck,
  UserPlus,
  ArrowRight,
  Briefcase,
  Search,
  Clock,
  Check,
  Home
} from 'lucide-react';
import { ProjectSummary } from './ProjectListView';

export interface WorkerMember {
  id: string;
  name: string;
  role: string;
  status: 'available' | 'allocated'; // 'available' = Parado / Disponível, 'allocated' = Em Obra
}

export interface CrewCapacityViewProps {
  project?: ProjectSummary | null;
  compact?: boolean;
  onViewFullCrew?: () => void;
  onNavigateToHousing?: () => void;
}

export const CrewCapacityView: React.FC<CrewCapacityViewProps> = ({
  project,
  compact = false,
  onViewFullCrew,
  onNavigateToHousing
}) => {
  const projectId = project?.id || 'proj-default';
  const storageKey = `buildtrack_crew_${projectId}`;

  const defaultWorkers: WorkerMember[] = [
    { id: `${projectId}-w1`, name: 'José Carlos da Silva', role: 'Pedreiro', status: 'available' },
    { id: `${projectId}-w2`, name: 'Marcos Vinícius Souza', role: 'Eletricista', status: 'available' },
    { id: `${projectId}-w3`, name: 'Carlos Eduardo Oliveira', role: 'Servente', status: 'available' },
    { id: `${projectId}-w4`, name: 'Roberto Mendes', role: 'Pintor', status: 'available' },
    { id: `${projectId}-w5`, name: 'Valdir Rodrigues', role: 'Encanador / Hidráulica', status: 'available' },
    { id: `${projectId}-w6`, name: 'Antônio Marcos Ferreira', role: 'Carpinteiro', status: 'allocated' },
    { id: `${projectId}-w7`, name: 'Paulo Henrique Santos', role: 'Armador de Ferragem', status: 'allocated' },
    { id: `${projectId}-w8`, name: 'Sebastião Lima', role: 'Pedreiro', status: 'allocated' },
    { id: `${projectId}-w9`, name: 'Lucas Alves Pereira', role: 'Servente', status: 'allocated' },
    { id: `${projectId}-w10`, name: 'André Felipe Santos', role: 'Mestre de Obras', status: 'allocated' }
  ];

  const [workers, setWorkers] = useState<WorkerMember[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return defaultWorkers;
  });

  const [filterStatus, setFilterStatus] = useState<'all' | 'available' | 'allocated'>('available');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerRole, setNewWorkerRole] = useState('Pedreiro');
  const [newWorkerStatus, setNewWorkerStatus] = useState<'available' | 'allocated'>('available');

  // Persist workers on update
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(workers));
    } catch {
      // ignore
    }
  }, [workers, storageKey]);

  const toggleWorkerStatus = (id: string) => {
    setWorkers((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, status: w.status === 'available' ? 'allocated' : 'available' }
          : w
      )
    );
  };

  const handleAddWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkerName.trim()) return;

    const newWorker: WorkerMember = {
      id: `${projectId}-w-${Date.now()}`,
      name: newWorkerName.trim(),
      role: newWorkerRole.trim(),
      status: newWorkerStatus
    };

    setWorkers((prev) => [newWorker, ...prev]);
    setNewWorkerName('');
    setShowAddModal(false);
  };

  const availableWorkers = workers.filter((w) => w.status === 'available');
  const allocatedWorkers = workers.filter((w) => w.status === 'allocated');

  const filteredWorkers = workers
    .filter((w) => {
      const matchesStatus = filterStatus === 'all' || w.status === filterStatus;
      const matchesSearch =
        w.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        w.role.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => {
      if (filterStatus === 'all') {
        if (a.status === 'available' && b.status !== 'available') return -1;
        if (a.status !== 'available' && b.status === 'available') return 1;
      }
      return 0;
    });

  // COMPACT MODE FOR PROJECT OVERVIEW
  if (compact) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col justify-between space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Equipe & Profissionais</h3>
              <p className="text-[11px] text-slate-400">Disponibilidade e alocação</p>
            </div>
          </div>

          {onViewFullCrew && (
            <button
              onClick={onViewFullCrew}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-800 hover:underline flex items-center space-x-1"
            >
              <span>Ver equipe completa</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Highlight Banner: Profissionais Parados / Disponíveis */}
        <div className="p-3 bg-emerald-50/80 border border-emerald-200/80 rounded-xl flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-emerald-500 text-white rounded-lg">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="text-xs font-black text-emerald-950 block">
                {availableWorkers.length} {availableWorkers.length === 1 ? 'profissional parado' : 'profissionais parados'}
              </span>
              <span className="text-[11px] text-emerald-800">
                Disponíveis para começar a trabalhar imediatamente
              </span>
            </div>
          </div>
          <span className="px-2.5 py-1 bg-emerald-600 text-white font-black text-xs rounded-lg shadow-2xs">
            {availableWorkers.length} livres
          </span>
        </div>

        {/* Lists Container: Disponíveis above, Alocados below */}
        <div className="space-y-4 flex-1">
          {/* Section 1: Disponíveis / Parados */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
              <span className="flex items-center space-x-1.5 text-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Disponíveis para Início Imediato ({availableWorkers.length})</span>
              </span>
            </div>

            {availableWorkers.length > 0 ? (
              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                {availableWorkers.map((w) => (
                  <div
                    key={w.id}
                    className="p-2 bg-emerald-50/40 hover:bg-emerald-50/80 rounded-lg border border-emerald-200/70 flex items-center justify-between text-xs transition"
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <span className="font-bold text-slate-800 truncate">{w.name}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600 font-medium">{w.role}</span>
                    </div>

                    <button
                      onClick={() => toggleWorkerStatus(w.id)}
                      className="flex-shrink-0 ml-2 px-2 py-1 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 rounded text-[10px] font-bold transition shadow-2xs"
                      title="Alocar na obra"
                    >
                      Alocar na Obra
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center text-xs text-slate-500">
                Todos os profissionais estão alocados em obras no momento.
              </div>
            )}
          </div>

          {/* Section 2: Alocados na Obra (Abaixo dos Disponíveis) */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
              <span className="flex items-center space-x-1.5 text-blue-800">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span>Alocados Atualmente na Obra ({allocatedWorkers.length})</span>
              </span>
            </div>

            {allocatedWorkers.length > 0 ? (
              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                {allocatedWorkers.map((w) => (
                  <div
                    key={w.id}
                    className="p-2 bg-slate-50 hover:bg-slate-100/80 rounded-lg border border-slate-200 flex items-center justify-between text-xs transition"
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <span className="font-bold text-slate-800 truncate">{w.name}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600 font-medium">{w.role}</span>
                    </div>

                    <button
                      onClick={() => toggleWorkerStatus(w.id)}
                      className="flex-shrink-0 ml-2 px-2 py-1 bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 rounded text-[10px] font-semibold transition shadow-2xs"
                      title="Liberar para status disponível"
                    >
                      Liberar (Disponível)
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center text-xs text-slate-500">
                Nenhum profissional alocado no momento.
              </div>
            )}
          </div>
        </div>

        {/* Footer info: Total Workers Count */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center space-x-1">
            <Briefcase className="h-3.5 w-3.5 text-slate-400" />
            <span>Alocados: <strong>{allocatedWorkers.length}</strong> • Livres: <strong>{availableWorkers.length}</strong></span>
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            Total: {workers.length} cadastrados
          </span>
        </div>
      </div>
    );
  }

  // FULL DEDICATED VIEW (activeTab === 'crews')
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-slate-800">Equipe & Gestão de Profissionais</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              {availableWorkers.length} Disponíveis
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Foco simplificado nos profissionais parados para mobilização imediata, sem burocracias.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {onNavigateToHousing && (
            <button
              onClick={onNavigateToHousing}
              className="flex items-center space-x-2 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shadow-sm transition"
            >
              <Home className="h-4 w-4" />
              <span>Alojamento da Equipe</span>
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
          >
            <UserPlus className="h-4 w-4" />
            <span>Cadastrar Profissional</span>
          </button>
        </div>
      </div>

      {/* Metric Cards - Quick overview of crew availability */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => setFilterStatus('available')}
          className={`cursor-pointer p-4 rounded-xl border transition ${
            filterStatus === 'available'
              ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
              Parados / Disponíveis
            </span>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-black text-emerald-700">
            {availableWorkers.length}
          </div>
          <span className="text-[11px] text-emerald-800/80 font-medium mt-1 block">
            Prontos para começar a trabalhar imediatamente
          </span>
        </div>

        <div
          onClick={() => setFilterStatus('allocated')}
          className={`cursor-pointer p-4 rounded-xl border transition ${
            filterStatus === 'allocated'
              ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
              Em Obra / Alocados
            </span>
            <Briefcase className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 text-3xl font-black text-blue-700">
            {allocatedWorkers.length}
          </div>
          <span className="text-[11px] text-blue-800/80 font-medium mt-1 block">
            Trabalhando ativamente nas frentes de serviço
          </span>
        </div>

        <div
          onClick={() => setFilterStatus('all')}
          className={`cursor-pointer p-4 rounded-xl border transition ${
            filterStatus === 'all'
              ? 'bg-slate-100 border-slate-400 ring-2 ring-slate-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              Total da Equipe
            </span>
            <Users className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 text-3xl font-black text-slate-800">
            {workers.length}
          </div>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">
            Profissionais cadastrados no sistema
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setFilterStatus('available')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              filterStatus === 'available'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Disponíveis ({availableWorkers.length})
          </button>
          <button
            onClick={() => setFilterStatus('allocated')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              filterStatus === 'allocated'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Em Obra ({allocatedWorkers.length})
          </button>
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              filterStatus === 'all'
                ? 'bg-slate-800 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todos ({workers.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome ou função..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
          />
        </div>
      </div>

      {/* Workers Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredWorkers.map((w) => {
          const isAvailable = w.status === 'available';
          return (
            <div
              key={w.id}
              className={`p-4 rounded-xl border transition-all flex flex-col justify-between space-y-3 ${
                isAvailable
                  ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300 hover:shadow-xs'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{w.name}</h4>
                  <span className="inline-block mt-0.5 text-xs font-semibold text-slate-600">
                    {w.role}
                  </span>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    isAvailable
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-blue-100 text-blue-800 border border-blue-200'
                  }`}
                >
                  {isAvailable ? 'Disponível / Parado' : 'Em Obra'}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 flex items-center">
                  <Clock className="h-3 w-3 mr-1" />
                  {isAvailable ? 'Pronto para início' : 'Ativo no canteiro'}
                </span>

                <button
                  onClick={() => toggleWorkerStatus(w.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-2xs ${
                    isAvailable
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {isAvailable ? 'Alocar na Obra' : 'Liberar (Disponível)'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredWorkers.length === 0 && (
        <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 space-y-2">
          <Users className="h-8 w-8 text-slate-400 mx-auto" />
          <h4 className="text-sm font-bold text-slate-700">Nenhum profissional encontrado</h4>
          <p className="text-xs text-slate-400">
            Tente mudar o filtro de status ou o termo da busca.
          </p>
        </div>
      )}

      {/* Add Worker Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                <UserPlus className="h-5 w-5 text-emerald-600" />
                <span>Cadastrar Profissional</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddWorker} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  value={newWorkerName}
                  onChange={(e) => setNewWorkerName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Função / Cargo
                </label>
                <select
                  value={newWorkerRole}
                  onChange={(e) => setNewWorkerRole(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                >
                  <option value="Pedreiro">Pedreiro</option>
                  <option value="Servente">Servente</option>
                  <option value="Carpinteiro">Carpinteiro</option>
                  <option value="Armador de Ferragem">Armador de Ferragem</option>
                  <option value="Eletricista">Eletricista</option>
                  <option value="Encanador / Hidráulica">Encanador / Hidráulica</option>
                  <option value="Pintor">Pintor</option>
                  <option value="Gesseiro">Gesseiro</option>
                  <option value="Mestre de Obras">Mestre de Obras</option>
                  <option value="Ajudante Geral">Ajudante Geral</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Status Inicial
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewWorkerStatus('available')}
                    className={`p-2.5 rounded-lg border text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
                      newWorkerStatus === 'available'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Check className={`h-3.5 w-3.5 ${newWorkerStatus === 'available' ? 'opacity-100 text-emerald-600' : 'opacity-0'}`} />
                    <span>Disponível / Parado</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewWorkerStatus('allocated')}
                    className={`p-2.5 rounded-lg border text-xs font-bold transition flex items-center justify-center space-x-1.5 ${
                      newWorkerStatus === 'allocated'
                        ? 'bg-blue-50 border-blue-500 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Check className={`h-3.5 w-3.5 ${newWorkerStatus === 'allocated' ? 'opacity-100 text-blue-600' : 'opacity-0'}`} />
                    <span>Alocado na Obra</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm"
                >
                  Salvar Profissional
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
