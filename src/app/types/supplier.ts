export interface Supplier {
  id: string;
  name: string;
  tradeName?: string;
  cnpj?: string;
  category: string;
  contactChannel: 'WhatsApp' | 'Email' | 'Telefone';
  contact: string;
  phone?: string;
  email?: string;
  contactPerson?: string;
  leadTimeDays: number;
  paymentTerms: string;
  city?: string;
  state?: string;
  neighborhood?: string;
  address?: string;
  distanceKm?: number;
  specialties?: string[];
  notes?: string;
  rating?: number;
  /** "platform" são somente leitura; os demais pertencem ao usuário logado. */
  origin?: 'user' | 'platform';
}

export interface DiscoveredSupplier extends Supplier {
  distanceKm: number;
  address?: string;
  neighborhood?: string;
  specialties?: string[];
}

export interface QuotedMaterialItem {
  materialId: string;
  name: string;
  category?: string;
  quantity: number;
  unit: string;
  referenceUnitCost: number;
  quotedUnitCost?: number;
}

export interface ProjectQuotation {
  id: string;
  projectId: string;
  projectName: string;
  supplierId: string;
  supplierName: string;
  supplierContact: string;
  supplierChannel: 'WhatsApp' | 'Email' | 'Telefone';
  requestedAt: string;
  status: 'requested' | 'received' | 'approved' | 'rejected';
  items: QuotedMaterialItem[];
  totalReferenceCost: number;
  totalQuotedCost?: number;
  quotedLeadTimeDays?: number;
  validUntil?: string;
  freightIncluded?: boolean;
  freightCost?: number;
  paymentConditions?: string;
  notes?: string;
  updatedAt?: string;
}
