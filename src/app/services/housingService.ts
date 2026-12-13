// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import { WorkerHousingProperty, HousingMcpConnectorConfig, HousingSearchFilters } from '../types/housing';
import { getApiUrl } from './apiClient';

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

/**
 * Filter out any legacy mock/fictive property (e.g., Unsplash images, mock IDs, placeholder texts)
 */
function isMockProperty(prop: any): boolean {
  if (!prop || typeof prop !== 'object') return true;

  // Check ID patterns
  if (typeof prop.id === 'string' && (prop.id.includes('prop-proj-1-') || prop.id.includes('prop-default-') || prop.id.endsWith('-1') || prop.id.endsWith('-2') || prop.id.endsWith('-3') || prop.id.endsWith('-4'))) {
    if (prop.portalSource !== 'manual' && prop.photos?.[0]?.includes('unsplash.com')) {
      return true;
    }
  }

  // Check Unsplash photos
  if (Array.isArray(prop.photos)) {
    for (const photo of prop.photos) {
      if (typeof photo === 'string' && photo.includes('images.unsplash.com')) {
        return true;
      }
    }
  }

  // Check mock listing URLs
  if (typeof prop.listingUrl === 'string') {
    if (
      prop.listingUrl.includes('aluguel-casa-3-quartos-campinas-alvorada') ||
      prop.listingUrl.includes('sobrado-aluguel-industrial-campinas') ||
      prop.listingUrl.includes('aluguel-alojamento-equipe-construcao') ||
      prop.listingUrl.includes('casa-terrea-2-quartos-campinas')
    ) {
      return true;
    }
  }

  return false;
}

export function getStoredProperties(projectId: string): WorkerHousingProperty[] {
  const storageKey = `${HOUSING_PROPERTIES_STORAGE_KEY}_${projectId}`;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Purge any mock/fictive property
        const cleanList = parsed.filter((p) => !isMockProperty(p));
        if (cleanList.length !== parsed.length) {
          // Update storage with only verified non-mock items
          localStorage.setItem(storageKey, JSON.stringify(cleanList));
        }
        return cleanList;
      }
    }
  } catch (e) {
    console.warn('Erro ao carregar imóveis de alojamento:', e);
  }
  return [];
}

export function saveStoredProperties(projectId: string, properties: WorkerHousingProperty[]) {
  const cleanList = properties.filter((p) => !isMockProperty(p));
  try {
    localStorage.setItem(`${HOUSING_PROPERTIES_STORAGE_KEY}_${projectId}`, JSON.stringify(cleanList));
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

export const BRAZILIAN_UF_LIST = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]);

/**
 * Robust extraction of city and state from Brazilian project locations
 * e.g., "Rua Herbert Frazer, 963, Campinas, SP" -> { city: "Campinas", state: "SP" }
 * e.g., "Av. Paulista, 1000, Bela Vista, São Paulo, SP" -> { city: "São Paulo", state: "SP" }
 * e.g., "Campinas, SP" -> { city: "Campinas", state: "SP" }
 */
export function extractCityAndState(location?: string | null): { city: string; state: string } {
  if (!location || typeof location !== 'string' || !location.trim()) {
    return { city: '', state: '' };
  }

  // Handle hyphen/slash formats like "Campinas - SP" or "Campinas/SP"
  const dashMatch = location.match(/(.+?)\s*[-/]\s*([A-Za-z]{2})\s*$/);
  if (dashMatch) {
    const rawUf = dashMatch[2].toUpperCase();
    if (BRAZILIAN_UF_LIST.has(rawUf)) {
      const remainingParts = dashMatch[1].split(',').map((p) => p.trim()).filter(Boolean);
      const cityCandidate = remainingParts.length > 0 ? remainingParts[remainingParts.length - 1] : '';
      return { city: cityCandidate, state: rawUf };
    }
  }

  const parts = location.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    return { city: '', state: '' };
  }
  if (parts.length === 1) {
    return { city: parts[0], state: '' };
  }

  const lastToken = parts[parts.length - 1].toUpperCase();
  if (BRAZILIAN_UF_LIST.has(lastToken)) {
    const penultimate = parts[parts.length - 2];
    return { city: penultimate || '', state: lastToken };
  }

  return { city: parts[parts.length - 1], state: '' };
}

