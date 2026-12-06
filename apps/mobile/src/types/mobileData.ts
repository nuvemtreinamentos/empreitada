export interface MobileMilestone {
  id: string;
  name: string;
  weight: number;
  durationDays: number;
  status: 'pending' | 'in_progress' | 'completed';
  progressPercent: number; // 0 to 100
}

export interface MobileMaterial {
  id: string;
  name: string;
  category: string;
  stageName: string;
  stageType: 'current' | 'next';
  quantity: number;
  unit: string;
  estimatedUnitCost: number;
}

export interface MobileWorker {
  id: string;
  name: string;
  role: string; // Cargo/função
  status: 'available' | 'allocated'; // 'available' (Parado/Disponível) ou 'allocated' (Alocado na Obra)
  phone?: string;
}

export interface MobilePhotoAnalysis {
  id: string;
  photoUri: string;
  stageName: string;
  capturedAt: string;
  estimatedStagePercent: number;
  overallProjectPercent: number;
  technicalDescription: string;
  status: 'analyzed' | 'approved';
}

export interface MobileSupplier {
  id: string;
  name: string;
  category: string;
  phone: string;
  city: string;
}

export interface MobileProject {
  id: string;
  name: string;
  code: string;
  typology: string;
  location: string;
  startDate: string;
  expectedEndDate: string;
  areaM2: number;
  status: 'in_progress' | 'planning' | 'at_risk' | 'completed';
  budgetTotal: number;
  progress: number;
  milestones: MobileMilestone[];
  materials: MobileMaterial[];
  workers: MobileWorker[];
  photoAnalyses: MobilePhotoAnalysis[];
  contractGovBrStatus: 'draft' | 'awaiting_signature' | 'completed';
  contractNumber: string;
}

export const INITIAL_MOBILE_PROJECTS: MobileProject[] = [
  {
    id: 'proj-1',
    name: 'Residencial Casa Alvorada',
    code: 'ALV-2026',
    typology: 'Residencial Unifamiliar',
    location: 'Campinas - SP',
    startDate: '2026-10-01',
    expectedEndDate: '2027-04-15',
    areaM2: 240,
    status: 'in_progress',
    budgetTotal: 480000,
    progress: 35,
    contractNumber: 'CTR-ALV-2026-001',
    contractGovBrStatus: 'completed',
    milestones: [
      { id: 'm1', name: '1. Canteiro & Terraplenagem', weight: 5, durationDays: 15, status: 'completed', progressPercent: 100 },
      { id: 'm2', name: '2. Fundações & Baldrame', weight: 15, durationDays: 35, status: 'completed', progressPercent: 100 },
      { id: 'm3', name: '3. Estrutura de Concreto Armado', weight: 25, durationDays: 60, status: 'in_progress', progressPercent: 60 },
      { id: 'm4', name: '4. Alvenaria de Vedação', weight: 15, durationDays: 30, status: 'pending', progressPercent: 0 },
      { id: 'm5', name: '5. Cobertura & Calhas', weight: 10, durationDays: 22, status: 'pending', progressPercent: 0 },
      { id: 'm6', name: '6. Instalações Hidrossanitárias & Elétricas', weight: 10, durationDays: 30, status: 'pending', progressPercent: 0 },
      { id: 'm7', name: '7. Revestimentos & Pisos', weight: 12, durationDays: 40, status: 'pending', progressPercent: 0 },
      { id: 'm8', name: '8. Pintura & Entrega Final', weight: 8, durationDays: 25, status: 'pending', progressPercent: 0 }
    ],
    materials: [
      { id: 'mat-1', name: 'Aço CA-50 10.0mm', category: 'Aço & Armações', stageName: 'Estrutura de Concreto Armado', stageType: 'current', quantity: 1800, unit: 'kg', estimatedUnitCost: 8.5 },
      { id: 'mat-2', name: 'Concreto Usinado FCK 30 MPa', category: 'Concreto', stageName: 'Estrutura de Concreto Armado', stageType: 'current', quantity: 24, unit: 'm³', estimatedUnitCost: 460 },
      { id: 'mat-3', name: 'Bloco Cerâmico 14x19x29', category: 'Alvenaria', stageName: 'Alvenaria de Vedação', stageType: 'next', quantity: 3800, unit: 'un', estimatedUnitCost: 3.2 },
      { id: 'mat-4', name: 'Cimento CP-II F 32', category: 'Cimento & Argamassa', stageName: 'Alvenaria de Vedação', stageType: 'next', quantity: 120, unit: 'sc', estimatedUnitCost: 36.5 }
    ],
    workers: [
      { id: 'w1', name: 'Marcos Oliveira', role: 'Eletricista', status: 'available', phone: '(19) 98888-1111' },
      { id: 'w2', name: 'Fabiano Costa', role: 'Pintor', status: 'available', phone: '(19) 98888-2222' },
      { id: 'w3', name: 'Sebastião Souza', role: 'Mestre de Obras / Pedreiro', status: 'allocated', phone: '(19) 97777-3333' },
      { id: 'w4', name: 'José Carlos', role: 'Pedreiro', status: 'allocated', phone: '(19) 97777-4444' },
      { id: 'w5', name: 'Rafael Mendes', role: 'Servente', status: 'allocated', phone: '(19) 97777-5555' }
    ],
    photoAnalyses: [
      {
        id: 'photo-1',
        photoUri: '',
        stageName: '3. Estrutura de Concreto Armado',
        capturedAt: '2026-12-04 14:30',
        estimatedStagePercent: 60,
        overallProjectPercent: 35,
        technicalDescription: 'Fôrmas e armaduras dos pilares e vigas do pavimento térreo montadas. Concretagem de 3 lances executada conforme cronograma.',
        status: 'approved'
      }
    ]
  },
  {
    id: 'proj-2',
    name: 'Edifício Vista Verde',
    code: 'VVR-2026',
    typology: 'Edifício Comercial',
    location: 'São Paulo - SP',
    startDate: '2026-11-15',
    expectedEndDate: '2027-11-30',
    areaM2: 820,
    status: 'in_progress',
    budgetTotal: 1650000,
    progress: 20,
    contractNumber: 'CTR-VVR-2026-002',
    contractGovBrStatus: 'completed',
    milestones: [
      { id: 'v1', name: '1. Canteiro & Terraplenagem', weight: 10, durationDays: 20, status: 'completed', progressPercent: 100 },
      { id: 'v2', name: '2. Fundações & Contenções', weight: 25, durationDays: 50, status: 'in_progress', progressPercent: 40 },
      { id: 'v3', name: '3. Superestrutura', weight: 30, durationDays: 90, status: 'pending', progressPercent: 0 },
      { id: 'v4', name: '4. Vedações & Fachada', weight: 15, durationDays: 45, status: 'pending', progressPercent: 0 },
      { id: 'v5', name: '5. Instalações Prediais', weight: 10, durationDays: 40, status: 'pending', progressPercent: 0 },
      { id: 'v6', name: '6. Acabamentos & Entrega', weight: 10, durationDays: 35, status: 'pending', progressPercent: 0 }
    ],
    materials: [
      { id: 'mat-v1', name: 'Aço CA-50 16.0mm para Estacas', category: 'Aço', stageName: 'Fundações & Contenções', stageType: 'current', quantity: 4500, unit: 'kg', estimatedUnitCost: 8.4 },
      { id: 'mat-v2', name: 'Formas Metálicas Estruturais', category: 'Formas', stageName: 'Superestrutura', stageType: 'next', quantity: 350, unit: 'm²', estimatedUnitCost: 75 }
    ],
    workers: [
      { id: 'wv1', name: 'Lucas Prado', role: 'Encanador Predial', status: 'available', phone: '(11) 98123-4567' },
      { id: 'wv2', name: 'Valter Silva', role: 'Armador Chefe', status: 'allocated', phone: '(11) 98765-4321' },
      { id: 'wv3', name: 'Antônio Marcos', role: 'Operador de Máquinas', status: 'allocated', phone: '(11) 99111-2233' }
    ],
    photoAnalyses: []
  }
];

