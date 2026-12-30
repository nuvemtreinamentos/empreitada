import { afterEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../app/services/apiClient';
import {
  MaterialReport,
  applyExtractionJob,
  splitIntoBatches,
  startMaterialExtractionBatches,
  extractMaterials,
  mergeMaterialReports,
  toMaterialItems,
  withProjectTypes,
} from '../app/services/materialExtraction';

const report: MaterialReport = {
  documentos: [],
  itens: [
    { descricao: 'Porta', codigo: 'P1', quantidade: 3, unidade: 'un', papel: 'compra', fontes: [{ arquivo: 'arq.pdf' }] },
    { descricao: 'Porta P1 no quadro', quantidade: 3, unidade: 'un', papel: 'detalhamento' },
    { descricao: 'Piso', quantidade: null, unidade: 'm2', papel: 'compra' },
  ],
  especificacoes: [],
  divergencias: [],
  itens_nao_quantificados: [],
};

afterEach(() => vi.restoreAllMocks());

const upload = (index: number, size = 10) => {
  const file = new File(['x'], `p${index}.pdf`);
  Object.defineProperty(file, 'size', { value: size });
  return { file, category: 'Executivo' };
};
const queued = (id: string) => ({
  id, status: 'queued', createdAt: '', totalUnits: 1, completedUnits: 0, failedUnits: 0,
  progressPercent: 0, resultPendingReview: false, units: [],
});

describe('envio em lotes', () => {
  it('respeita os limites de quantidade e tamanho do servidor', () => {
    expect(splitIntoBatches(Array.from({ length: 21 }, (_, i) => upload(i))).map((batch) => batch.length))
      .toEqual([20, 1]);
    const heavy = 60 * 1024 * 1024;
    expect(splitIntoBatches([upload(1, heavy), upload(2, heavy)])).toHaveLength(2);
  });

  it('mantém os lotes aceitos e informa o motivo do lote rejeitado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(apiClient, 'apiFetch')
      .mockResolvedValueOnce(Response.json(queued('a'), { status: 202 }))
      .mockResolvedValueOnce(Response.json({ error: 'Arquivo inválido: p20.pdf.' }, { status: 400 }));

    const result = await startMaterialExtractionBatches(Array.from({ length: 21 }, (_, i) => upload(i)), {});

    expect(result.jobs.map((job) => job.id)).toEqual(['a']);
    expect([result.accepted.length, result.rejected.length]).toEqual([20, 1]);
    expect(result.error).toBe('Arquivo inválido: p20.pdf.');
  });

  it('não expõe detalhes de falhas internas', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(apiClient, 'apiFetch').mockResolvedValue(Response.json({ error: 'Npgsql timeout' }, { status: 500 }));

    const result = await startMaterialExtractionBatches([upload(1)], {});

    expect(result.error).toBe('Não foi possível iniciar a extração no momento. Tente novamente.');
  });

  it('aplica o resultado de um job uma única vez', () => {
    const job = { ...queued('j'), status: 'completed' as const, report };
    const once = applyExtractionJob({ materials: [] }, job);

    expect(once.materials.map((item) => item.id)).toEqual(['ai-material-list-j-0']);
    expect(applyExtractionJob(once, job).materials).toEqual(once.materials);
  });
});

describe('material extraction', () => {
  it('soma relatórios incrementais sem incluir a extração anterior novamente', () => {
    const electrical = {
      ...report,
      itens: [report.itens[0]],
    };
    const foundation = {
      ...report,
      itens: [report.itens[1]],
    };

    const merged = mergeMaterialReports(electrical, foundation);

    expect(merged.itens).toEqual([report.itens[0], report.itens[1]]);
  });

  it('imports only quantified purchase items, without inventing price or waste', () => {
    expect(toMaterialItems(report, 1)).toEqual([
      {
        id: 'ai-material-list-1-0', name: 'P1 - Porta', category: 'Geral', quantity: 3, unit: 'un',
        estimatedUnitCost: 0, wasteFactorPercent: 0, sourceProject: 'arq.pdf', projectType: 'executive',
      },
    ]);
  });

  it('types each item by the upload slot of its file, not by its name or material', () => {
    const tagged = withProjectTypes({
      ...report,
      itens: [
        { descricao: 'Porcelanato', quantidade: 10, unidade: 'm²', papel: 'compra', fontes: [{ arquivo: 'Estrutural.pdf' }] },
        { descricao: 'Aço CA-50', categoria: 'Aço', quantidade: 5, unidade: 'kg', papel: 'compra', fontes: [{ arquivo: 'p01.pdf' }] },
      ],
    }, [
      { fileName: 'estrutural.pdf', category: 'Outros Projetos' },
      { fileName: 'p01.pdf', category: 'Projeto Estrutural / Fundações' },
    ]);

    expect(toMaterialItems(tagged, 1).map((item) => item.projectType)).toEqual(['other', 'structural']);
  });

  it('sends the original files and polls until the report is ready', async () => {
    const fetch = vi.spyOn(apiClient, 'apiFetch')
      .mockResolvedValueOnce(Response.json({
        id: 'x',
        status: 'queued',
        totalUnits: 1,
        completedUnits: 0,
        failedUnits: 0,
        progressPercent: 0,
        resultPendingReview: true,
        units: [],
      }, { status: 202 }))
      .mockResolvedValueOnce(Response.json({ error: 'instável' }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({
        id: 'x',
        status: 'completed',
        totalUnits: 1,
        completedUnits: 1,
        failedUnits: 0,
        progressPercent: 100,
        resultPendingReview: true,
        units: [],
        report,
      }));
    const file = new File(['%PDF-1.7'], 'arq.pdf', { type: 'application/pdf' });

    await expect(extractMaterials([{ file, category: 'Executivo' }], { projectName: 'Obra' }, 1)).resolves.toEqual(report);

    const form = fetch.mock.calls[0]?.[1]?.body as FormData;
    expect((form.get('files') as File).name).toBe('arq.pdf');
    expect(form.get('categories')).toBe('Executivo');
    expect(fetch).toHaveBeenLastCalledWith('/api/material-list/extractions/x');
  });

  it('exibe uma mensagem amigável em vez de detalhes internos do servidor', async () => {
    vi.spyOn(apiClient, 'apiFetch').mockResolvedValue(
      Response.json({ id: 'x', status: 'failed', error: 'Sem credencial' }, { status: 202 }),
    );
    await expect(extractMaterials([], {}, 1)).rejects.toThrow('Nenhum dado foi importado');
  });
});
