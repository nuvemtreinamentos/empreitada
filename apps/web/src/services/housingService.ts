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

export function generateInitialPropertiesForLocation(
  neighborhood: string,
  city: string,
  state: string,
  projectId: string
): WorkerHousingProperty[] {
  const baseCity = city || 'Campinas';
  const baseState = state || 'SP';
  const baseBairro = neighborhood || 'Jardim Primavera';

  return [
    {
      id: `prop-${projectId}-1`,
      title: 'Casa Espaçosa com Quintal e Garagem Ampla para Van',
      propertyType: 'house',
      address: `Rua das Acácias, 142 - ${baseBairro}`,
      neighborhood: baseBairro,
      city: baseCity,
      state: baseState,
      distanceKm: 1.8,
      walkingMinutes: 22,
      drivingMinutes: 5,
      monthlyRent: 2200,
      condoFee: 0,
      iptuMonthly: 120,
      totalMonthlyCost: 2320,
      maxWorkersCapacity: 8,
      allocatedWorkersCount: 0,
      bedrooms: 3,
      bathrooms: 2,
      parkingSpaces: 2,
      isFurnished: true,
      hasAppliances: true,
      hasLaundry: true,
      utilitiesIncluded: false,
      photos: [
        'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80'
      ],
      contactName: 'Carlos Imóveis (Corretor)',
      contactPhone: '5519998123456',
      contactEmail: 'contato@carlosimoveis.com.br',
      portalSource: 'firecrawl',
      listingUrl: 'https://www.zapimoveis.com.br/imovel/aluguel-casa-3-quartos-campinas-alvorada',
      description: 'Excelente para alojamento de equipes de construção. Quartos amplos que comportam beliches, 2 banheiros completos, cozinha com geladeira duplex e fogão 6 bocas instalados. Garagem fechada para van.',
      status: 'available',
      allocatedWorkerIds: []
    },
    {
      id: `prop-${projectId}-2`,
      title: 'Sobrado Econômico com Área de Serviço Coberta',
      propertyType: 'two_story',
      address: `Av. dos Trabalhadores, 880 - Bairro Industrial`,
      neighborhood: 'Bairro Industrial',
      city: baseCity,
      state: baseState,
      distanceKm: 3.4,
      walkingMinutes: 40,
      drivingMinutes: 8,
      monthlyRent: 2600,
      condoFee: 0,
      iptuMonthly: 140,
      totalMonthlyCost: 2740,
      maxWorkersCapacity: 10,
      allocatedWorkersCount: 0,
      bedrooms: 4,
      bathrooms: 3,
      parkingSpaces: 3,
      isFurnished: false,
      hasAppliances: false,
      hasLaundry: true,
      utilitiesIncluded: false,
      photos: [
        'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=800&q=80'
      ],
      contactName: 'Imobiliária Regional Canteiros',
      contactPhone: '5519987654321',
      portalSource: 'zap',
      listingUrl: 'https://www.vivareal.com.br/imovel/sobrado-aluguel-industrial-campinas',
      description: 'Sobrado arejado próximo a vias de acesso rápido para canteiros de obra. 4 quartos amplos, ponto para máquinas de lavar e refeitório nos fundos.',
      status: 'available',
      allocatedWorkerIds: []
    },
    {
      id: `prop-${projectId}-3`,
      title: 'República / Alojamento Mobiliado com Contas Inclusas',
      propertyType: 'lodging',
      address: `Rua São Sebastião, 55 - Centro`,
      neighborhood: 'Centro Operário',
      city: baseCity,
      state: baseState,
      distanceKm: 4.2,
      walkingMinutes: 52,
      drivingMinutes: 11,
      monthlyRent: 3100,
      condoFee: 0,
      iptuMonthly: 0,
      totalMonthlyCost: 3100,
      maxWorkersCapacity: 12,
      allocatedWorkersCount: 0,
      bedrooms: 5,
      bathrooms: 4,
      parkingSpaces: 1,
      isFurnished: true,
      hasAppliances: true,
      hasLaundry: true,
      utilitiesIncluded: true,
      photos: [
        'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80'
      ],
      contactName: 'Dona Maria (Proprietária Direta)',
      contactPhone: '5519991238899',
      portalSource: 'olx',
      listingUrl: 'https://sp.olx.com.br/imoveis/aluguel-alojamento-equipe-construcao',
      description: 'Imóvel já formatado para equipes de obra. Água, luz e internet inclusas no aluguel. Beliches com colchões impermeáveis higienizados, refeitório com micro-ondas e geladeiras.',
      status: 'available',
      allocatedWorkerIds: []
    },
    {
      id: `prop-${projectId}-4`,
      title: 'Casa Térrea Compacta Próxima à Obra (Baixo Custo)',
      propertyType: 'house',
      address: `Rua dos Ipês, 210 - ${baseBairro}`,
      neighborhood: baseBairro,
      city: baseCity,
      state: baseState,
      distanceKm: 0.9,
      walkingMinutes: 11,
      drivingMinutes: 3,
      monthlyRent: 1550,
      condoFee: 0,
      iptuMonthly: 70,
      totalMonthlyCost: 1620,
      maxWorkersCapacity: 5,
      allocatedWorkersCount: 0,
      bedrooms: 2,
      bathrooms: 1,
      parkingSpaces: 1,
      isFurnished: false,
      hasAppliances: true,
      hasLaundry: true,
      utilitiesIncluded: false,
      photos: [
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'
      ],
      contactName: 'Paulo Souza (Proprietário)',
      contactPhone: '5519988776655',
      portalSource: 'vivareal',
      listingUrl: 'https://www.vivareal.com.br/imovel/casa-terrea-2-quartos-campinas',
      description: 'A 900 metros do canteiro. Os operários podem ir a pé para o trabalho em 10 minutos, economizando transporte e combustível.',
      status: 'available',
      allocatedWorkerIds: []
    }
  ];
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
