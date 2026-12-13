import React from 'react';
import { X, Download, ExternalLink, FileText, Layers } from 'lucide-react';

interface PdfViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  pdfUrl: string | null;
  fileName: string;
  totalPages?: number;
  totalSizeFormatted?: string;
  sheetNames?: string[];
}

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({
  isOpen,
  onClose,
  title,
  pdfUrl,
  fileName,
  totalPages = 1,
  totalSizeFormatted = '',
  sheetNames = []
}) => {
  if (!isOpen || !pdfUrl) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-5xl h-[88vh] rounded-2xl shadow-2xl flex flex-col border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center space-x-3 truncate">
            <div className="p-2 bg-amber-500 text-slate-950 rounded-lg flex-shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="truncate">
              <div className="flex items-center space-x-2">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {title}
                </h3>
                <span className="hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  <Layers className="h-3 w-3" />
                  <span>{totalPages} {totalPages === 1 ? 'página' : 'páginas unificadas'}</span>
                </span>
                {totalSizeFormatted && (
                  <span className="hidden md:inline text-xs text-slate-400">
                    ({totalSizeFormatted})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {fileName} {sheetNames.length > 1 ? `• ${sheetNames.length} arquivos mesclados` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 flex-shrink-0">
            {/* Download Button */}
            <a
              href={pdfUrl}
              download={fileName}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg shadow-sm transition"
              title="Baixar arquivo PDF consolidado"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Baixar PDF</span>
            </a>

            {/* Open in new tab */}
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition"
              title="Abrir em tela cheia na nova aba"
            >
              <ExternalLink className="h-4 w-4" />
            </a>

            {/* Close */}
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition"
              title="Fechar visualizador"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sheet Names Bar (if multiple sheets were merged) */}
        {sheetNames.length > 1 && (
          <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 text-xs flex items-center space-x-2 overflow-x-auto">
            <span className="text-[11px] font-bold text-slate-500 flex-shrink-0">Pranchas mescladas:</span>
            <div className="flex items-center space-x-1.5">
              {sheetNames.map((name, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700 font-medium whitespace-nowrap shadow-2xs"
                  title={name}
                >
                  <span className="text-amber-600 font-bold mr-1">#{idx + 1}</span>
                  <span className="truncate max-w-[140px]">{name}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Embedded PDF Viewer */}
        <div className="flex-1 w-full bg-slate-200 relative overflow-hidden">
          <iframe
            src={`${pdfUrl}#toolbar=1&navpanes=1`}
            className="w-full h-full border-0"
            title={`PDF - ${title}`}
          />
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Visualizando documento com tecnologia nativa do navegador via Blob URL
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-lg transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
