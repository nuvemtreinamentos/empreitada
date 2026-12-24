import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GanttView } from '../app/components/GanttView';
import { WeeklyReportModal } from '../app/components/WeeklyReportModal';
import { ProjectSummary } from '../app/components/ProjectListView';
import { calculateExecutedProgress } from '../app/utils/projectProgress';
import { calculateProjectFinancialBreakdown, DEFAULT_CONTRACTOR_PRICING_SETTINGS } from '../app/types/contractorPricing';
import * as apiClient from '../app/services/apiClient';
import { searchRealHousingProperties } from '../app/services/housingService';

const project: ProjectSummary = {
  id: 'real', name: 'Obra real', code: 'OBR', typology: '', location: '',
  state: '', status: 'planning', progress: 0, budgetTotal: 0, budgetSpent: 0,
  areaSqm: 0, startDate: '', expectedEndDate: '', activeWorkers: 0,
  currentMilestone: '', criticalPathSlackDays: 0, indexReference: '',
  milestones: [],
};

describe('dados reais da obra', () => {
  afterEach(() => vi.restoreAllMocks());

  it('não transforma falha da busca de imóveis em lista vazia bem-sucedida', async () => {
    vi.spyOn(apiClient, 'apiFetch').mockResolvedValue(new Response('', { status: 503 }));
    await expect(searchRealHousingProperties({
      city: 'Campinas', state: 'SP', radiusKm: 10, maxRent: 3000, minCapacity: 4,
    })).rejects.toThrow('503');
  });

  it('recusa resposta inválida de imóveis em vez de inventar resultado vazio', async () => {
    vi.spyOn(apiClient, 'apiFetch').mockResolvedValue(new Response('{}', { status: 200 }));
    await expect(searchRealHousingProperties({
      city: 'Campinas', state: 'SP', radiusKm: 10, maxRent: 3000, minCapacity: 4,
    })).rejects.toThrow('Resposta inválida');
  });

  it('não inventa etapas para o cronograma vazio', () => {
    render(<GanttView project={project} />);
    expect(screen.getByText('Nenhuma etapa cadastrada para esta obra.')).toBeVisible();
    expect(screen.queryByText(/terraplenagem/i)).not.toBeInTheDocument();
  });

  it('não atribui progresso a uma etapa sem percentual informado', () => {
    expect(calculateExecutedProgress([{ id: '1', name: 'Etapa', weight: 100, status: 'in_progress' }])).toBe(0);
    expect(calculateExecutedProgress([{ id: '1', name: 'Etapa', weight: 0, status: 'completed' }])).toBe(0);
  });

  it('atualiza o progresso com o valor informado', () => {
    const update = vi.fn();
    render(<GanttView project={{ ...project, milestones: [{ id: 'm1', name: 'Fundação', weight: 100, status: 'pending' }] }} onUpdateMilestones={update} />);
    fireEvent.change(screen.getByLabelText('Avanço de Fundação'), { target: { value: '40' } });
    expect(update).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'm1', progressPercent: 40, status: 'in_progress' })],
      40,
      'Fundação',
    );
  });
  it('exibe custo da etapa salva e o preserva ao registrar avanço', () => {
    const update = vi.fn();
    render(<GanttView project={{ ...project, milestones: [{ id: 'm1', name: 'Projetos', weight: 5, plannedCost: 5000 }] }} onUpdateMilestones={update} />);
    expect(screen.getByText(/Custo previsto: R\$ 5\.000,00/)).toBeVisible();
    fireEvent.change(screen.getByLabelText('Avanço de Projetos'), { target: { value: '20' } });
    expect(update).toHaveBeenCalledWith(
      [expect.objectContaining({ plannedCost: 5000, weight: 5, progressPercent: 20 })], 20, 'Projetos',
    );
  });

  it('não usa valores fictícios na precificação', () => {
    const result = calculateProjectFinancialBreakdown(undefined, [], DEFAULT_CONTRACTOR_PRICING_SETTINGS);
    expect(result.areaM2).toBe(0);
    expect(result.totalConstructionAmount).toBe(0);
  });

  it('abre WhatsApp somente com número válido e relatório sem afirmações fictícias', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<WeeklyReportModal project={project} onClose={() => {}} />);
    expect(screen.queryByText(/Thiago F\\.|506\\.123|verificado para todo/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /abrir relatório no whatsapp/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('código do país');
    expect(open).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/whatsapp do cliente/i), { target: { value: '+55 11 99999-9999' } });
    fireEvent.click(screen.getByRole('button', { name: /abrir relatório no whatsapp/i }));
    expect(open).toHaveBeenCalledOnce();
    const url = new URL(String(open.mock.lastCall?.[0]));
    expect(url.hostname).toBe('wa.me');
    expect(url.pathname).toBe('/5511999999999');
    expect(url.searchParams.get('text')).toContain('Obra real');
    expect(url.searchParams.get('text')).not.toMatch(/Thiago|conformidade/i);
    expect(screen.getByText(/envio recorrente automático ainda não está configurado/i)).toBeVisible();
  });
});
