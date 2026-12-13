import React from 'react';
import {
  Calendar,
  Truck,
  Camera,
  Users,
  ShieldCheck,
  ArrowRight,
  Building2,
  CheckCircle2,
  DollarSign,
  Layers
} from 'lucide-react';
import { getStoredContractorPricingSettings } from '../types/contractorPricing';

interface HomeExplanationViewProps {
  onStart?: () => void;
  onStartProjects?: () => void;
  onOpenPricing?: () => void;
  onNewProject?: () => void;
  projectsCount?: number;
}

export const HomeExplanationView: React.FC<HomeExplanationViewProps> = ({
  onStart,
  onStartProjects,
  onOpenPricing,
  onNewProject,
  projectsCount = 0
}) => {
  const handleStart = () => {
    if (onStart) {
      onStart();
      return;
    }
    const pricing = getStoredContractorPricingSettings();
    if (pricing && pricing.isConfigured) {
      onStartProjects?.();
    } else {
      onOpenPricing?.();
    }
  };

  return (
    <div className="space-y-10 max-w-5xl mx-auto py-6">
      {/* Top Badge & Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border border-slate-300 bg-white text-slate-900 shadow-2xs">
            <Building2 className="h-3.5 w-3.5 text-slate-800" />
            <span>{projectsCount} {projectsCount === 1 ? 'Obra Monitorada' : 'Obras Monitoradas'} · Empreitada Multi-Site</span>
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
          Gestão Completa de Obras, Canteiros e Equipes
        </h1>

        <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
          A plataforma desenvolvida para engenheiros civis, empreiteiros e construtores:
          conecte o planejamento ao canteiro de obras com inteligência visual, automação de suprimentos e contratos com validade jurídica.
        </p>
      </div>

      {/* Grid of Core System Utilities */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Pilar 1: Cronograma Físico & Caminho Crítico */}
        <div className="p-6 rounded-2xl border border-slate-300 bg-white shadow-xs space-y-3">
          <div className="w-10 h-10 rounded-xl border border-slate-300 bg-white flex items-center justify-center text-slate-900 font-bold">
            <Calendar className="w-5 h-5 text-slate-900" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Cronograma Físico & Caminho Crítico (CPM)
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Acompanhe o percentual executado real em comparação ao planejado temporal.
            Identifique gargalos e folgas no caminho crítico para evitar atrasos no cronograma antes que impactem a entrega.
          </p>
          <ul className="text-xs text-slate-600 space-y-1.5 pt-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Gantt interativo com cálculo automático do caminho crítico</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Medição física de etapas integrada ao fluxo financeiro</span>
            </li>
          </ul>
        </div>

        {/* Pilar 2: Fila de Compras & Cotações */}
        <div className="p-6 rounded-2xl border border-slate-300 bg-white shadow-xs space-y-3">
          <div className="w-10 h-10 rounded-xl border border-slate-300 bg-white flex items-center justify-center text-slate-900 font-bold">
            <Truck className="w-5 h-5 text-slate-900" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Fila de Compras Inteligente & Cotações
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Calcule insumos prioritários para a etapa atual e próxima.
            Descubra fornecedores no raio da obra e dispare solicitações de cotação personalizadas por WhatsApp e E-mail com mapa comparativo de preços.
          </p>
          <ul className="text-xs text-slate-600 space-y-1.5 pt-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Mapeamento automático de distribuidoras e lojas de materiais</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Mapa de apuração com aprovação e atualização de custos</span>
            </li>
          </ul>
        </div>

        {/* Pilar 3: Inspeção com IA Local (Qwen3-VL) */}
        <div className="p-6 rounded-2xl border border-slate-300 bg-white shadow-xs space-y-3">
          <div className="w-10 h-10 rounded-xl border border-slate-300 bg-white flex items-center justify-center text-slate-900 font-bold">
            <Camera className="w-5 h-5 text-slate-900" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Inspeção Fotográfica com IA Local (Qwen3-VL)
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Envie fotos tiradas no canteiro de obras e obtenha medições físicas estimadas, conformidade de segurança e alertas de qualidade sem dependência de nuvem externa através do modelo multimodal Qwen3-VL.
          </p>
          <ul className="text-xs text-slate-600 space-y-1.5 pt-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Linha do tempo fotográfica e comparador de medições Antes vs. Depois</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Processamento local com preservação total de privacidade</span>
            </li>
          </ul>
        </div>

        {/* Pilar 4: Equipes & Alojamento Operário */}
        <div className="p-6 rounded-2xl border border-slate-300 bg-white shadow-xs space-y-3">
          <div className="w-10 h-10 rounded-xl border border-slate-300 bg-white flex items-center justify-center text-slate-900 font-bold">
            <Users className="w-5 h-5 text-slate-900" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Efetivo de Obra & Alojamento Operário
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Monitore profissionais parados e mobilizados no canteiro.
            Busque imóveis para alugar próximos à obra nos principais portais imobiliários (ZAP, VivaReal, OLX), aloque funcionários nos leitos e calcule o custo indireto de estadia.
          </p>
          <ul className="text-xs text-slate-600 space-y-1.5 pt-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Busca com filtro por leitos, valor de aluguel e distância do canteiro</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-800 shrink-0" />
              <span>Favoritos e link direto para os anúncios oficiais das casas</span>
            </li>
          </ul>
        </div>

        {/* Pilar 5: Contratos & Assinatura Gov.BR */}
        <div className="p-6 rounded-2xl border border-slate-300 bg-white shadow-xs space-y-3 md:col-span-2">
          <div className="w-10 h-10 rounded-xl border border-slate-300 bg-white flex items-center justify-center text-slate-900 font-bold">
            <ShieldCheck className="w-5 h-5 text-slate-900" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Contratos com Regime de Contratação & Assinatura Gov.BR
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Emita minutas contratuais completas em conformidade com os Arts. 610 a 626 do Código Civil Brasileiro.
            Configure regime global ou de lavor (mão de obra pura com previsão de materiais e custo total estimado), fluxo de desembolso vinculado às medições e assine digitalmente via Gov.BR (Lei 14.063/2020).
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 block">Regime de Contratação</span>
              <span className="text-slate-600">Empreitada Global ou Somente Mão de Obra</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 block">Fluxo de Pagamento</span>
              <span className="text-slate-600">Entrada, medições e retenção de garantia</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 block">Assinatura Digital</span>
              <span className="text-slate-600">Validade jurídica plena gratuita via Gov.BR</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Section: Aligned to the Right */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-6 border-t border-slate-200">
        {onNewProject && (
          <button
            type="button"
            onClick={onNewProject}
            className="flex items-center gap-2 px-6 py-3 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 font-medium rounded-full text-base transition shadow-xs cursor-pointer"
          >
            <span>Novo Projeto (Assistente)</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleStart}
          className="flex items-center gap-2 px-8 py-3 border border-slate-300 bg-white text-slate-900 hover:bg-slate-100 hover:border-slate-900 font-medium rounded-full text-base transition shadow-xs cursor-pointer"
        >
          <span>Começar</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
