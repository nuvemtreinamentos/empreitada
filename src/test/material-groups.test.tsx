import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MaterialGroups } from '../app/components/MaterialGroups';
import type { MaterialItem } from '../app/components/OnboardingWizard';

const item = (name: string, extra: Partial<MaterialItem>): MaterialItem => ({
  id: name, name, quantity: 1, unit: 'un', estimatedUnitCost: 0, wasteFactorPercent: 0, ...extra,
});

afterEach(cleanup);

describe('MaterialGroups', () => {
  it('puts each project type in its own box, including items saved without a type', () => {
    render(
      <MaterialGroups items={[
        item('Porta', { projectType: 'executive' }),
        item('Estaca', { sourceProject: 'PROJETO FUNDAÇÕES.pdf' }),
        item('Cabo', { category: 'Elétrico' }),
        item('Porcelanato', { sourceProject: 'revestimentos.pdf' }),
      ]}>
        {(group) => <ul>{group.map((material) => <li key={material.id}>{material.name}</li>)}</ul>}
      </MaterialGroups>,
    );

    const contents = screen.getAllByRole('region').map((box) => [
      box.getAttribute('aria-label'),
      within(box).getAllByRole('listitem').map((row) => row.textContent),
    ]);

    expect(contents).toEqual([
      ['Projeto Executivo / Arquitetônico', ['Porta']],
      ['Projeto Estrutural / Fundações', ['Estaca']],
      ['Projeto Elétrico', ['Cabo']],
      ['Outros Projetos', ['Porcelanato']],
    ]);
  });
});
