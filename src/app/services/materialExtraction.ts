import { apiFetch } from './apiClient';
import type { MaterialItem } from '../components/OnboardingWizard';
import { inferProjectType, ProjectType, projectTypeOfCategory } from './projectTypes';
export interface ReportItem {
  descricao: string;
  descricao_normalizada?: string | null;
  categoria?: string | null;
  disciplina?: string | null;
  secao?: string | null;
  codigo?: string | null;
  especificacao?: Record<string, unknown> | null;
  quantidade?: number | null;
  quantidade_original?: string | null;
  unidade?: string | null;
  papel: 'compra' | 'detalhamento';
  origem?: string | null;
  confianca?: 'alta' | 'media' | 'baixa' | null;
  fontes?: { arquivo?: string | null; pagina?: string | null; quadro?: string | null }[] | null;
  observacao?: string | null;
  /** Added by the app from the upload slot of the source file; not part of the agent's output. */
  tipo_projeto?: ProjectType;
}

export interface MaterialReport {
  documentos: {
    arquivo?: string | null; disciplina?: string | null; prancha?: string | null;
    revisao?: string | null; data?: string | null; responsavel_tecnico?: string | null;
  }[];
  itens: ReportItem[];
  especificacoes: { descricao: string; valor?: string | null; arquivo?: string | null }[];
  divergencias: { descricao: string; arquivos?: string[] | null; gravidade: 'bloqueante' | 'atencao' }[];
  itens_nao_quantificados: { item: string; motivo?: string | null }[];
}

interface Extraction {
  id: string;
  status: 'running' | 'completed' | 'failed';
  report?: MaterialReport | null;
  error?: string | null;
}

export interface ExtractionContext {
  projectId?: string;
  /** Identifies a project kept only in the user's storage, so its files are tracked separately. */
  draftId?: string;
  projectName?: string;
  typology?: string;
  totalAreaM2?: number | null;
  floorsCount?: number | null;
}

export interface MaterialExtractionUnitStatus {
  id: string;
  fileName: string;
  category: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  attempts: number;
  totalAttempts: number;
  startedAt?: string | null;
  completedAt?: string | null;
  errorCode?: string | null;
}

export interface MaterialExtractionJobStatus {
  id: string;
  status: 'queued' | 'processing' | 'completed' | 'partial' | 'failed';
  createdAt: string;
  totalUnits: number;
  completedUnits: number;
  failedUnits: number;
  progressPercent: number;
  estimatedCompletionAt?: string | null;
  resultPendingReview: boolean;
  report?: MaterialReport | null;
  units: MaterialExtractionUnitStatus[];
}

export async function startMaterialExtraction(
  files: { file: File; category: string }[],
  context: ExtractionContext,
): Promise<MaterialExtractionJobStatus> {
  const form = new FormData();
  for (const { file, category } of files) {
    form.append('files', file, file.name);
    form.append('categories', category);
  }
  for (const [key, value] of Object.entries(context)) {
    if (value !== null && value !== undefined && value !== '') form.append(key, String(value));
  }

  const response = await apiFetch('/api/material-list/extractions', { method: 'POST', body: form });
  if (response.status !== 202) throw new Error(await readError(response));
  return await response.json() as MaterialExtractionJobStatus;
}

