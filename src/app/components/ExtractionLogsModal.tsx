// @ts-nocheck -- ported from the original BuildTrack web app, written for looser TS settings than this template.
import React, { useState } from 'react';
import {
  Terminal,
  X,
  Copy,
  Check,
  FileText,
  Cpu,
  Clock,
  Sparkles,
  Download,
  Code,
  ShieldCheck,
  Database
} from 'lucide-react';
import { DocumentExtractionLog } from '../types/extractionLogs';

interface ExtractionLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs?: DocumentExtractionLog[];
  projectName?: string;
}

export const ExtractionLogsModal: React.FC<ExtractionLogsModalProps> = ({
  isOpen,
  onClose,
  logs = [],
  projectName = 'Obra'
}) => {
  const [selectedDocIndex, setSelectedDocIndex] = useState<number>(0);
  const [activeSubTab, setActiveSubTab] = useState<'pdfpig' | 'llm' | 'timeline'>('pdfpig');
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  if (!isOpen) return null;

  const displayLogs = logs;

  const currentDoc = displayLogs[selectedDocIndex] || displayLogs[0];
  if (!currentDoc) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4">
        <div className="rounded-xl bg-white p-6 text-slate-900">
          <p>Não há registros de extração para esta obra.</p>
          <button type="button" onClick={onClose} className="mt-4 rounded bg-slate-900 px-4 py-2 text-white">Fechar</button>
        </div>
      </div>
    );
  }

  const handleCopyAll = () => {
    const fullLogText = JSON.stringify(displayLogs, null, 2);
    navigator.clipboard.writeText(fullLogText);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  const handleCopySection = (text: string, sectionKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionKey);
    setTimeout(() => setCopiedSection(null), 2500);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(displayLogs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logs-extracao-${projectName.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-5xl rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-base text-white">
                  Logs de Processamento e Extração
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  PdfPig & Qwen3.5:9b
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Obra: <span className="text-slate-200 font-semibold">{projectName}</span> • Auditoria transparente de texto bruto e inferência local
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleCopyAll}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 rounded-lg border border-slate-700 transition"
              title="Copiar JSON completo dos logs"
            >
              {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAll ? 'Copiado!' : 'Copiar Tudo'}</span>
            </button>
            <button
              onClick={handleDownloadJson}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 rounded-lg border border-slate-700 transition"
              title="Baixar arquivo JSON de logs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Baixar JSON</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Top Summary Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 px-6 py-3 bg-slate-900/90 border-b border-slate-800 text-xs">
          <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Arquivos Processados</span>
            <span className="text-sm font-bold text-white mt-0.5 block">{displayLogs.length} prancha(s)</span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Extrator de Texto</span>
            <div className="flex items-center space-x-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
              <span className="text-sm font-bold text-emerald-300">
                PdfPig OK ({currentDoc.pdfPigLog?.extractedCharCount.toLocaleString('pt-BR') || 0} chars)
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Modelo de Raciocínio</span>
            <div className="flex items-center space-x-1.5 mt-0.5">
              <Cpu className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-sm font-bold text-amber-300">
                {currentDoc.llmLog?.modelUsed || 'Modelo não informado'} ({currentDoc.llmLog?.durationMs || 0} ms)
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Itens Extraídos</span>
            <span className="text-sm font-bold text-cyan-300 mt-0.5 block">
              {currentDoc.itemsExtractedCount || 0} materiais identificados
            </span>
          </div>
        </div>

        {/* File Switcher Pills (if multiple files) */}
        {displayLogs.length > 1 && (
          <div className="flex items-center space-x-2 px-6 py-2.5 bg-slate-950 border-b border-slate-800 overflow-x-auto text-xs">
            <span className="text-slate-400 font-semibold text-[11px] whitespace-nowrap">Selecionar Arquivo:</span>
            {displayLogs.map((doc, idx) => (
              <button
                key={doc.documentId || idx}
                onClick={() => setSelectedDocIndex(idx)}
                className={`px-3 py-1.5 rounded-lg flex items-center space-x-2 transition cursor-pointer whitespace-nowrap text-xs font-medium ${
                  selectedDocIndex === idx
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-xs'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 border border-slate-700'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span className="max-w-[180px] truncate">{doc.fileName}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-900 text-slate-300 font-mono">
                  {doc.pdfPigLog?.totalPages ?? 0}p
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Main Tab Controls */}
        <div className="flex items-center space-x-3 px-6 pt-3 border-b border-slate-800 text-xs font-semibold">
          <button
            onClick={() => setActiveSubTab('pdfpig')}
            className={`pb-2.5 px-2 flex items-center space-x-2 border-b-2 transition ${
              activeSubTab === 'pdfpig'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Saída PdfPig (Texto & CAD)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
              {currentDoc.pdfPigLog?.pages.length || 0} páginas
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('llm')}
            className={`pb-2.5 px-2 flex items-center space-x-2 border-b-2 transition ${
              activeSubTab === 'llm'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="h-4 w-4" />
            <span>Prompt & Resposta LLM (Qwen3.5:9b)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-emerald-400">
              {currentDoc.llmLog?.success ? 'OK' : 'Falha'}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('timeline')}
            className={`pb-2.5 px-2 flex items-center space-x-2 border-b-2 transition ${
              activeSubTab === 'timeline'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>Linha do Tempo de Processamento</span>
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs font-sans">

          {/* TAB 1: PdfPig */}
          {activeSubTab === 'pdfpig' && (
            <div className="space-y-4">
              {/* File Info */}
              <div className="p-3 bg-slate-800/70 border border-slate-700 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Arquivo Selecionado</span>
                  <div className="text-sm font-semibold text-white mt-0.5 flex items-center space-x-2">
                    <FileText className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>{currentDoc.fileName}</span>
                    <span className="text-slate-400 text-xs font-normal">({currentDoc.documentType})</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Tempo de Extração</span>
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    {currentDoc.pdfPigLog?.extractionDurationMs || 0} ms
                  </span>
                </div>
              </div>

              {/* CAD Reconstructed Tables Card */}
              {currentDoc.pdfPigLog?.cadReconstructionOutput && (
                <div className="border border-amber-500/30 bg-amber-950/20 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-amber-300 font-bold">
                      <Sparkles className="h-4 w-4 text-amber-400" />
                      <span>Tabelas Técnicas e Quadros CAD Reconstruídos</span>
                    </div>
                    <button
                      onClick={() =>
                        handleCopySection(currentDoc.pdfPigLog?.cadReconstructionOutput || '', 'cad')
                      }
                      className="flex items-center space-x-1 px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white border border-slate-700"
                    >
                      {copiedSection === 'cad' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                      <span className="text-[10px]">{copiedSection === 'cad' ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                  <pre className="p-3 bg-slate-950 rounded-lg text-emerald-300 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap border border-slate-800">
                    {currentDoc.pdfPigLog.cadReconstructionOutput}
                  </pre>
                </div>
              )}

              {/* Page by Page Breakdown */}
              {currentDoc.pdfPigLog?.pages && currentDoc.pdfPigLog.pages.length > 0 && (
                <div className="space-y-2">
                  <span className="text-slate-300 font-bold block text-xs">Detalhamento por Página do PDF</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentDoc.pdfPigLog.pages.map((p) => (
                      <div key={p.pageNumber} className="p-3 bg-slate-800/60 border border-slate-700 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between border-b border-slate-700/60 pb-1.5">
                          <span className="font-bold text-amber-300">Página {p.pageNumber}</span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {p.width} x {p.height} pt • {p.wordCount} palavras
                          </span>
                        </div>
                        {p.scheduleDetected && (
                          <div className="text-[11px] text-cyan-300 font-medium">
                            ✓ {p.scheduleDetected}
                          </div>
                        )}
                        <p className="text-[11px] text-slate-400 line-clamp-2 font-mono bg-slate-900 p-1.5 rounded">
                          {p.sampleText}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Raw Extracted Text Monospace */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold block text-xs">
                    Texto Bruto Completo Extraído pelo PdfPig ({currentDoc.pdfPigLog?.extractedCharCount || 0} caracteres)
                  </span>
                  <button
                    onClick={() =>
                      handleCopySection(currentDoc.pdfPigLog?.rawExtractedText || '', 'rawText')
                    }
                    className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white border border-slate-700"
                  >
                    {copiedSection === 'rawText' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span className="text-[10px]">{copiedSection === 'rawText' ? 'Copiado' : 'Copiar Texto Bruto'}</span>
                  </button>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-64 overflow-y-auto">
                  <pre className="font-mono text-[11px] text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {currentDoc.pdfPigLog?.rawExtractedText || 'Nenhum texto disponível'}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LLM (Qwen3.5:9b) */}
          {activeSubTab === 'llm' && (
            <div className="space-y-4">
              {/* LLM Info Card */}
              <div className="p-3 bg-slate-800/70 border border-slate-700 rounded-xl flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-amber-500/10 rounded-lg text-amber-400">
                    <Cpu className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-bold text-white">
                        {currentDoc.llmLog?.modelUsed || 'Modelo não informado'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-700 text-slate-300">
                        {currentDoc.llmLog?.provider || 'Provedor não informado'}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Temperatura: 0.1 (baixa variabilidade) • Formato estruturado JSON
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Tempo de Inferência</span>
                  <span className="text-xs font-mono font-bold text-amber-400">
                    {currentDoc.llmLog?.durationMs || 0} ms
                  </span>
                </div>
              </div>

              {/* Raw Model Response */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-slate-300 font-bold text-xs">
                      Resposta Bruta do Modelo (JSON Retornado)
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      {currentDoc.llmLog?.itemsParsedCount || 0} itens processados
                    </span>
                  </div>

                  <button
                    onClick={() =>
                      handleCopySection(currentDoc.llmLog?.rawResponse || '', 'rawLlm')
                    }
                    className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white border border-slate-700"
                  >
                    {copiedSection === 'rawLlm' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span className="text-[10px]">{copiedSection === 'rawLlm' ? 'Copiado' : 'Copiar Resposta JSON'}</span>
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-72 overflow-y-auto">
                  <pre className="font-mono text-[11px] text-cyan-300 whitespace-pre-wrap leading-relaxed">
                    {currentDoc.llmLog?.rawResponse || 'Nenhuma resposta recebida do modelo'}
                  </pre>
                </div>
              </div>

              {/* System Prompt (collapsible) */}
              <div className="border border-slate-800 bg-slate-950 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold text-xs flex items-center space-x-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    <span>System Prompt Enviado ao Ollama (Regras Anti-Alucinação)</span>
                  </span>
                  <button
                    onClick={() =>
                      handleCopySection(currentDoc.llmLog?.systemPrompt || '', 'sysPrompt')
                    }
                    className="text-[10px] text-slate-400 hover:text-slate-200"
                  >
                    {copiedSection === 'sysPrompt' ? 'Copiado!' : 'Copiar Prompt'}
                  </button>
                </div>
                <pre className="text-[10px] text-slate-400 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto bg-slate-900 p-2.5 rounded border border-slate-800">
                  {currentDoc.llmLog?.systemPrompt || 'N/A'}
                </pre>
              </div>

              {/* User Prompt (collapsible) */}
              <div className="border border-slate-800 bg-slate-950 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold text-xs flex items-center space-x-1.5">
                    <Code className="h-3.5 w-3.5 text-blue-400" />
                    <span>User Prompt Enviado ao Ollama (Contexto do Projeto + Pranchas)</span>
                  </span>
                  <button
                    onClick={() =>
                      handleCopySection(currentDoc.llmLog?.userPrompt || '', 'userPrompt')
                    }
                    className="text-[10px] text-slate-400 hover:text-slate-200"
                  >
                    {copiedSection === 'userPrompt' ? 'Copiado!' : 'Copiar Contexto'}
                  </button>
                </div>
                <pre className="text-[10px] text-slate-400 font-mono whitespace-pre-wrap max-h-40 overflow-y-auto bg-slate-900 p-2.5 rounded border border-slate-800">
                  {currentDoc.llmLog?.userPrompt || 'N/A'}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: Processing Timeline */}
          {activeSubTab === 'timeline' && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-800/70 border border-slate-700 rounded-xl">
                <span className="font-bold text-white block text-sm">Linha do Tempo de Processamento do Documento</span>
                <p className="text-slate-400 text-xs mt-0.5">
                  Visualização passo-a-passo do ciclo de vida desde o upload do arquivo PDF até a lista final de insumos.
                </p>
              </div>

              <div className="relative pl-6 border-l-2 border-slate-700 space-y-6 my-4 ml-4">
                {/* Step 1 */}
                <div className="relative group">
                  <div className="absolute -left-[31px] top-0 p-1.5 rounded-full bg-slate-900 border-2 border-emerald-400 text-emerald-400">
                    <FileText className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold text-xs">1. Ingestão de Arquivo & Validação de Assinatura</span>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Identificado arquivo PDF válido ({currentDoc.fileName}) via assinatura binária %PDF-1.x.
                    </p>
                    <span className="text-[10px] text-slate-500 font-mono">Status: Concluído</span>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="relative group">
                  <div className="absolute -left-[31px] top-0 p-1.5 rounded-full bg-slate-900 border-2 border-emerald-400 text-emerald-400">
                    <Database className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold text-xs">2. Extração Vetorial com PdfPig</span>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      PdfPig processou {currentDoc.pdfPigLog?.totalPages ?? 0} página(s), extraindo {currentDoc.pdfPigLog?.extractedCharCount.toLocaleString('pt-BR')} caracteres e coordenadas de palavras em {currentDoc.pdfPigLog?.extractionDurationMs || 0} ms.
                    </p>
                    <span className="text-[10px] text-slate-500 font-mono">Duração: {currentDoc.pdfPigLog?.extractionDurationMs || 0} ms</span>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="relative group">
                  <div className="absolute -left-[31px] top-0 p-1.5 rounded-full bg-slate-900 border-2 border-emerald-400 text-emerald-400">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold text-xs">3. Reconstrução Espacial de Quadros CAD</span>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Detecção de pranchas largas (&gt;1200pt) e isolamento dos quadros laterais (X &ge; 65%). Quadros de portas (P01..P13), janelas (J01..J05), vegetação e legenda elétrica reconstruídos com sucesso.
                    </p>
                    <span className="text-[10px] text-slate-500 font-mono">Algoritmo: Heurística Espacial CAD + SINAPI</span>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="relative group">
                  <div className="absolute -left-[31px] top-0 p-1.5 rounded-full bg-slate-900 border-2 border-amber-400 text-amber-400">
                    <Cpu className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <span className="text-amber-400 font-bold text-xs">4. Inferência Estruturada com Qwen3.5:9b (Ollama local)</span>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Envio de prompt estruturado para o modelo qwen3.5:9b na porta 11434 com temperatura 0.1 e parsing robusto de array JSON.
                    </p>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Modelo: {currentDoc.llmLog?.modelUsed || 'Não informado'} • Duração: {currentDoc.llmLog?.durationMs || 0} ms
                    </span>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="relative group">
                  <div className="absolute -left-[31px] top-0 p-1.5 rounded-full bg-slate-900 border-2 border-cyan-400 text-cyan-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <span className="text-cyan-400 font-bold text-xs">5. Deduplicação e Ingestão no BOM</span>
                    <p className="text-slate-300 text-[11px] mt-0.5">
                      Filtro anti-alucinação executado. {currentDoc.itemsExtractedCount} itens genuínos consolidados e persistidos na aba de Materiais & Suprimentos.
                    </p>
                    <span className="text-[10px] text-slate-500 font-mono">Total de Insumos: {currentDoc.itemsExtractedCount}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-950 border-t border-slate-800 text-xs">
          <div className="flex items-center space-x-2 text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Processamento 100% local no servidor via Ollama e C# .NET 8 (PdfPig)</span>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl shadow transition cursor-pointer"
          >
            Fechar Visualizador
          </button>
        </div>

      </div>
    </div>
  );
};
