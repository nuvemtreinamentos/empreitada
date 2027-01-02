import { apiFetch } from './apiClient';
import type { Supplier } from '../types/supplier';

async function call(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const response = await apiFetch(`/api/suppliers${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.detail || `Não foi possível acessar os fornecedores (erro ${response.status}).`);
  }
  return response;
}

/** Fornecedores do usuário primeiro, seguidos dos da plataforma. */
export async function listSuppliers(): Promise<Supplier[]> {
  const list = await (await call('')).json();
  return [...list.own, ...list.platform];
}

export async function saveSupplier(supplier: Supplier): Promise<Supplier> {
  return (await call(`/${encodeURIComponent(supplier.id)}`, 'PUT', supplier)).json();
}

export async function deleteSupplier(id: string): Promise<void> {
  await call(`/${encodeURIComponent(id)}`, 'DELETE');
}

export async function importSuppliers(suppliers: Supplier[]): Promise<void> {
  await call('/import', 'POST', suppliers);
}
