import React from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ExtractionJobList } from '../app/components/ExtractionJobList';
import type { MaterialExtractionUnitStatus } from '../app/services/materialExtraction';

afterEach(cleanup);

const unit = (
  fileName: string,
  status: MaterialExtractionUnitStatus['status'],
  extra: Partial<MaterialExtractionUnitStatus> = {},
): MaterialExtractionUnitStatus => ({
  id: fileName, fileName, category: 'Estrutural', status, attempts: 0, totalAttempts: 3, ...extra,
});

describe('extraction job list', () => {
  it('mostra o que está acontecendo com cada arquivo', () => {
    render(<ExtractionJobList jobs={[{
      id: 'j', status: 'processing', createdAt: '', totalUnits: 4, completedUnits: 1, failedUnits: 1,
      progressPercent: 25, resultPendingReview: true,
      units: [
        unit('F01.pdf', 'completed'),
        unit('F02.pdf', 'processing'),
        unit('F03.pdf', 'queued', { attempts: 1 }),
        unit('F04.pdf', 'failed', { errorCode: 'service_unavailable' }),
      ],
    }]} />);

    expect(screen.getByText('1 de 4 arquivos processados · 1 em processamento · 1 na fila · 1 com falha')).toBeTruthy();
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'F02.pdfProcessando',
      'F04.pdfFalhouServiço de extração indisponível. Envie o arquivo novamente.',
      'F03.pdfAguardando nova tentativa',
      'F01.pdfProcessado',
    ]);
    expect(within(rows[0]!).getByTitle('F02.pdf')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('2');
  });
});
