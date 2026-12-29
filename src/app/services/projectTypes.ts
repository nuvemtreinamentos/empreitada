export const PROJECT_TYPE_KEYS = ['executive', 'structural', 'electrical', 'plumbing', 'other'] as const;

export type ProjectType = (typeof PROJECT_TYPE_KEYS)[number];

export const PROJECT_TYPES: Record<ProjectType, {
  /** Sent to the extraction API as the file category. */
  uploadCategory: string;
  boxTitle: string;
  consolidatedTitle: string;
  consolidatedFileName: string;
  boxClass: string;
  headerClass: string;
}> = {
  executive: {
    uploadCategory: 'Projeto Executivo / Arquitetônico',
    boxTitle: 'Projeto Executivo / Arquitetônico',
    consolidatedTitle: 'Projeto Executivo / Arquitetônico Consolidado',
    consolidatedFileName: 'projeto-executivo-consolidado.pdf',
    boxClass: 'border-blue-300',
    headerClass: 'bg-blue-50 text-blue-900 border-blue-200',
  },
  structural: {
    uploadCategory: 'Projeto Estrutural / Fundações',
    boxTitle: 'Projeto Estrutural / Fundações',
    consolidatedTitle: 'Projeto Estrutural & Fundações Consolidado',
    consolidatedFileName: 'projeto-estrutural-consolidado.pdf',
    boxClass: 'border-amber-300',
    headerClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  electrical: {
    uploadCategory: 'Projeto Elétrico',
    boxTitle: 'Projeto Elétrico',
    consolidatedTitle: 'Projeto Elétrico Consolidado',
    consolidatedFileName: 'projeto-eletrico-consolidado.pdf',
    boxClass: 'border-purple-300',
    headerClass: 'bg-purple-50 text-purple-900 border-purple-200',
  },
  plumbing: {
    uploadCategory: 'Projeto Hidrossanitário',
    boxTitle: 'Projeto Hidrossanitário',
    consolidatedTitle: 'Projeto Hidrossanitário Consolidado',
    consolidatedFileName: 'projeto-hidrossanitario-consolidado.pdf',
    boxClass: 'border-cyan-300',
    headerClass: 'bg-cyan-50 text-cyan-900 border-cyan-200',
  },
  other: {
    uploadCategory: 'Outros Projetos',
    boxTitle: 'Outros Projetos',
    consolidatedTitle: 'Outros Projetos Consolidados',
    consolidatedFileName: 'outros-projetos-consolidado.pdf',
    boxClass: 'border-slate-300',
    headerClass: 'bg-slate-100 text-slate-800 border-slate-200',
  },
};

// Only for items saved without a project type: file names first, then discipline or material category.
const HINTS: [ProjectType, RegExp][] = [
  ['plumbing', /hidr|sanit|esgoto/],
  ['electrical', /eletric/],
  ['structural', /estrut|fundac|armac/],
  ['executive', /executiv|arquitet|\barq/],
];
const CATEGORY_HINTS: [ProjectType, RegExp][] = [...HINTS, ['structural', /^(aco|concreto|forma)/]];

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function inferProjectType(source?: string | null, ...descriptions: (string | null | undefined)[]): ProjectType {
  const match = (value: string | null | undefined, hints: [ProjectType, RegExp][]) =>
    value ? hints.find(([, pattern]) => pattern.test(normalize(value)))?.[0] : undefined;

  return match(source, HINTS)
    ?? descriptions.map((text) => match(text, CATEGORY_HINTS)).find(Boolean)
    ?? 'other';
}

export const projectTypeOfCategory = (category: string): ProjectType =>
  PROJECT_TYPE_KEYS.find((key) => PROJECT_TYPES[key].uploadCategory === category) ?? 'other';
