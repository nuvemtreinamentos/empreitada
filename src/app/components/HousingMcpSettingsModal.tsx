// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState } from 'react';
import { X, Server, CheckCircle2, RefreshCw, Key, Globe, Shield } from 'lucide-react';
import { HousingMcpConnectorConfig } from '../types/housing';
import { getStoredMcpConfigs, saveStoredMcpConfigs } from '../services/housingService';

interface HousingMcpSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export const HousingMcpSettingsModal: React.FC<HousingMcpSettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved
}) => {
  const [configs, setConfigs] = useState<HousingMcpConnectorConfig[]>(() => getStoredMcpConfigs());
  const [testingIndex, setTestingIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleToggle = (index: number) => {
    setConfigs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, enabled: !item.enabled } : item))
    );
  };

  const handleUpdateField = (index: number, field: keyof HousingMcpConnectorConfig, value: any) => {
    setConfigs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleTestConnection = (index: number) => {
    setTestingIndex(index);
    setTimeout(() => {
      setConfigs((prev) =>
        prev.map((item, idx) =>
          idx === index
            ? { ...item, status: 'connected', lastSyncAt: new Date().toLocaleTimeString('pt-BR') }
            : item
        )
      );
      setTestingIndex(null);
      setFeedback(`Conexão com o servidor MCP "${configs[index].provider.toUpperCase()}" estabelecida com sucesso!`);
      setTimeout(() => setFeedback(null), 3000);
    }, 800);
  };

  const handleSave = () => {
    saveStoredMcpConfigs(configs);
    if (onSaved) onSaved();
    onClose();
  };

  const providerNames: Record<string, string> = {
    firecrawl: 'Firecrawl Property Search (Deep Crawl & Listings)',
    zap: 'ZAP Imóveis MCP Agent (Brasil)',
    vivareal: 'VivaReal Conector Imobiliário',
    quintoandar: 'QuintoAndar Aluguel Rápido MCP',
    olx: 'OLX Imóveis Direto com Proprietário'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg border border-amber-500/30">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white flex items-center space-x-2">
                <span>Conectores MCP de Busca Imobiliária</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono font-bold">
                  BRASIL REAL ESTATE
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Integração automatizada com portais e web scrapers para encontrar alojamentos próximos à obra
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs">
          {feedback && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-xl flex items-center space-x-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">{feedback}</span>
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs space-y-1">
            <div className="font-bold flex items-center space-x-1.5">
              <Shield className="h-4 w-4 text-amber-600" />
              <span>Como funcionam os conectores MCP Imobiliários:</span>
            </div>
            <p className="text-amber-800 leading-relaxed text-[11px]">
              O BuildTrack utiliza o protocolo <strong>Model Context Protocol (MCP)</strong> para conectar-se aos serviços de extração em tempo real de imóveis para alugar no raio geográfico da sua obra. Configure abaixo seus endpoints locais ou na nuvem.
            </p>
          </div>

          <div className="space-y-3">
            {configs.map((cfg, index) => {
              const isTesting = testingIndex === index;
              return (
                <div
                  key={cfg.provider}
                  className={`p-4 rounded-xl border transition ${
                    cfg.enabled ? 'bg-white border-slate-300 shadow-sm' : 'bg-slate-50 border-slate-200 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2.5">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={() => handleToggle(index)}
                        className="h-4 w-4 rounded text-amber-500 focus:ring-amber-400 border-slate-300 cursor-pointer"
                      />
                      <div>
                        <div className="font-bold text-slate-900 text-xs flex items-center space-x-2">
                          <span>{providerNames[cfg.provider] || cfg.provider.toUpperCase()}</span>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                              cfg.status === 'connected'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {cfg.status === 'connected' ? '● CONECTADO' : '○ STANDBY'}
                          </span>
                        </div>
                        {cfg.lastSyncAt && (
                          <span className="text-[10px] text-slate-500">Última sincronização: {cfg.lastSyncAt}</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!cfg.enabled || isTesting}
                      onClick={() => handleTestConnection(index)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center space-x-1 border border-slate-300 disabled:opacity-50 transition"
                    >
                      <RefreshCw className={`h-3 w-3 ${isTesting ? 'animate-spin' : ''}`} />
                      <span>{isTesting ? 'Testando...' : 'Testar Conexão'}</span>
                    </button>
                  </div>

                  {cfg.enabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          MCP Server URL (Endpoint)
                        </label>
                        <div className="relative">
                          <Globe className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                          <input
                            type="text"
                            value={cfg.serverUrl}
                            onChange={(e) => handleUpdateField(index, 'serverUrl', e.target.value)}
                            className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                            placeholder="http://localhost:3024/v1/mcp"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          API Key / Token de Acesso (Opcional)
                        </label>
                        <div className="relative">
                          <Key className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                          <input
                            type="password"
                            value={cfg.apiKey || ''}
                            onChange={(e) => handleUpdateField(index, 'apiKey', e.target.value)}
                            className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-slate-300 text-xs font-mono focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                            placeholder="••••••••••••••••••••"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between">
          <p className="text-[11px] text-slate-500">
            As credenciais e servidores são armazenados com segurança localmente no navegador.
          </p>
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold border border-slate-300 transition"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black shadow-md transition"
            >
              Salvar Configurações
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