export const MOBILE_DEFAULT_SUPPLIERS: MobileSupplier[] = [
  { id: 'sup-1', name: 'Cimentão Express Distribuidora', category: 'Cimento & Areia', phone: '5511987654321', city: 'São Paulo' },
  { id: 'sup-2', name: 'Aço Forte Industrial S/A', category: 'Aço & Armações', phone: '5511976543210', city: 'São Paulo' },
  { id: 'sup-3', name: 'Supermix Concreto Usinado', category: 'Concreto Usinado', phone: '5511994558822', city: 'Campinas' },
  { id: 'sup-4', name: 'Volta Grande Materiais Elétricos', category: 'Elétrica & Iluminação', phone: '5511991234567', city: 'São Paulo' },
  { id: 'sup-5', name: 'HidroSão Tubos e Conexões', category: 'Hidrossanitário', phone: '5511981112233', city: 'Campinas' }
];

export function calculateMobileExecutedProgress(milestones: MobileMilestone[]): number {
  if (!milestones || milestones.length === 0) return 0;
  const totalWeight = milestones.reduce((sum, m) => sum + (m.weight || 10), 0) || 100;
  const executedSum = milestones.reduce((sum, m) => {
    let p = 0;
    if (m.status === 'completed') p = 100;
    else if (m.status === 'in_progress') p = m.progressPercent > 0 ? m.progressPercent : 50;
    else p = 0;
    return sum + p * ((m.weight || 10) / totalWeight);
  }, 0);
  return Number(executedSum.toFixed(1));
}

export function calculateMobilePlannedProgress(startDateStr: string, milestones: MobileMilestone[]): number {
  if (!milestones || milestones.length === 0) return 0;
  const start = new Date(startDateStr);
  const now = new Date();
  const diffDays = Math.max(0, Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

  let cumulativeDays = 0;
  const totalWeight = milestones.reduce((sum, m) => sum + (m.weight || 10), 0) || 100;

  const plannedSum = milestones.reduce((sum, m) => {
    const duration = m.durationDays || 20;
    const earlyStart = cumulativeDays;
    const earlyFinish = earlyStart + duration;
    cumulativeDays += duration;

    let p = 0;
    if (diffDays >= earlyFinish) p = 100;
    else if (diffDays <= earlyStart) p = 0;
    else p = Math.round(((diffDays - earlyStart) / duration) * 100);

    return sum + p * ((m.weight || 10) / totalWeight);
  }, 0);

  return Number(Math.min(100, Math.max(0, plannedSum)).toFixed(1));
}
