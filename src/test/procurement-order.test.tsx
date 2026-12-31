import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProcurementQueueView } from '../app/components/ProcurementQueueView';
import type { ProjectSummary } from '../app/components/OnboardingWizard';

describe('Materiais e Suprimentos', () => {
  it('ordena os materiais de cada categoria pelo nome', () => {
    const materials = ['Vergalhão 10mm', 'vergalhão 8mm', 'Areia', 'Óleo'].map((name) => ({
      id: name, name, quantity: 1, unit: 'un', estimatedUnitCost: 0, wasteFactorPercent: 0,
      projectType: 'structural',
    }));
    render(<ProcurementQueueView project={{ materials } as unknown as ProjectSummary} />);

    const box = screen.getByRole('region', { name: /Estrutural/ });
    fireEvent.click(within(box).getByRole('button', { name: /Estrutural/ }));

    const names = within(box).getAllByRole('row').slice(1)
      .map((row) => row.querySelector('td div')?.textContent);
    expect(names).toEqual(['Areia', 'Óleo', 'vergalhão 8mm', 'Vergalhão 10mm']);
  });
});
