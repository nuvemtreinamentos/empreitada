export type HousingType = 'house' | 'two_story' | 'lodging' | 'apartment';

export interface WorkerHousingProperty {
  id: string;
  title: string;
  propertyType: HousingType;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  distanceKm: number;
  walkingMinutes: number;
  drivingMinutes: number;
  monthlyRent: number;
  condoFee?: number;
  iptuMonthly?: number;
  totalMonthlyCost: number;
  maxWorkersCapacity: number;
  allocatedWorkersCount: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpaces: number;
  isFurnished: boolean;
  hasAppliances: boolean; // Geladeira, fogão
  hasLaundry: boolean;
  utilitiesIncluded: boolean; // Água/luz inclusas
  photos: string[];
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  portalSource: 'firecrawl' | 'zap' | 'vivareal' | 'quintoandar' | 'olx' | 'manual';
  listingUrl?: string;
  description: string;
  status: 'available' | 'rented' | 'reserved';
  allocatedWorkerIds: string[];
  isFavorite?: boolean;
}

export interface HousingSearchFilters {
  radiusKm: number;
  maxRentMonthly: number;
  minCapacity: number;
  propertyTypes: HousingType[];
  bedrooms?: number;
  bathrooms?: number;
  parkingSpaces?: number;
  furnishedOnly: boolean;
  appliancesOnly: boolean;
  utilitiesIncludedOnly: boolean;
  keywords: string;
  sortBy: 'price_asc' | 'distance_asc' | 'capacity_desc';
  favoritesOnly?: boolean;
}

export interface HousingMcpConnectorConfig {
  provider: 'firecrawl' | 'zap' | 'vivareal' | 'quintoandar' | 'olx';
  serverUrl: string;
  apiKey?: string;
  enabled: boolean;
  status: 'connected' | 'idle' | 'error';
  lastSyncAt?: string;
  customHeaders?: Record<string, string>;
}
