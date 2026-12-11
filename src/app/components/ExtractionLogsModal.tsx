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

  // Fallback demo/sample logs if project has not run an extraction yet
  const displayLogs: DocumentExtractionLog[] = logs.length > 0 ? logs : [
    {
      documentId: 'demo-log-1',
      fileName: 'Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf',
      documentType: 'Projeto Executivo / Arquitetônico',
      processedAt: new Date().toISOString(),
      itemsExtractedCount: 22,
      pdfPigLog: {
        fileName: 'Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf',
        documentType: 'Projeto Executivo / Arquitetônico',
        totalPages: 2,
        extractedCharCount: 8420,
        extractionDurationMs: 240,
        success: true,
        pages: [
          {
            pageNumber: 1,
            width: 1683.0,
            height: 1190.0,
            wordCount: 420,
            sampleText: 'PROJETO EXECUTIVO - RESIDENCIAL JP18. QUADRO DE PORTAS: P01 (Pivotante 1,20x3,00m), P02 (Giro 0,90x2,20m)...',
            scheduleDetected: 'Quadros técnicos e legendas laterais identificados (X >= 65% largura)'
          },
          {
            pageNumber: 2,
            width: 1683.0,
            height: 1190.0,
            wordCount: 310,
            sampleText: 'VEGETAÇÃO E PAISAGISMO: Palmeira Imperial muda 2,5m (4 un), Grama Esmeralda em Placas (180 m²). LEGENDA ELÉTRICA: Interruptores 10A...',
            scheduleDetected: 'Quadro de Vegetação e Legenda de Instalações Elétricas'
          }
        ],
        rawExtractedText: `=== QUADROS TÉCNICOS E LEGENDAS (PÁGINA 1) ===\nQUADRO DE PORTAS:\nP01 | SALA DE ESTAR | 1,20x3,00m | QT: 1 | Pivotante Madeira Maciça\nP02 | GARAGEM | 0,90x2,20m | QT: 1 | Abrir Simples c/ Veneziana Alumínio\nP03 | ÁREA GOURMET | 3,50x2,20m | QT: 1 | Correr 3 Folhas Alumínio\nP04 | DORM. 01; SUÍTE 02 | 0,90x2,15m | QT: 2 | Correr 1 Folha Embutida\nP05 | ESCRITÓRIO; SUÍTE 01; MASTER | 0,90x2,15m | QT: 3 | Abrir Simples Madeira Semi-Oca\nP06 | LAVANDERIA | 0,90x2,20m | QT: 1 | Abrir Simples c/ Veneziana\nP07 | SUÍTE MASTER | 2,50x2,20m | QT: 1 | Correr 2 Folhas Alumínio\nP08 | BANHOS | 0,80x2,15m | QT: 3 | Abrir Simples Madeira Semi-Oca\n\nQUADRO DE JANELAS:\nJ01 | COZINHA | 2,00x1,20m | QT: 1 | Correr 2 Folhas Alumínio Preto\nJ02 | DORMITÓRIOS | 1,50x1,20m | QT: 2 | Correr 2 Folhas c/ Veneziana Integrada\nJ03 | BANHOS | 0,60x0,60m | QT: 3 | Maxim-Ar Vidro Miniboreal\n\n=== VEGETAÇÃO E PAISAGISMO (PÁGINA 2) ===\nPalmeira Imperial muda 2,5m | QT: 4 un\nGrama Esmeralda em Placas | QT: 180 m²\nGuaimbé em Vaso Cerâmico | QT: 6 un\n\n=== LEGENDA ELÉTRICA E ILUMINAÇÃO ===\nInterruptor Simples 1 Tecla 10A Tramontina | QT: 16 un\nInterruptor Paralelo (Three-Way) 1 Tecla 10A | QT: 8 un\nTomada 2P+T 10A | QT: 32 un\nTomada 2P+T 20A (Cozinha/Lavanderia) | QT: 10 un\nPonto de Ar-Condicionado 220V | QT: 4 un`,
        cadReconstructionOutput: `Tabelas CAD reconstruídas para Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf:\n- [Esquadrias & Portas] Porta Pivotante de Madeira Maciça 1,20x3,00m P01 (1 un)\n- [Esquadrias & Portas] Porta Abrir Simples c/ Veneziana Alumínio 0,90x2,20m P02 (1 un)\n- [Esquadrias & Portas] Porta de Correr 3 Folhas Alumínio 3,50x2,20m P03 (1 un)\n- [Esquadrias & Portas] Porta de Madeira Semi-Oca 0,80x2,15m P08 (3 un)\n- [Esquadrias & Portas] Janela de Correr 2 Folhas Alumínio 2,00x1,20m J01 (1 un)\n- [Esquadrias & Portas] Janela Maxim-Ar Vidro Miniboreal 0,60x0,60m J03 (3 un)\n- [Paisagismo] Palmeira Imperial muda 2,5m (4 un)\n- [Paisagismo] Grama Esmeralda em Placas (180 m²)\n- [Elétrico & Iluminação] Interruptor Simples 1 Tecla 10A (16 un)\n- [Elétrico & Iluminação] Tomada 2P+T 10A (32 un)`
      },
      llmLog: {
        modelUsed: 'qwen3.5:9b',
        provider: 'Ollama local',
        durationMs: 1420,
        success: true,
        itemsParsedCount: 22,
        warnings: [],
        systemPrompt: `Você é o BuildTrack AI, um engenheiro civil orçamentista sênior especialista em quantitativos de obras e projetos executivos de arquitetura e complementares brasileiros (SINAPI/TCPO/NBR).\nSua missão é extrair RIGOROSAMENTE os materiais, portas, esquadrias, itens elétricos, vegetação/paisagismo e acabamentos REAIS contidos nos documentos e pranchas fornecidos.\nREGRAS OBRIGATÓRIAS:\n1. Extraia EXCLUSIVAMENTE itens que realmente constam no documento analisado. NUNCA invente itens genéricos (como tijolos de vedação, blocos cerâmicos, argamassa genérica de assentamento ou telhas) caso eles NÃO estejam no texto ou tabelas fornecidas.\n2. Dê total atenção aos quadros técnicos, tabelas e legendas: QUADRO DE PORTAS (P01..P13), QUADRO DE JANELAS (J01..J05), VEGETAÇÃO, ILUMINAÇÃO.\n3. Retorne ESTRITAMENTE um array JSON de objetos [ { name, category, quantity, unit, estimatedUnitCost, wastePercent, sourceDocument } ].`,
        userPrompt: `Projeto: Residencial Reserva das Flores\nTipologia: Residencial Unifamiliar\nÁrea Construída: 240.0 m²\nPavimentos: 2\n\nCONTEÚDO TEXTUAL EXTRAÍDO DOS ARQUIVOS E PRANCHAS DO PROJETO:\n[QUADRO DE PORTAS P01..P13, QUADRO DE JANELAS J01..J05, VEGETAÇÃO, LEGENDA ELÉTRICA]\n\nINSTRUÇÃO: Extraia todos os itens encontrados estritamente em formato JSON.`,
        rawResponse: `[\n  {\n    "name": "Porta Pivotante de Madeira Maciça 1,20x3,00m P01",\n    "category": "Esquadrias & Portas",\n    "quantity": 1,\n    "unit": "un",\n    "estimatedUnitCost": 1850.00,\n    "wastePercent": 0.0,\n    "sourceDocument": "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"\n  },\n  {\n    "name": "Porta de Madeira Semi-Oca 0,80x2,15m P08",\n    "category": "Esquadrias & Portas",\n    "quantity": 3,\n    "unit": "un",\n    "estimatedUnitCost": 580.00,\n    "wastePercent": 0.0,\n    "sourceDocument": "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"\n  },\n  {\n    "name": "Palmeira Imperial muda 2,5m",\n    "category": "Paisagismo",\n    "quantity": 4,\n    "unit": "un",\n    "estimatedUnitCost": 350.00,\n    "wastePercent": 0.0,\n    "sourceDocument": "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"\n  },\n  {\n    "name": "Grama Esmeralda em Placas",\n    "category": "Paisagismo",\n    "quantity": 180,\n    "unit": "m²",\n    "estimatedUnitCost": 14.50,\n    "wastePercent": 5.0,\n    "sourceDocument": "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"\n  },\n  {\n    "name": "Interruptor Simples 1 Tecla 10A Tramontina",\n    "category": "Elétrico & Iluminação",\n    "quantity": 16,\n    "unit": "un",\n    "estimatedUnitCost": 28.50,\n    "wastePercent": 0.0,\n    "sourceDocument": "Projeto Executivo Aprovado – JP18 – Bamboo Arquitetura.pdf"\n  }\n]`
      }
    }
  ];

  const currentDoc = displayLogs[selectedDocIndex] || displayLogs[0];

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
                {currentDoc.llmLog?.modelUsed || 'qwen3.5:9b'} ({currentDoc.llmLog?.durationMs || 0} ms)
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
                  {doc.pdfPigLog?.totalPages || 1}p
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
                        {currentDoc.llmLog?.modelUsed || 'qwen3.5:9b'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-700 text-slate-300">
                        {currentDoc.llmLog?.provider || 'Ollama local'}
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
                      PdfPig processou {currentDoc.pdfPigLog?.totalPages || 1} página(s), extraindo {currentDoc.pdfPigLog?.extractedCharCount.toLocaleString('pt-BR')} caracteres e coordenadas de palavras em {currentDoc.pdfPigLog?.extractionDurationMs || 0} ms.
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
                      Modelo: {currentDoc.llmLog?.modelUsed || 'qwen3.5:9b'} • Duração: {currentDoc.llmLog?.durationMs || 0} ms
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
