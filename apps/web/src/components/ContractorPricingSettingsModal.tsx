import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Sliders,
  ShieldCheck,
  Check,
  X,
  Calendar,
  PieChart,
  AlertCircle
} from 'lucide-react';
import {
  ContractorPricingSettings,
  LaborPricingBasis,
  MeasurementFrequency,
  getStoredContractorPricingSettings,
  saveContractorPricingSettings,
  calculateProjectFinancialBreakdown
} from '../types/contractorPricing';

interface ContractorPricingSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (settings: ContractorPricingSettings) => void;
  isMandatoryBlock?: boolean; // When opened because a contract requires it
}

export const ContractorPricingSettingsModal: React.FC<ContractorPricingSettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  isMandatoryBlock = false
}) => {
  const [formData, setFormData] = useState<ContractorPricingSettings>(getStoredContractorPricingSettings);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Reload settings when modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData(getStoredContractorPricingSettings());
      setValidationError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Real-time financial simulation for a reference 180 m² home
  const sim = calculateProjectFinancialBreakdown(180, undefined, formData);

  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  };

  const handlePercentChange = (field: 'downPaymentPercent' | 'retentionGuaranteePercent', val: number) => {
    const clamped = Math.max(0, Math.min(60, val));
    const other = field === 'downPaymentPercent' ? formData.paymentFlow.retentionGuaranteePercent : formData.paymentFlow.downPaymentPercent;
    const milestonePercent = Math.max(0, 100 - clamped - other);

    setFormData(prev => ({
      ...prev,
      paymentFlow: {
        ...prev.paymentFlow,
        [field]: clamped,
        milestonePaymentPercent: milestonePercent
      }
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (formData.laborPricingBasis === 'per_m2' && (!formData.laborRatePerM2 || formData.laborRatePerM2 <= 0)) {
      setValidationError('Informe um valor válido por m² para a mão de obra.');
      return;
    }

    if (formData.laborPricingBasis === 'fixed_global' && (!formData.fixedGlobalLaborAmount || formData.fixedGlobalLaborAmount <= 0)) {
      setValidationError('Informe um valor global fechado válido para a mão de obra.');
      return;
    }

    const totalPercents =
      formData.paymentFlow.downPaymentPercent +
      formData.paymentFlow.milestonePaymentPercent +
      formData.paymentFlow.retentionGuaranteePercent;

    if (Math.round(totalPercents) !== 100) {
      setValidationError('A soma das etapas do fluxo de pagamento (Sinal + Medições + Retenção) deve somar 100%.');
      return;
    }

    saveContractorPricingSettings(formData);
    if (onSaved) {
      onSaved(formData);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 backdrop-blur-md rounded-xl border border-amber-400/30 text-amber-300">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight">Precificação & Fluxo de Pagamento Global</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  Obrigatório para Contratos
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Defina o regime de contratação padrão da sua empresa, a base de mão de obra e as regras de desembolso para todas as obras.
              </p>
            </div>
          </div>
          {!isMandatoryBlock && (
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <form id="pricing-settings-form" onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* Mandatory notice if blocked */}
          {isMandatoryBlock && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold block text-sm text-amber-950 mb-0.5">
                  Configuração Obrigatória Antes de Emitir Contratos
                </strong>
                Para gerar e assinar contratos formais de obra, é obrigatório preencher a sua política de precificação de mão de obra e o fluxo de pagamento sugerido.
              </div>
            </div>
          )}

          {validationError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* SECTION 1: REGIME DE CONTRATAÇÃO */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
              <Sliders className="w-4 h-4 text-indigo-600" />
              1. Regime de Contratação da Sua Empreitada
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Option A: Somente Mão de Obra */}
              <div
                onClick={() => setFormData({ ...formData, contractingRegime: 'labor_only' })}
                className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                  formData.contractingRegime === 'labor_only'
                    ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      formData.contractingRegime === 'labor_only' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                    }`}>
                      {formData.contractingRegime === 'labor_only' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <span className="text-sm font-bold text-slate-900">Somente Mão de Obra</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    Empreitada de Lavor
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  O cliente compra e fornece todos os materiais. Sua empresa recebe exclusivamente pela execução da mão de obra.
                </p>
              </div>

              {/* Option B: Empreitada Global */}
              <div
                onClick={() => setFormData({ ...formData, contractingRegime: 'labor_and_materials' })}
                className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                  formData.contractingRegime === 'labor_and_materials'
                    ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      formData.contractingRegime === 'labor_and_materials' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                    }`}>
                      {formData.contractingRegime === 'labor_and_materials' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <span className="text-sm font-bold text-slate-900">Empreitada Global</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    Mão de Obra + Materiais
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Sua empresa fornece a mão de obra e é responsável por adquirir e gerenciar todos os materiais da construção.
                </p>
              </div>
            </div>

            {/* MANDATORY RULE CALLOUT FOR "SOMENTE MÃO DE OBRA" */}
            {formData.contractingRegime === 'labor_only' && (
              <div className="p-4 bg-blue-50/80 border border-blue-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900 uppercase">
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                  Regra Obrigatória para Venda de Somente Mão de Obra
                </div>
                <p className="text-xs text-blue-800 leading-relaxed">
                  Para dar segurança jurídica e clareza ao cliente, mesmo vendendo <strong>apenas a mão de obra</strong>,
                  o seu contrato e cronograma financeiro apresentarão obrigatoriamente:
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 text-xs font-semibold">
                  <div className="p-2.5 bg-white rounded-lg border border-blue-200 text-blue-950">
                    <span className="text-[10px] text-blue-500 block">1. Valor Contratado</span>
                    Mão de Obra da Execução
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-blue-200 text-blue-950">
                    <span className="text-[10px] text-blue-500 block">2. Estimativa ao Cliente</span>
                    Previsão de Custo dos Materiais
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-blue-200 text-emerald-900 font-bold">
                    <span className="text-[10px] text-emerald-600 block">3. Custo Total Estimado</span>
                    Mão de Obra + Materiais da Obra
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: BASE DE CÁLCULO DA MÃO DE OBRA */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
              <DollarSign className="w-4 h-4 text-indigo-600" />
              2. Base de Cálculo da Mão de Obra
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Critério de Cobrança da Mão de Obra *
                </label>
                <select
                  value={formData.laborPricingBasis}
                  onChange={(e) => setFormData({ ...formData, laborPricingBasis: e.target.value as LaborPricingBasis })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-semibold"
                >
                  <option value="per_m2">Valor por m² construído e acabado (R$/m²)</option>
                  <option value="fixed_global">Valor fechado global por obra (R$)</option>
                </select>
              </div>

              {formData.laborPricingBasis === 'per_m2' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Taxa Base de Mão de Obra (R$/m² construído) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">R$</span>
                    <input
                      type="number"
                      step="10"
                      min="100"
                      value={formData.laborRatePerM2}
                      onChange={(e) => setFormData({ ...formData, laborRatePerM2: Number(e.target.value) })}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Média de mercado para construção residencial de padrão médio: R$ 750 a R$ 1.100/m².
                  </span>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Valor Fechado Global de Mão de Obra (R$) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">R$</span>
                    <input
                      type="number"
                      step="1000"
                      min="1000"
                      value={formData.fixedGlobalLaborAmount}
                      onChange={(e) => setFormData({ ...formData, fixedGlobalLaborAmount: Number(e.target.value) })}
                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Insumos & CUB Reference */}
            <div className="pt-3 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Fonte para Previsão de Materiais da Obra
                </label>
                <select
                  value={formData.materialEstimationSource}
                  onChange={(e) => setFormData({ ...formData, materialEstimationSource: e.target.value as any })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="project_material_list">Lista de Insumos da Obra (Extraída dos Projetos)</option>
                  <option value="cub_sinapi">Índice Regional CUB / SINAPI (Estimativa R$/m²)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Custo Referencial de Insumos CUB/SINAPI (R$/m²)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">R$</span>
                  <input
                    type="number"
                    step="50"
                    min="500"
                    value={formData.cubSinapiRatePerM2}
                    onChange={(e) => setFormData({ ...formData, cubSinapiRatePerM2: Number(e.target.value) })}
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3: FLUXO DE PAGAMENTO SUGERIDO (OBRIGATÓRIO) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Calendar className="w-4 h-4 text-indigo-600" />
                3. Fluxo de Pagamento Sugerido (Modelo de Desembolso)
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Total: {formData.paymentFlow.downPaymentPercent + formData.paymentFlow.milestonePaymentPercent + formData.paymentFlow.retentionGuaranteePercent}%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Sinal / Entrada */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  1. Sinal / Entrada Inicial (%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={formData.paymentFlow.downPaymentPercent}
                    onChange={(e) => handlePercentChange('downPaymentPercent', Number(e.target.value))}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold text-indigo-900 focus:bg-white"
                  />
                  <span className="text-sm font-bold text-slate-500">%</span>
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Pago na assinatura do contrato para mobilização do canteiro.
                </span>
              </div>

              {/* Parcelas por Medição */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  2. Medições das Etapas (%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    readOnly
                    value={formData.paymentFlow.milestonePaymentPercent}
                    className="w-full px-3 py-1.5 bg-slate-100 border border-slate-300 rounded-lg text-sm font-bold text-slate-700 cursor-not-allowed"
                  />
                  <span className="text-sm font-bold text-slate-500">%</span>
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Distribuído proporcionalmente ao peso de cada etapa executada.
                </span>
              </div>

              {/* Retenção Técnica */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  3. Retenção de Garantia (%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formData.paymentFlow.retentionGuaranteePercent}
                    onChange={(e) => handlePercentChange('retentionGuaranteePercent', Number(e.target.value))}
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-bold text-emerald-900 focus:bg-white"
                  />
                  <span className="text-sm font-bold text-slate-500">%</span>
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Liberado na entrega final das chaves e vistoria de habite-se.
                </span>
              </div>
            </div>

            {/* Frequency and Terms */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Periodicidade das Medições Físicas
                </label>
                <select
                  value={formData.paymentFlow.measurementFrequency}
                  onChange={(e) => setFormData({
                    ...formData,
                    paymentFlow: {
                      ...formData.paymentFlow,
                      measurementFrequency: e.target.value as MeasurementFrequency
                    }
                  })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="weekly">Semanal (Toda sexta-feira)</option>
                  <option value="biweekly">Quinzenal (A cada 15 dias - Padrão)</option>
                  <option value="monthly">Mensal (Fechamento no final do mês)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Prazo de Pagamento após Medição Homologada
                </label>
                <select
                  value={formData.paymentFlow.paymentDaysAfterMeasurement}
                  onChange={(e) => setFormData({
                    ...formData,
                    paymentFlow: {
                      ...formData.paymentFlow,
                      paymentDaysAfterMeasurement: Number(e.target.value)
                    }
                  })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="2">2 dias úteis após assinatura do boletim</option>
                  <option value="3">3 dias úteis após assinatura do boletim (Recomendado)</option>
                  <option value="5">5 dias úteis após assinatura do boletim</option>
                  <option value="7">7 dias úteis após assinatura do boletim</option>
                </select>
              </div>
            </div>
          </div>

          {/* SIMULAÇÃO EM TEMPO REAL PARA UMA CASA TÍPICA DE 180 M² */}
          <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-2xl p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between border-b border-indigo-800/80 pb-3">
              <div className="flex items-center gap-2">
                <PieChart className="w-5 h-5 text-amber-400" />
                <span className="text-sm font-bold text-white">
                  Simulação Automática do Contrato (Exemplo Casa de 180 m²)
                </span>
              </div>
              <span className="text-[11px] font-mono text-indigo-200">
                Regime: {sim.regimeLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-white/10 rounded-xl border border-white/10">
                <span className="text-[10px] text-indigo-200 block uppercase">Mão de Obra Contratada</span>
                <span className="text-lg font-black text-amber-300 font-mono">
                  {formatBRL(sim.laborAmount)}
                </span>
                <span className="text-[10px] text-slate-300 block mt-0.5">
                  {formData.laborPricingBasis === 'per_m2' ? `${formatBRL(formData.laborRatePerM2)}/m²` : 'Valor Global Fechado'}
                </span>
              </div>

              <div className="p-3 bg-white/10 rounded-xl border border-white/10">
                <span className="text-[10px] text-indigo-200 block uppercase">
                  {formData.contractingRegime === 'labor_only' ? 'Estimativa de Materiais' : 'Materiais Inclusos'}
                </span>
                <span className="text-lg font-black text-white font-mono">
                  {formatBRL(sim.materialsAmount)}
                </span>
                <span className="text-[10px] text-slate-300 block mt-0.5">
                  {formData.contractingRegime === 'labor_only' ? 'Comprados pelo cliente' : 'Fornecidos pelo empreiteiro'}
                </span>
              </div>

              <div className="p-3 bg-emerald-500/20 rounded-xl border border-emerald-400/30">
                <span className="text-[10px] text-emerald-200 block uppercase font-bold">Custo Total da Construção</span>
                <span className="text-lg font-black text-emerald-300 font-mono">
                  {formatBRL(sim.totalConstructionAmount)}
                </span>
                <span className="text-[10px] text-emerald-200 block mt-0.5">
                  Mão de Obra + Materiais
                </span>
              </div>
            </div>

            {/* Payment Schedule simulation */}
            <div className="pt-2 border-t border-indigo-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-200">
              <div>
                <strong>Entrada ({formData.paymentFlow.downPaymentPercent}%):</strong> {formatBRL(sim.downPaymentAmount)}
              </div>
              <div>
                <strong>Parcelas por Etapa ({formData.paymentFlow.milestonePaymentPercent}%):</strong> {formatBRL(sim.milestonesTotalAmount)}
              </div>
              <div>
                <strong>Garantia Final ({formData.paymentFlow.retentionGuaranteePercent}%):</strong> {formatBRL(sim.retentionGuaranteeAmount)}
              </div>
            </div>
          </div>

        </form>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500">
            Esta configuração é salva globalmente e se aplica a todas as novas obras e minutas de contrato.
          </div>

          <div className="flex items-center gap-2">
            {!isMandatoryBlock && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-medium rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              form="pricing-settings-form"
              className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Salvar Política de Precificação & Desembolso</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
export default ContractorPricingSettingsModal;
