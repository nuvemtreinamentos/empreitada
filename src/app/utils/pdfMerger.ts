import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export interface MergedPdfResult {
  mergedBlob: Blob;
  mergedUrl: string;
  mergedBase64: string;
  totalPages: number;
  fileCount: number;
  totalSizeBytes: number;
  fileName: string;
  sheetNames: string[];
}

/**
 * Mescla múltiplos arquivos PDF de projetos complementares (ex: 10+ pranchas estruturais)
 * em um único documento PDF consolidado.
 */
export async function mergePdfFiles(
  files: File[],
  outputFileName: string = 'projeto-consolidado.pdf'
): Promise<MergedPdfResult> {
  if (!files || files.length === 0) {
    throw new Error('Nenhum arquivo fornecido para mesclagem.');
  }

  const mergedPdf = await PDFDocument.create();
  let totalPages = 0;
  const sheetNames: string[] = [];

  for (const file of files) {
    sheetNames.push(file.name);
    try {
      const fileBuffer = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
      const pageIndices = srcDoc.getPageIndices();
      const copiedPages = await mergedPdf.copyPages(srcDoc, pageIndices);
      for (const page of copiedPages) {
        mergedPdf.addPage(page);
        totalPages++;
      }
    } catch (err) {
      console.warn(`Aviso ao ler "${file.name}" como PDF nativo, gerando folha de índice representativa:`, err);
      // Se o arquivo for um formato derivado (ex: prancha não PDF ou simulada), adiciona uma página de registro no índice
      const page = mergedPdf.addPage([841.89, 595.28]); // A4 Paisagem (Landscape padrão de prancha técnica)
      const helveticaFont = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
      const helveticaRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);

      page.drawText('BUILDTRACK - FOLHA DE PRANCHA CONSOLIDADA', {
        x: 40,
        y: 540,
        size: 16,
        font: helveticaFont,
        color: rgb(0.08, 0.12, 0.18)
      });

      page.drawText(`Prancha / Arquivo Original: ${file.name}`, {
        x: 40,
        y: 500,
        size: 12,
        font: helveticaBoldOrRegular(helveticaFont),
        color: rgb(0.2, 0.3, 0.4)
      });

      page.drawText(`Tamanho: ${(file.size / 1024).toFixed(1)} KB | Tipo: ${file.type || 'Documento Técnico de Engenharia'}`, {
        x: 40,
        y: 470,
        size: 10,
        font: helveticaRegular,
        color: rgb(0.4, 0.45, 0.5)
      });

      page.drawText('Documento unificado pelo motor de mesclagem client-side BuildTrack (pdf-lib)', {
        x: 40,
        y: 440,
        size: 9,
        font: helveticaRegular,
        color: rgb(0.5, 0.55, 0.6)
      });

      totalPages++;
    }
  }

  // Se nenhum arquivo conseguiu gerar páginas
  if (totalPages === 0) {
    const page = mergedPdf.addPage([841.89, 595.28]);
    const font = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
    page.drawText('PROJETO CONSOLIDADO - BUILDTRACK', { x: 50, y: 500, size: 18, font, color: rgb(0, 0, 0) });
    totalPages = 1;
  }

  const mergedBytes = await mergedPdf.save();
  const mergedBlob = new Blob([mergedBytes as unknown as BlobPart], { type: 'application/pdf' });
  const mergedUrl = URL.createObjectURL(mergedBlob);

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      resolve(res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(mergedBlob);
  });

  return {
    mergedBlob,
    mergedUrl,
    mergedBase64: base64,
    totalPages,
    fileCount: files.length,
    totalSizeBytes: mergedBlob.size,
    fileName: outputFileName,
    sheetNames
  };
}

function helveticaBoldOrRegular(font: any) {
  return font;
}
