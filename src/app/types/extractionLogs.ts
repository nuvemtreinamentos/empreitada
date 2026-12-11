export interface PageExtractionLog {
  pageNumber: number;
  width: number;
  height: number;
  wordCount: number;
  sampleText: string;
  scheduleDetected?: string;
}

export interface PdfPigLog {
  fileName: string;
  documentType: string;
  totalPages: number;
  extractedCharCount: number;
  extractionDurationMs: number;
  success: boolean;
  errorMessage?: string;
  pages: PageExtractionLog[];
  rawExtractedText: string;
  cadReconstructionOutput: string;
}

export interface LlmLog {
  modelUsed: string;
  provider: string;
  systemPrompt: string;
  userPrompt: string;
  rawResponse: string;
  durationMs: number;
  success: boolean;
  itemsParsedCount: number;
  warnings: string[];
}

export interface DocumentExtractionLog {
  documentId: string;
  fileName: string;
  documentType: string;
  processedAt: string;
  pdfPigLog?: PdfPigLog;
  llmLog?: LlmLog;
  itemsExtractedCount: number;
}
