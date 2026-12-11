export type ContractStatus =
  | 'Draft'
  | 'AwaitingContractorGovBr'
  | 'ContractorSigned'
  | 'SentToClientWhatsApp'
  | 'ClientSignedGovBr'
  | 'Completed';

export interface ContractScheduleItem {
  id: string;
  order: number;
  stageName: string;
  physicalProgressPercent: number;
  disbursementAmount: number;
  accumulatedPercentage: number;
  expectedCompletionDays: number;
  measurementCriteria: string;
}

export interface ContractData {
  id: string;
  projectId: string;
  contractNumber: string;
  contractorName: string;
  contractorCnpjCpf: string;
  contractorCreaCau: string;
  contractorRepresentative: string;
  clientName: string;
  clientCpf: string;
  clientPhone: string;
  clientEmail: string;
  projectAddress: string;
  typology: string;
  totalAreaM2: number;
  floorsCount: number;
  totalValue: number;
  status: ContractStatus;
  physicalFinancialSchedule: ContractScheduleItem[];
  contractHtml: string;
  contractPdfBase64?: string | null;
  contractorSignedPdfBase64?: string | null;
  contractorSignedAt?: string | null;
  contractorGovBrVerification?: string | null;
  whatsAppDispatchedAt?: string | null;
  whatsAppMessagePreview?: string | null;
  clientSignedPdfBase64?: string | null;
  clientSignedAt?: string | null;
  clientGovBrVerification?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
