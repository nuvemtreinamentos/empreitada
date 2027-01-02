import { apiFetch } from './apiClient';

export interface CuratorCity { codigo_ibge: string; nome: string; uf: string; ativa: boolean; raio_km: number; vizinhas: string[] }
export interface CuratorCategory {
  nome: string; grupo: string; tipo: string; termos: string[]; sinonimos: string[]; cnaes: string[]; exige_registro: boolean;
}
export interface CuratorProposal {
  id: string; tipo: string; identificador_tipo: string; identificador: string; justificativa: string; confianca: number;
  dados: {
    nome: string;
    mei?: boolean;
    categorias?: string[];
    contato_comercial?: { telefone?: string; email?: string; site?: string; endereco?: string };
    cidades_atendidas?: { nome: string; uf: string; relacao: string; evidencia?: string }[];
    fontes?: { fonte: string; url?: string; data_verificacao: string }[];
  };
}
export interface CuratorOverview {
  cidades: CuratorCity[];
  categorias: CuratorCategory[];
  categoriasCatalogo: { nome: string }[];
  execucoes: { id: string; competencia: string; status: string; lotes: number; concluidos: number; custo_centavos: number; erro?: string }[];
  propostas: CuratorProposal[];
  pendencias: { id: string; motivo: string; descricao: string }[];
}

async function call(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const response = await apiFetch(`/api/supplier-curator${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.detail || `Não foi possível acessar o curador (erro ${response.status}).`);
  }
  return response;
}

/** Verdadeiro somente com o curador ligado e para o administrador dele. */
export async function curatorEnabled(): Promise<boolean> {
  try {
    return (await (await call('/status')).json()).enabled === true;
  } catch {
    return false;
  }
}

export const getCuratorOverview = async (): Promise<CuratorOverview> => (await call('')).json();
export const saveCuratorCity = (city: Omit<CuratorCity, 'codigo_ibge' | 'raio_km'> & { codigoIbge: string; raioKm: number }) =>
  call('/cities', 'PUT', city);
export const saveCuratorCategory = (category: Omit<CuratorCategory, 'exige_registro'> & { exigeRegistro: boolean }) =>
  call('/categories', 'PUT', category);
export const startCuratorRun = () => call('/runs', 'POST');
export const decideProposal = (id: string, approve: boolean) => call(`/proposals/${id}/${approve ? 'approve' : 'reject'}`, 'POST');
export const resolvePending = (id: string) => call(`/pendings/${id}/resolve`, 'POST');
