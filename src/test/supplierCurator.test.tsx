import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SupplierCuratorView } from '../app/components/SupplierCuratorView';
import { decideProposal } from '../app/services/supplierCuratorApi';

vi.mock('../app/services/supplierCuratorApi', () => ({
  getCuratorOverview: async () => ({
    cidades: [], categorias: [], categoriasCatalogo: [], execucoes: [], pendencias: [],
    propostas: [{
      id: 'p1', tipo: 'criar', identificador_tipo: 'cnpj', identificador: '11222333000181', justificativa: 'Fonte oficial',
      confianca: 0.9, dados: { nome: 'Depósito Central', fontes: [{ fonte: 'Site', url: 'javascript:alert(1)', data_verificacao: '2026-01-01' }] },
    }],
  }),
  decideProposal: vi.fn(async () => {}),
  resolvePending: vi.fn(),
  saveCuratorCategory: vi.fn(),
  saveCuratorCity: vi.fn(),
  startCuratorRun: vi.fn(),
}));

it('aprova uma proposta e não cria link para URL que não seja http', async () => {
  render(<SupplierCuratorView />);

  fireEvent.click(await screen.findByRole('button', { name: 'Aprovar' }));

  await waitFor(() => expect(decideProposal).toHaveBeenCalledWith('p1', true));
  expect(screen.queryByRole('link')).toBeNull();
});
