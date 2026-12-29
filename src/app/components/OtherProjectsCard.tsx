import React from 'react';
import { Eye, FileText, FolderPlus, Loader2, UploadCloud, X } from 'lucide-react';

export const OtherProjectsCard: React.FC<{
  files: { id: string; name: string }[];
  isMerging: boolean;
  canView: boolean;
  onUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (fileId?: string) => void;
  onView: () => void;
}> = ({ files, isMerging, canView, onUpload, onRemove, onView }) => {
  const input = (
    <input
      type="file"
      multiple
      accept=".pdf,.png,.jpg,.jpeg,.webp"
      aria-label="Anexar outros projetos"
      onChange={onUpload}
      className="hidden"
    />
  );

  return (
    <div className={`p-3 rounded-xl border space-y-2 ${files.length > 0 ? 'bg-slate-100 border-slate-400' : 'bg-white border-slate-200 hover:border-slate-400'}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-slate-200 text-slate-700 rounded-lg">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900">Outros Projetos</h4>
            <span className="text-[10px] text-slate-400">Revestimentos, gesso etc.</span>
          </div>
        </div>
        {files.length > 0 && (
          <button type="button" onClick={() => onRemove()} className="text-slate-400 hover:text-rose-600 p-0.5" title="Limpar todos os arquivos da categoria">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isMerging ? (
        <div className="flex items-center justify-center p-3 text-xs text-slate-700 space-x-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Consolidando PDFs...</span>
        </div>
      ) : files.length > 0 ? (
        <>
          <div className="text-[11px] bg-white p-2 rounded-lg border border-slate-200 space-y-1">
            <span className="font-bold text-slate-900">{files.length} {files.length === 1 ? 'arquivo' : 'arquivos'}</span>
            {canView && (
              <button type="button" onClick={onView} className="w-full flex items-center justify-center space-x-1 px-2 py-1 bg-slate-700 hover:bg-slate-800 text-white rounded-md font-semibold">
                <Eye className="h-3 w-3" />
                <span>Visualizar</span>
              </button>
            )}
            <div className="max-h-20 overflow-y-auto space-y-1">
              {files.map((file) => (
                <div key={file.id} className="flex items-center justify-between text-[10px] text-slate-600">
                  <span className="truncate" title={file.name}>{file.name}</span>
                  <button type="button" onClick={() => onRemove(file.id)} aria-label={`Remover ${file.name}`} className="text-slate-400 hover:text-rose-500 ml-1">×</button>
                </div>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-center space-x-1 p-1.5 border border-dashed border-slate-400 rounded-lg cursor-pointer text-[10px] font-semibold text-slate-700">
            <FolderPlus className="h-3 w-3" />
            <span>+ Anexar Mais</span>
            {input}
          </label>
        </>
      ) : (
        <label className="flex flex-col items-center justify-center p-3 border-2 border-dashed border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-center">
          <UploadCloud className="h-4 w-4 text-slate-400 mb-1" />
          <span className="text-[11px] font-semibold text-slate-700">Anexar PDFs</span>
          <span className="text-[9px] text-slate-400">1 ou vários arquivos</span>
          {input}
        </label>
      )}
    </div>
  );
};