export async function getMaterialExtractionJob(jobId: string): Promise<MaterialExtractionJobStatus | null> {
  const response = await apiFetch(`/api/material-list/extractions/${jobId}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(await readError(response));
  return await response.json() as MaterialExtractionJobStatus;
}

export async function listMaterialExtractionJobs(projectId?: string): Promise<MaterialExtractionJobStatus[]> {
  const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
  const response = await apiFetch(`/api/material-list/extractions${query}`);
  if (!response.ok) throw new Error(await readError(response));
  return await response.json() as MaterialExtractionJobStatus[];
}

const MAX_CONSECUTIVE_ERRORS = 5;
const MAX_WAIT_MS = 20 * 60 * 1000;

// Only validation errors (400) are written for the user; anything else may carry internal details.
async function readError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null) as { error?: unknown } | null;
  if (response.status === 400 && typeof body?.error === 'string') return body.error;
  return "Não foi possível iniciar a extração no momento. Tente novamente.";
}

export const MAX_FILES_PER_EXTRACTION = 20;
export const MAX_BYTES_PER_EXTRACTION = 100 * 1024 * 1024;

export function splitIntoBatches<T extends { file: File }>(files: T[]): T[][] {
  const batches: T[][] = [];
  let bytes = 0;
  for (const item of files) {
    const current = batches.at(-1);
    if (!current || current.length >= MAX_FILES_PER_EXTRACTION || bytes + item.file.size > MAX_BYTES_PER_EXTRACTION) {
      batches.push([item]);
      bytes = item.file.size;
    } else {
      current.push(item);
      bytes += item.file.size;
    }
  }
  return batches;
}

export interface BatchedExtraction<T> {
  jobs: MaterialExtractionJobStatus[];
  accepted: T[];
  rejected: T[];
  error?: string;
}

/** Sends the files in as many requests as the server limits require; a rejected batch does not stop the others. */
export async function startMaterialExtractionBatches<T extends { file: File; category: string }>(
  files: T[],
  context: ExtractionContext,
): Promise<BatchedExtraction<T>> {
  const result: BatchedExtraction<T> = { jobs: [], accepted: [], rejected: [] };
  for (const batch of splitIntoBatches(files)) {
    try {
      result.jobs.push(await startMaterialExtraction(batch, context));
      result.accepted.push(...batch);
    } catch (error) {
      console.error('Extraction failed:', error);
      result.rejected.push(...batch);
      result.error ??= error instanceof Error && !(error instanceof TypeError)
        ? error.message
        : 'Não foi possível conectar ao serviço de extração.';
    }
  }
  return result;
}

export const isJobFinished = (job: MaterialExtractionJobStatus): boolean =>
  ['completed', 'partial', 'failed'].includes(job.status);

/** Adds a finished job's materials and report; applying the same job again changes nothing. */
export function applyExtractionJob<T extends { materials: MaterialItem[]; report?: MaterialReport | undefined }>(
  current: T,
  job: MaterialExtractionJobStatus,
): { materials: MaterialItem[]; report?: MaterialReport | undefined; summary: string | null } {
  if (!['completed', 'partial'].includes(job.status) || !job.report) {
    return { materials: current.materials, report: current.report, summary: null };
  }
  const report = withProjectTypes(job.report, job.units);
  const items = toMaterialItems(report).map((item, index) => ({ ...item, id: `ai-material-list-${job.id}-${index}` }));
  const known = new Set(current.materials.map((item) => JSON.stringify([item.name, item.unit, item.sourceProject])));
  const usedIds = new Set(current.materials.map((item) => item.id));
  const added = items
    .filter((item) => !known.has(JSON.stringify([item.name, item.unit, item.sourceProject])))
    // A retried job reports again, and its positional ids may already be taken.
    .map((item) => (usedIds.has(item.id) ? { ...item, id: `${item.id}-${job.completedUnits}` } : item));
  return {
    materials: [...current.materials, ...added],
    report: mergeMaterialReports(current.report, report),
    summary: summarizeExtraction(report, items.length),
  };
}

/** Sends the original files to the extraction agent and waits for its report. */
export async function extractMaterials(
  files: { file: File; category: string }[],
  context: ExtractionContext,
  pollMs = 2000,
): Promise<MaterialReport> {
  let extraction = await startMaterialExtraction(files, context);

  const deadline = Date.now() + MAX_WAIT_MS;
  let errors = 0;
  let pollDelayMs = pollMs;
  while (extraction.status === 'queued' || extraction.status === 'processing') {
    if (Date.now() > deadline) throw new Error('A extração está demorando além do esperado. Tente novamente mais tarde.');
    await new Promise((resolve) => setTimeout(resolve, pollDelayMs));
    try {
      const refreshed = await getMaterialExtractionJob(extraction.id);
      if (!refreshed) throw new Error('A extração não está disponível.');
      extraction = refreshed;
      errors = 0;
      pollDelayMs = Math.min(pollDelayMs * 1.5, 8000);
    } catch (error) {
      if (++errors >= MAX_CONSECUTIVE_ERRORS) throw error;
    }
  }

  if (!['completed', 'partial'].includes(extraction.status) || !extraction.report) {
    throw new Error('Não foi possível concluir a extração. Nenhum dado foi importado.');
  }
  return extraction.report;
}

export const sourceFiles = (item: ReportItem): string =>
  [...new Set((item.fontes ?? []).map((source) => source.arquivo).filter(Boolean))].join(', ');

export const reportItemType = (item: ReportItem): ProjectType =>
  item.tipo_projeto ?? inferProjectType(sourceFiles(item), item.disciplina, item.categoria);

/** Tags each item with the upload slot of the file it came from. */
export function withProjectTypes(
  report: MaterialReport,
  units: Pick<MaterialExtractionUnitStatus, 'fileName' | 'category'>[],
): MaterialReport {
  const types = new Map(units.map((unit) => [unit.fileName.toLowerCase(), projectTypeOfCategory(unit.category)]));
  return {
    ...report,
    itens: report.itens.map((item) => {
      const type = item.fontes
        ?.map((source) => types.get(source.arquivo?.toLowerCase() ?? ''))
        .find(Boolean);
      return { ...item, tipo_projeto: type ?? reportItemType(item) };
    }),
  };
}

/**
 * Only purchase items with a stated quantity enter the material list: detailing items would be counted twice,
 * and the agent reports no prices, so cost and waste start at zero for the user to fill in.
 */
export function toMaterialItems(report: MaterialReport, stamp = Date.now()): MaterialItem[] {
  return report.itens
    .filter((item) => item.papel === 'compra' && item.quantidade !== null && item.quantidade !== undefined)
    .map((item, index) => ({
      id: `ai-material-list-${stamp}-${index}`,
      name: item.codigo && !item.descricao.includes(item.codigo) ? `${item.codigo} - ${item.descricao}` : item.descricao,
      category: item.categoria || item.disciplina || 'Geral',
      quantity: item.quantidade as number,
      unit: item.unidade || '',
      estimatedUnitCost: 0,
      wasteFactorPercent: 0,
      sourceProject: sourceFiles(item),
      projectType: reportItemType(item),
    }));
};

export function mergeMaterialReports(
  previous: MaterialReport | undefined,
  current: MaterialReport,
): MaterialReport {
  if (!previous) return current;
  // A job reports everything again after a retry, so entries already merged are skipped.
  const append = <T,>(before: T[], after: T[]): T[] => {
    const known = new Set(before.map((entry) => JSON.stringify(entry)));
    return [...before, ...after.filter((entry) => !known.has(JSON.stringify(entry)))];
  };
  return {
    documentos: append(previous.documentos, current.documentos),
    itens: append(previous.itens, current.itens),
    especificacoes: append(previous.especificacoes, current.especificacoes),
    divergencias: append(previous.divergencias, current.divergencias),
    itens_nao_quantificados: append(previous.itens_nao_quantificados, current.itens_nao_quantificados),
  };
}

export function pendingReasons(item: ReportItem): string[] {
  const reasons: string[] = [];
  if (item.quantidade === null || item.quantidade === undefined) reasons.push('sem quantidade');
  if (!item.unidade) reasons.push('sem unidade');
  if (item.confianca === 'baixa') reasons.push('baixa confiança');
  return reasons;
}

export function summarizeExtraction(report: MaterialReport, imported: number): string {
  return imported > 0
    ? `✨ ${imported} materiais de compra importados sem preço.`
    : `⚠️ Nenhum material de compra com quantidade foi encontrado.`;
}
