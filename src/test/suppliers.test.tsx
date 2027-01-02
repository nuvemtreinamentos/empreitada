import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SuppliersManagementView } from '../app/components/SuppliersManagementView';

vi.mock('../app/services/userStorage', () => ({
  getUserStorage: () => ({ getItem: () => null, setItem: () => {} }),
}));
vi.mock('../app/services/supplierApi', () => ({
  listSuppliers: async () => [
    { id: 'sup-1', name: 'Meu depósito', category: 'Geral', contact: '1', leadTimeDays: 0, origin: 'user' },
    { id: 'plat-1', name: 'Loja da plataforma', category: 'Geral', contact: '2', leadTimeDays: 0, origin: 'platform' },
  ],
  importSuppliers: vi.fn(),
  saveSupplier: vi.fn(),
  deleteSupplier: vi.fn(),
}));

it('mostra fornecedores da plataforma como somente leitura junto aos do usuário', async () => {
  render(<SuppliersManagementView projects={[]} onBack={() => {}} />);

  expect(await screen.findByText('Loja da plataforma')).toBeTruthy();
  expect(screen.getByText('Meu depósito')).toBeTruthy();
  expect(screen.getByText('Da plataforma')).toBeTruthy();
  expect(screen.getAllByTitle('Editar fornecedor')).toHaveLength(1);
  expect(screen.getAllByTitle('Excluir fornecedor')).toHaveLength(1);
});
