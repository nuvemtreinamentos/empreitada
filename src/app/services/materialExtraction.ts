import { apiFetch } from './apiClient';
import type { MaterialItem } from '../components/OnboardingWizard';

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
  projectName?: string;
  typology?: string;
  totalAreaM2?: number | null;
  floorsCount?: number | null;
}

const MAX_CONSECUTIVE_ERRORS = 5;
const MAX_WAIT_MS = 20 * 60 * 1000;

async function readError(response: Response): Promise<string> {
  await response.json().catch(() => null);
  return "Não foi possível iniciar a extração no momento. Tente novamente.";
}

/** Sends the original files to the extraction agent and waits for its report. */
export async function extractMaterials(
  files: { file: File; category: string }[],
  context: ExtractionContext,
  pollMs = 2000,
): Promise<MaterialReport> {
  const form = new FormData();
  for (const { file, category } of files) {
    form.append('files', file, file.name);
    form.append('categories', category);
  }
  for (const [key, value] of Object.entries(context)) {
    if (value !== null && value !== undefined && value !== '') form.append(key, String(value));
  }

  const started = await apiFetch('/api/material-list/extractions', { method: 'POST', body: form });
  if (!started.ok) throw new Error(await readError(started));
  let extraction: Extraction = await started.json();

  const deadline = Date.now() + MAX_WAIT_MS;
  let errors = 0;
  let pollDelayMs = pollMs;
  while (extraction.status === 'running') {
    if (Date.now() > deadline) throw new Error('A extração está demorando além do esperado. Tente novamente mais tarde.');
    await new Promise((resolve) => setTimeout(resolve, pollDelayMs));
    try {
      const response = await apiFetch(`/api/material-list/extractions/${extraction.id}`);
      if (!response.ok) throw new Error(await readError(response));
      extraction = await response.json();
      errors = 0;
      pollDelayMs = Math.min(pollDelayMs * 1.5, 8000);
    } catch (error) {
      if (++errors >= MAX_CONSECUTIVE_ERRORS) throw error;
    }
  }

  if (extraction.status !== 'completed' || !extraction.report) {
    throw new Error('Não foi possível concluir a extração. Nenhum dado foi importado.');
  }
  return extraction.report;
}

export const sourceFiles = (item: ReportItem): string =>
  [...new Set((item.fontes ?? []).map((source) => source.arquivo).filter(Boolean))].join(', ');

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
    }));
};

export function mergeMaterialReports(
  previous: MaterialReport | undefined,
  current: MaterialReport,
): MaterialReport {
  if (!previous) return current;
  return {
    documentos: [...previous.documentos, ...current.documentos],
    itens: [...previous.itens, ...current.itens],
    especificacoes: [...previous.especificacoes, ...current.especificacoes],
    divergencias: [...previous.divergencias, ...current.divergencias],
    itens_nao_quantificados: [
      ...previous.itens_nao_quantificados,
      ...current.itens_nao_quantificados,
    ],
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
