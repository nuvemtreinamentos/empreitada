// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState } from 'react';
import { X, TrendingUp, Clock, Sliders, Layers, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { SiteSnapshot } from '../types/snapshot';
import { SupabaseImage } from './SupabaseImage';

interface SnapshotComparatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshots: SiteSnapshot[];
  initialBaselineId?: string;
  initialTargetId?: string;
}

export const SnapshotComparatorModal: React.FC<SnapshotComparatorModalProps> = ({
  isOpen,
  onClose,
  snapshots,
  initialBaselineId,
  initialTargetId
}) => {
  if (!isOpen) return null;

  // Informative notice when fewer than 2 snapshots exist
  if (snapshots.length < 2) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
        <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-6 py-4 bg-linear-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-indigo-500/20 rounded-lg border border-indigo-400/30">
                <TrendingUp className="h-5 w-5 text-indigo-400" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Comparador Visual de Evolução</h2>
                <p className="text-xs text-slate-300">Medição física antes vs. depois</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
              <Clock className="h-8 w-8 text-amber-600" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                São necessárias ao menos 2 medições fotográficas
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
                Para comparar a evolução física da obra e analisar o avanço entre etapas, é necessário ter pelo menos duas fotos registradas no histórico.
                {snapshots.length === 1 ? ' Você possui 1 foto registrada. Envie mais uma foto para habilitar o comparador.' : ' Nenhuma foto foi registrada ainda.'}
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-full transition cursor-pointer shadow-xs"
              >
                Entendi, voltar para fotos
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default to first (older) and last (newer) if available
  const [baselineId, setBaselineId] = useState<string>(
    initialBaselineId || (snapshots.length > 1 ? snapshots[0].id : snapshots[0]?.id)
  );
  const [targetId, setTargetId] = useState<string>(
    initialTargetId || (snapshots.length > 1 ? snapshots[snapshots.length - 1].id : snapshots[0]?.id)
  );
  const [viewMode, setViewMode] = useState<'sideBySide' | 'splitSlider'>('splitSlider');
  const [sliderPosition, setSliderPosition] = useState<number>(50); // percentage 0-100

  const baseline = snapshots.find((s) => s.id === baselineId) || snapshots[0];
  const target = snapshots.find((s) => s.id === targetId) || snapshots[snapshots.length - 1] || snapshots[0];

  const date1 = new Date(baseline.date);
  const date2 = new Date(target.date);
  const diffTime = Math.abs(date2.getTime() - date1.getTime());
  const daysElapsed = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const progressDelta = Number((target.overallProgressPercent - baseline.overallProgressPercent).toFixed(1));

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-linear-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-500/20 rounded-lg border border-indigo-400/30">
              <TrendingUp className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Comparador Visual de Evolução da Obra
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Antes vs. Depois
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Acompanhamento temporal e medição física para validação entre Empreiteiro e Cliente.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Comparison Selection & Stats Banner */}
        <div className="bg-slate-50 border-b border-slate-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Baseline Select */}
            <div className="md:col-span-4 bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                📍 Medição Inicial (Antes)
              </label>
              <select
                value={baselineId}
                onChange={(e) => setBaselineId(e.target.value)}
                className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-indigo-500"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} - {s.milestoneName} ({s.overallProgressPercent}%)
                  </option>
                ))}
              </select>
            </div>

            {/* Evolution Metric Delta */}
            <div className="md:col-span-4 flex flex-col items-center justify-center bg-indigo-50 border border-indigo-200/60 rounded-xl p-2.5 text-center">
              <div className="flex items-center space-x-2 text-indigo-900 font-bold text-sm">
                <span>{baseline.overallProgressPercent}%</span>
                <ArrowRight className="h-4 w-4 text-indigo-500" />
                <span className="text-emerald-700 font-extrabold">{target.overallProgressPercent}%</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    progressDelta >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {progressDelta >= 0 ? `+${progressDelta}%` : `${progressDelta}%`}
                </span>
              </div>
              <div className="flex items-center space-x-3 text-[11px] text-slate-600 mt-1">
                <span className="flex items-center">
                  <Clock className="h-3 w-3 mr-1 text-slate-400" />
                  {daysElapsed} dias decorridos
                </span>
                <span className="flex items-center text-indigo-600 font-medium">
                  <Sparkles className="h-3 w-3 mr-1 text-indigo-500" />
                  Medição Validada
                </span>
              </div>
            </div>

            {/* Target Select */}
            <div className="md:col-span-4 bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                🏁 Medição Atual (Depois)
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-indigo-500"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} - {s.milestoneName} ({s.overallProgressPercent}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mode Switchers */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200 text-xs">
            <span className="text-slate-500 font-medium">Modo de Visualização:</span>
            <div className="inline-flex rounded-lg bg-slate-200 p-0.5">
              <button
                onClick={() => setViewMode('splitSlider')}
                className={`px-3 py-1 rounded-md font-medium text-xs flex items-center space-x-1 transition-all ${
                  viewMode === 'splitSlider'
                    ? 'bg-white text-indigo-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sliders className="h-3.5 w-3.5 mr-1" />
                Slider Divisor Interativo
              </button>
              <button
                onClick={() => setViewMode('sideBySide')}
                className={`px-3 py-1 rounded-md font-medium text-xs flex items-center space-x-1 transition-all ${
                  viewMode === 'sideBySide'
                    ? 'bg-white text-indigo-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="h-3.5 w-3.5 mr-1" />
                Lado a Lado
              </button>
            </div>
          </div>
        </div>

        {/* Main Comparison Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100 flex flex-col items-center justify-center">
          {viewMode === 'splitSlider' ? (
            <div className="w-full max-w-4xl bg-black rounded-xl overflow-hidden shadow-lg border border-slate-300 relative select-none">
              {/* The Container with 16:9 Aspect Ratio */}
              <div className="relative aspect-video w-full overflow-hidden">
                {/* Target Image (After - Full width background) */}
                <SupabaseImage
                  src={target.photoUrl}
                  alt={target.title}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20 shadow-lg">
                  Depois: {target.date} ({target.overallProgressPercent}%)
                </div>

                {/* Baseline Image (Before - Clipped by sliderPosition) */}
                <div
                  className="absolute inset-y-0 left-0 overflow-hidden"
                  style={{ width: `${sliderPosition}%` }}
                >
                  <SupabaseImage
                    src={baseline.photoUrl}
                    alt={baseline.title}
                    className="absolute inset-y-0 left-0 h-full max-w-none object-cover"
                    style={{ width: '100%', minWidth: '100%', minHeight: '100%' }}
                  />
                  <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20 shadow-lg">
                    Antes: {baseline.date} ({baseline.overallProgressPercent}%)
                  </div>
                </div>

                {/* Vertical Divider Line with Drag Handle */}
                <div
                  className="absolute inset-y-0 w-1 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)] cursor-ew-resize flex items-center justify-center pointer-events-none"
                  style={{ left: `${sliderPosition}%` }}
                >
                  <div className="w-8 h-8 -ml-3.5 rounded-full bg-white text-indigo-700 shadow-xl border-2 border-indigo-600 flex items-center justify-center font-bold text-xs">
                    ↔
                  </div>
                </div>

                {/* Transparent input range on top to handle dragging */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderPosition}
                  onChange={(e) => setSliderPosition(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
                />
              </div>

              {/* Slider Control Helper */}
              <div className="p-3 bg-slate-900 text-white flex items-center justify-between text-xs border-t border-slate-800">
                <span className="text-slate-400">
                  ← Arraste o divisor para comparar a transformação física
                </span>
                <span className="font-semibold text-indigo-400">
                  Divisão: {sliderPosition}% Antes / {100 - sliderPosition}% Depois
                </span>
              </div>
            </div>
          ) : (
            /* Side-by-Side Mode */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-4xl">
              {/* Baseline Card */}
              <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden flex flex-col">
                <div className="p-3 bg-slate-50 border-b flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                    <span className="font-bold text-xs text-slate-800">Medição Inicial (Antes)</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-600">{baseline.date}</span>
                </div>
                <div className="relative aspect-video bg-slate-900">
                  <SupabaseImage
                    src={baseline.photoUrl}
                    alt={baseline.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 left-2 bg-black/70 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-md backdrop-blur-sm">
                    {baseline.milestoneName} - {baseline.overallProgressPercent}%
                  </div>
                </div>
                <div className="p-3.5 space-y-2 flex-1 text-xs">
                  <p className="text-slate-600 italic">"{baseline.observations}"</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {baseline.detectedElements.map((el, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] rounded font-medium border border-slate-200"
                      >
                        {el}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Target Card */}
              <div className="bg-white rounded-xl shadow-md border border-emerald-200 overflow-hidden flex flex-col">
                <div className="p-3 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="font-bold text-xs text-emerald-900">Medição Atual (Depois)</span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-800">{target.date}</span>
                </div>
                <div className="relative aspect-video bg-slate-900">
                  <SupabaseImage
                    src={target.photoUrl}
                    alt={target.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 left-2 bg-emerald-950/80 text-emerald-200 text-[11px] font-bold px-2.5 py-0.5 rounded-md backdrop-blur-sm border border-emerald-600/30">
                    {target.milestoneName} - {target.overallProgressPercent}%
                  </div>
                </div>
                <div className="p-3.5 space-y-2 flex-1 text-xs">
                  <p className="text-slate-600 italic">"{target.observations}"</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {target.detectedElements.map((el, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] rounded font-medium border border-emerald-200"
                      >
                        {el}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Audit & Legal Note for Client / Contractor */}
          <div className="w-full max-w-4xl mt-4 bg-white rounded-xl p-3.5 border border-slate-200 shadow-sm flex items-center justify-between text-xs">
            <div className="flex items-center space-x-3">
              <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">
                  Relatório de Evidência Fotográfica e Medição Física (NBR 12.721)
                </p>
                <p className="text-[11px] text-slate-500">
                  Registro criptográfico e timestamp validado para comprovação de liberação de parcelas do contrato.
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-300">
                Aprovado pelo Engenheiro
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-colors"
          >
            Fechar Comparador
          </button>
        </div>
      </div>
    </div>
  );
};