/**
 * Generate real search queries and direct links to Brazilian real estate portals
 */
export interface RealPortalSearchLink {
  portal: 'zap' | 'vivareal' | 'olx' | 'quintoandar';
  portalName: string;
  searchUrl: string;
  description: string;
  color: string;
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function generateRealPortalSearchLinks(
  city: string,
  state: string,
  neighborhood: string,
  filters: HousingSearchFilters
): RealPortalSearchLink[] {
  if (!city.trim() || !BRAZILIAN_UF_LIST.has(state.toUpperCase().trim())) return [];
  const safeCity = slugify(city);
  const safeState = state.toLowerCase().trim();
  const safeBairro = neighborhood ? slugify(neighborhood) : '';
  const maxPrice = filters.maxRentMonthly || 3500;
  const bedrooms = filters.minCapacity >= 6 ? 3 : 2;

  // Real ZAP Imóveis URL
  const zapPath = safeBairro
    ? `${safeState}+${safeCity}+${safeBairro}`
    : `${safeState}+${safeCity}`;
  const zapUrl = `https://www.zapimoveis.com.br/aluguel/casas/${zapPath}/?precoMaximo=${maxPrice}&quartos=${bedrooms}`;

  // Real VivaReal URL
  const vivaRealUrl = `https://www.vivareal.com.br/aluguel/${safeState}/${safeCity}/casa_residencial/?preco-ate=${maxPrice}&quartos=${bedrooms}`;

  // Real OLX URL - valid regional and statewide rental URLs
  const olxUrl = safeCity === 'campinas' && safeState === 'sp'
    ? `https://sp.olx.com.br/regiao-de-campinas/campinas/imoveis/aluguel/casas?pe=${maxPrice}`
    : `https://${safeState}.olx.com.br/imoveis/aluguel/casas?pe=${maxPrice}&q=${encodeURIComponent(city || 'alojamento')}`;

  // Real QuintoAndar URL
  const quintoAndarUrl = `https://www.quintoandar.com.br/alugar/imovel/${safeCity}-${safeState}-brasil/casa?max_price=${maxPrice}`;

  return [
    {
      portal: 'zap',
      portalName: 'ZAP Imóveis',
      searchUrl: zapUrl,
      description: `Casas para alugar em ${city}/${state} até R$ ${maxPrice.toLocaleString('pt-BR')}/mês`,
      color: '#ff6200'
    },
    {
      portal: 'vivareal',
      portalName: 'VivaReal',
      searchUrl: vivaRealUrl,
      description: `Casas residenciais com ${bedrooms}+ quartos próximas ao canteiro`,
      color: '#1a56f0'
    },
    {
      portal: 'olx',
      portalName: 'OLX Imóveis',
      searchUrl: olxUrl,
      description: `Aluguel direto com proprietários na região de ${city}`,
      color: '#6e0ad6'
    },
    {
      portal: 'quintoandar',
      portalName: 'QuintoAndar',
      searchUrl: quintoAndarUrl,
      description: `Aluguel rápido sem fiador na cidade da obra`,
      color: '#0083ca'
    }
  ];
}

/**
 * Fetch real housing properties from the ASP.NET Core backend API (/api/housing/search)
 */
export async function searchRealHousingProperties(params: {
  city: string;
  state: string;
  address?: string;
  radiusKm: number;
  maxRent: number;
  minCapacity: number;
  propertyTypes?: string[];
  keywords?: string;
}): Promise<WorkerHousingProperty[]> {
  try {
    const response = await fetch(getApiUrl('/api/housing/search'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        city: params.city,
        state: params.state,
        address: params.address,
        radiusKm: params.radiusKm,
        maxRent: params.maxRent,
        minCapacity: params.minCapacity,
        propertyTypes: params.propertyTypes,
        keywords: params.keywords
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }

    const data = await response.json();
    if (Array.isArray(data)) {
      return data.filter((p) => !isMockProperty(p));
    }
  } catch (error) {
    console.warn('Backend real housing search unreachable or failed, falling back to empty list:', error);
  }
  return [];
}
