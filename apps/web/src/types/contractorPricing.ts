export type ContractingRegime = 'labor_and_materials' | 'labor_only';
export type LaborPricingBasis = 'per_m2' | 'fixed_global';
export type MeasurementFrequency = 'weekly' | 'biweekly' | 'monthly';

export interface PaymentFlowSettings {
  downPaymentPercent: number; // e.g. 15% (Sinal / Entrada)
  milestonePaymentPercent: number; // e.g. 75% (Parcelas vinculadas às medições)
  retentionGuaranteePercent: number; // e.g. 10% (Retenção técnica de garantia na entrega das chaves)
  measurementFrequency: MeasurementFrequency; // 'biweekly' | 'monthly'
  paymentDaysAfterMeasurement: number; // e.g. 3 ou 5 dias úteis após medição homologada
}

export interface ContractorPricingSettings {
  isConfigured: boolean;
  contractingRegime: ContractingRegime; // 'labor_and_materials' | 'labor_only'
  laborPricingBasis: LaborPricingBasis; // 'per_m2' | 'fixed_global'
  laborRatePerM2: number; // R$/m² (ex: 850)
  fixedGlobalLaborAmount: number; // R$ fechado
  materialEstimationSource: 'project_material_list' | 'cub_sinapi';
  cubSinapiRatePerM2: number; // R$/m² de referência para insumos (ex: 1850)
  paymentFlow: PaymentFlowSettings;
  bankDetails?: string;
  notes?: string;
  updatedAt?: string;
}

export const CONTRACTOR_PRICING_STORAGE_KEY = 'buildtrack_contractor_pricing_settings';

export const DEFAULT_CONTRACTOR_PRICING_SETTINGS: ContractorPricingSettings = {
  isConfigured: false,
  contractingRegime: 'labor_only',
  laborPricingBasis: 'per_m2',
  laborRatePerM2: 850,
  fixedGlobalLaborAmount: 180000,
  materialEstimationSource: 'project_material_list',
  cubSinapiRatePerM2: 1850,
  paymentFlow: {
    downPaymentPercent: 15,
    milestonePaymentPercent: 75,
    retentionGuaranteePercent: 10,
    measurementFrequency: 'biweekly',
    paymentDaysAfterMeasurement: 3
  },
  bankDetails: 'Chave PIX (CNPJ) ou Boleto bancário faturado.',
  notes: 'Medições físicas homologadas via registro fotográfico e parecer de conformidade.',
  updatedAt: new Date().toISOString()
};

export function getStoredContractorPricingSettings(): ContractorPricingSettings {
  try {
    const saved = localStorage.getItem(CONTRACTOR_PRICING_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_CONTRACTOR_PRICING_SETTINGS, ...parsed };
      }
    }
  } catch (e) {
    console.warn('Erro ao carregar configurações de precificação do empreiteiro:', e);
  }
  return DEFAULT_CONTRACTOR_PRICING_SETTINGS;
}

export function saveContractorPricingSettings(settings: ContractorPricingSettings): void {
  try {
    const updated = {
      ...settings,
      isConfigured: true,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(CONTRACTOR_PRICING_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Erro ao salvar configurações de precificação do empreiteiro:', e);
  }
}

export interface ProjectFinancialBreakdown {
  areaM2: number;
  laborAmount: number;
  materialsAmount: number;
  totalConstructionAmount: number;
  contractingRegime: ContractingRegime;
  regimeLabel: string;
  materialsSourceLabel: string;
  paymentFlowFrequencyLabel: string;
  downPaymentAmount: number;
  retentionGuaranteeAmount: number;
  milestonesTotalAmount: number;
  paymentFlow: PaymentFlowSettings;
}

export function calculateProjectMaterialsCost(
  materials?: Array<{ quantity?: number; estimatedUnitCost?: number; wasteFactorPercent?: number; totalPrice?: number; estimatedCost?: number }>
): number {
  if (!materials || materials.length === 0) return 0;
  return materials.reduce((acc, item) => {
    if (item.totalPrice && item.totalPrice > 0) return acc + item.totalPrice;
    if (item.estimatedCost && item.estimatedCost > 0) return acc + item.estimatedCost;
    if (item.quantity && item.estimatedUnitCost) {
      const waste = (item.wasteFactorPercent || 0) / 100;
      return acc + (item.quantity * item.estimatedUnitCost * (1 + waste));
    }
    return acc;
  }, 0);
}

export function calculateProjectFinancialBreakdown(
  projectAreaM2: number | undefined,
  projectMaterials: number | Array<{ quantity?: number; estimatedUnitCost?: number; wasteFactorPercent?: number; totalPrice?: number; estimatedCost?: number }> | undefined,
  settings: ContractorPricingSettings
): ProjectFinancialBreakdown {
  const area = (projectAreaM2 && projectAreaM2 > 0) ? projectAreaM2 : 180; // default 180m² if not specified

  const calculatedMaterials = typeof projectMaterials === 'number'
    ? projectMaterials
    : calculateProjectMaterialsCost(projectMaterials);

  // 1. Calculate Labor Amount
  let laborAmount = 0;
  if (settings.laborPricingBasis === 'per_m2') {
    laborAmount = area * (settings.laborRatePerM2 || 850);
  } else {
    laborAmount = settings.fixedGlobalLaborAmount || 180000;
  }

  // 2. Calculate Materials Amount
  let materialsAmount = 0;
  if (calculatedMaterials && calculatedMaterials > 0) {
    materialsAmount = calculatedMaterials;
  } else {
    materialsAmount = area * (settings.cubSinapiRatePerM2 || 1850);
  }

  // 3. Total Construction Amount
  const totalConstructionAmount = laborAmount + materialsAmount;

  // 4. Contract Contracted Amount (amount the contractor receives)
  const contractedAmount = settings.contractingRegime === 'labor_only' ? laborAmount : totalConstructionAmount;

  // 5. Payment Flow Amounts
  const downPaymentPercent = settings.paymentFlow.downPaymentPercent || 15;
  const retentionPercent = settings.paymentFlow.retentionGuaranteePercent || 10;
  const milestonesPercent = 100 - downPaymentPercent - retentionPercent;

  const downPaymentAmount = Math.round((contractedAmount * downPaymentPercent) / 100);
  const retentionGuaranteeAmount = Math.round((contractedAmount * retentionPercent) / 100);
  const milestonesTotalAmount = contractedAmount - downPaymentAmount - retentionGuaranteeAmount;

  const frequencyLabel =
    settings.paymentFlow.measurementFrequency === 'weekly'
      ? 'Semanal'
      : settings.paymentFlow.measurementFrequency === 'monthly'
      ? 'Mensal'
      : 'Quinzenal';

  const materialsSource =
    calculatedMaterials && calculatedMaterials > 0
      ? 'Lista de Insumos da Obra'
      : 'Referência CUB / SINAPI Regional';

  return {
    areaM2: area,
    laborAmount,
    materialsAmount,
    totalConstructionAmount,
    contractingRegime: settings.contractingRegime,
    regimeLabel:
      settings.contractingRegime === 'labor_only'
        ? 'Somente Mão de Obra (Empreitada de Lavor)'
        : 'Empreitada Global (Mão de Obra + Materiais)',
    materialsSourceLabel: materialsSource,
    paymentFlowFrequencyLabel: frequencyLabel,
    downPaymentAmount,
    retentionGuaranteeAmount,
    milestonesTotalAmount,
    paymentFlow: {
      ...settings.paymentFlow,
      milestonePaymentPercent: milestonesPercent
    }
  };
}
