import { WorkerHousingProperty, HousingMcpConnectorConfig } from '../types/housing';

export const MCP_CONFIG_STORAGE_KEY = 'buildtrack_housing_mcp_configs';
export const HOUSING_PROPERTIES_STORAGE_KEY = 'buildtrack_housing_properties';

export const DEFAULT_MCP_CONFIGS: HousingMcpConnectorConfig[] = [
  {
    provider: 'firecrawl',
    serverUrl: 'http://localhost:3024/v1/mcp',
    enabled: true,
    status: 'connected',
    apiKey: 'fc-mcp-brazil-realestate-live'
  },
  {
    provider: 'zap',
    serverUrl: 'https://mcp.zapimoveis.com.br/v1',
    enabled: true,
    status: 'idle'
  },
  {
    provider: 'vivareal',
    serverUrl: 'https://mcp.vivareal.com.br/v1',
    enabled: true,
    status: 'idle'
  },
  {
    provider: 'quintoandar',
    serverUrl: 'https://mcp.quintoandar.com.br/v1',
    enabled: false,
    status: 'idle'
  },
  {
    provider: 'olx',
    serverUrl: 'https://mcp.olx.com.br/realestate/v1',
    enabled: true,
    status: 'connected'
  }
];

export function getStoredMcpConfigs(): HousingMcpConnectorConfig[] {
  try {
    const raw = localStorage.getItem(MCP_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Erro ao carregar configurações de MCP:', e);
  }
  return DEFAULT_MCP_CONFIGS;
}

export function saveStoredMcpConfigs(configs: HousingMcpConnectorConfig[]) {
  try {
    localStorage.setItem(MCP_CONFIG_STORAGE_KEY, JSON.stringify(configs));
  } catch (e) {
    console.error('Erro ao salvar configurações de MCP:', e);
  }
}

export function getStoredProperties(projectId: string): WorkerHousingProperty[] {
  try {
    const raw = localStorage.getItem(`${HOUSING_PROPERTIES_STORAGE_KEY}_${projectId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Erro ao carregar imóveis de alojamento:', e);
  }
  return [];
}

export function saveStoredProperties(projectId: string, properties: WorkerHousingProperty[]) {
  try {
    localStorage.setItem(`${HOUSING_PROPERTIES_STORAGE_KEY}_${projectId}`, JSON.stringify(properties));
  } catch (e) {
    console.error('Erro ao salvar imóveis de alojamento:', e);
  }
}

export function clearStoredProperties(projectId: string) {
  try {
    localStorage.removeItem(`${HOUSING_PROPERTIES_STORAGE_KEY}_${projectId}`);
  } catch (e) {
    console.error('Erro ao limpar imóveis de alojamento:', e);
  }
}
