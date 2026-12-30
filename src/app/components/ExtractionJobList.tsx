import React from 'react';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import type { MaterialExtractionJobStatus, MaterialExtractionUnitStatus } from '../services/materialExtraction';

const JOB_LABELS: Record<MaterialExtractionJobStatus['status'], string> = {
  queued: 'Aguardando processamento',
  processing: 'Processando',
  completed: 'Concluído',
  partial: 'Concluído parcialmente',
  failed: 'Falhou',
};

const UNIT_STATES = {
  queued: { label: 'Na fila', Icon: Clock, color: 'text-slate-500' },
  processing: { label: 'Processando', Icon: Loader2, color: 'text-amber-700' },
  completed: { label: 'Processado', Icon: CheckCircle2, color: 'text-emerald-700' },
  failed: { label: 'Falhou', Icon: XCircle, color: 'text-rose-700' },
};

const ERRORS: Record<string, string> = {
  invalid_response: 'Não foi possível ler os materiais deste arquivo.',
  service_unavailable: 'Serviço de extração indisponível. Envie o arquivo novamente.',
  processing_failed: 'Erro no processamento. Envie o arquivo novamente.',
  file_unavailable: 'O arquivo não está mais disponível. Envie-o novamente.',
};

// Files being worked on come first, so they are visible without scrolling.
const ORDER = { processing: 0, failed: 1, queued: 2, completed: 3 };

function FileRow({ unit }: { unit: MaterialExtractionUnitStatus }) {
  const { label, Icon, color } = UNIT_STATES[unit.status];
  const retrying = unit.status === 'queued' && unit.attempts > 0;
  return (
    <li className="py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-slate-700" title={unit.fileName}>{unit.fileName}</span>
        <span className={`flex shrink-0 items-center gap-1 font-semibold ${color}`}>
          <Icon className={`h-3.5 w-3.5 ${unit.status === 'processing' ? 'animate-spin' : ''}`} />
          {retrying ? 'Aguardando nova tentativa' : label}
        </span>
      </div>
      {unit.status === 'failed' && (
        <p className="mt-0.5 text-rose-700">{ERRORS[unit.errorCode ?? ''] ?? ERRORS.processing_failed}</p>
      )}
    </li>
  );
}

function JobCard({ job }: { job: MaterialExtractionJobStatus }) {
  const active = job.status === 'queued' || job.status === 'processing';
  const count = (status: MaterialExtractionUnitStatus['status']) =>
    job.units.filter((unit) => unit.status === status).length;
  const processing = count('processing');
  const queued = count('queued');
  const done = job.completedUnits + job.failedUnits;
  const summary = [
    `${job.completedUnits} de ${job.totalUnits} ${job.totalUnits === 1 ? 'arquivo processado' : 'arquivos processados'}`,
    processing > 0 && `${processing} em processamento`,
    queued > 0 && `${queued} na fila`,
    job.failedUnits > 0 && `${job.failedUnits} com falha`,
  ].filter(Boolean).join(' · ');

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
      <span className="font-bold text-slate-800">{JOB_LABELS[job.status]}</span>
      <p className="mt-1 text-slate-600">{summary}</p>
      <div
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={job.totalUnits}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-amber-500 transition-all"
          style={{ width: `${job.totalUnits ? (done / job.totalUnits) * 100 : 0}%` }}
        />
      </div>
      {active && job.estimatedCompletionAt && (
        <p className="mt-2 text-slate-500">
          Previsão de término: {new Date(job.estimatedCompletionAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </p>
      )}
      <details className="mt-2" open={job.status !== 'completed'}>
        <summary className="cursor-pointer font-semibold text-slate-700">Arquivos</summary>
        <ul className="mt-1 max-h-60 divide-y divide-slate-200 overflow-y-auto pr-1">
          {[...job.units]
            .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.fileName.localeCompare(b.fileName, 'pt-BR', { numeric: true }))
            .map((unit) => <FileRow key={unit.id} unit={unit} />)}
        </ul>
      </details>
      {(job.status === 'completed' || job.status === 'partial') && (
        <p className="mt-2 text-emerald-700">Resultado disponível para revisão.</p>
      )}
    </div>
  );
}

export function ExtractionJobList({ jobs }: { jobs: MaterialExtractionJobStatus[] }) {
  if (jobs.length === 0) return null;
  return (
    <div className="space-y-2" aria-label="Status das extrações">
      {jobs.map((job) => <JobCard key={job.id} job={job} />)}
    </div>
  );
}
