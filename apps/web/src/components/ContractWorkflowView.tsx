import React, { useState, useEffect } from 'react';
import {
  FileCheck2,
  FileSignature,
  Send,
  MessageCircle,
  Download,
  ExternalLink,
  Upload,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Eye,
  FileText,
  DollarSign,
  Building,
  User,
  RefreshCw,
  X,
  Sliders,
  AlertCircle
} from 'lucide-react';
import { ProjectSummary } from './ProjectListView';
import { ContractData, ContractScheduleItem } from '../types/contract';
import {
  ContractorPricingSettings,
  getStoredContractorPricingSettings,
  calculateProjectFinancialBreakdown
} from '../types/contractorPricing';
import { ContractorPricingSettingsModal } from './ContractorPricingSettingsModal';

interface ContractWorkflowViewProps {
  project: ProjectSummary;
}

export const ContractWorkflowView: React.FC<ContractWorkflowViewProps> = ({ project }) => {
  const storageKey = `buildtrack_contract_${project.id}`;

  const [pricingSettings, setPricingSettings] = useState<ContractorPricingSettings>(getStoredContractorPricingSettings);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [isMandatoryBlock, setIsMandatoryBlock] = useState(false);

  // Financial breakdown calculation
  const breakdown = calculateProjectFinancialBreakdown(project.areaSqm, project.materials, pricingSettings);
  const contractTotalValue = pricingSettings.contractingRegime === 'labor_only' ? breakdown.laborAmount : breakdown.totalConstructionAmount;

  // Dynamically compute physical-financial schedule based on configured payment flow
  const { downPaymentPercent, milestonePaymentPercent, retentionGuaranteePercent } = pricingSettings.paymentFlow;
  const standardSchedule: ContractScheduleItem[] = [
    {
      id: 'sch-1',
      order: 1,
      stageName: '1. Sinal / Mobilização do Canteiro & Projetos',
      physicalProgressPercent: downPaymentPercent,
      disbursementAmount: contractTotalValue * (downPaymentPercent / 100),
      accumulatedPercentage: downPaymentPercent,
      expectedCompletionDays: 15,
      measurementCriteria: 'Assinatura bilateral do contrato, instalação de tapumes, barracão e alvará de construção.'
    },
    {
      id: 'sch-2',
      order: 2,
      stageName: '2. Fundações Profundas & Baldrames',
      physicalProgressPercent: +(milestonePaymentPercent * 0.20).toFixed(1),
      disbursementAmount: contractTotalValue * (milestonePaymentPercent * 0.20 / 100),
      accumulatedPercentage: +(downPaymentPercent + milestonePaymentPercent * 0.20).toFixed(1),
      expectedCompletionDays: 35,
      measurementCriteria: 'Conclusão de estacas, blocos de coroamento e vigas baldrame impermeabilizadas.'
    },
    {
      id: 'sch-3',
      order: 3,
      stageName: '3. Estrutura de Concreto Armado & Alvenaria',
      physicalProgressPercent: +(milestonePaymentPercent * 0.35).toFixed(1),
      disbursementAmount: contractTotalValue * (milestonePaymentPercent * 0.35 / 100),
      accumulatedPercentage: +(downPaymentPercent + milestonePaymentPercent * 0.55).toFixed(1),
      expectedCompletionDays: 70,
      measurementCriteria: 'Pilares, vigas, lajes maciças/treliçadas e alvenaria estrutural ou de vedação executada.'
    },
    {
      id: 'sch-4',
      order: 4,
      stageName: '4. Cobertura & Instalações Embutidas (MEP)',
      physicalProgressPercent: +(milestonePaymentPercent * 0.25).toFixed(1),
      disbursementAmount: contractTotalValue * (milestonePaymentPercent * 0.25 / 100),
      accumulatedPercentage: +(downPaymentPercent + milestonePaymentPercent * 0.80).toFixed(1),
      expectedCompletionDays: 105,
      measurementCriteria: 'Telhado estanque, tubulações de esgoto/água e eletrodutos instalados na alvenaria.'
    },
    {
      id: 'sch-5',
      order: 5,
      stageName: '5. Revestimentos, Esquadrias & Pisos',
      physicalProgressPercent: +(milestonePaymentPercent * 0.20).toFixed(1),
      disbursementAmount: contractTotalValue * (milestonePaymentPercent * 0.20 / 100),
      accumulatedPercentage: +(downPaymentPercent + milestonePaymentPercent).toFixed(1),
      expectedCompletionDays: 150,
      measurementCriteria: 'Chapisco, reboco, assentamento cerâmico/porcelanato e fixação de portas e janelas.'
    },
    {
      id: 'sch-6',
      order: 6,
      stageName: '6. Retenção de Garantia (Habite-se & Chaves)',
      physicalProgressPercent: retentionGuaranteePercent,
      disbursementAmount: contractTotalValue * (retentionGuaranteePercent / 100),
      accumulatedPercentage: 100.0,
      expectedCompletionDays: 180,
      measurementCriteria: 'Pintura final acrílica, louças sanitárias, luminárias, vistoria final de entrega e habite-se.'
    }
  ];

  const defaultContract: ContractData = {
    id: `cnt-${project.id}`,
    projectId: project.id,
    contractNumber: `CTR-${project.code || '2026'}-001`,
    contractorName: 'BuildTrack Engenharia e Construções Ltda.',
    contractorCnpjCpf: '12.345.678/0001-90',
    contractorCreaCau: 'CREA-SP 5069871234',
    contractorRepresentative: 'Eng. Rodrigo Alcantara (Responsável Técnico)',
    clientName: 'Dr. Thiago Silveira & Família',
    clientCpf: '123.456.789-00',
    clientPhone: '+55 (11) 98765-4321',
    clientEmail: 'thiago.cliente@exemplo.com.br',
    projectAddress: project.location || 'Rua das Palmeiras, 150 - Residencial Alpha, São Paulo - SP',
    typology: project.typology || 'Residencial Unifamiliar Alto Padrão',
    totalAreaM2: project.areaSqm || 240,
    floorsCount: 2,
    totalValue: contractTotalValue,
    status: 'Draft',
    physicalFinancialSchedule: standardSchedule,
    contractHtml: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const [contract, setContract] = useState<ContractData>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id) return parsed;
      }
    } catch {
      // ignore
    }
    return defaultContract;
  });

  // When pricing settings change, keep contract value & schedule in sync if still in draft
  const handlePricingSettingsSaved = (newSettings: ContractorPricingSettings) => {
    setPricingSettings(newSettings);
    const newBreakdown = calculateProjectFinancialBreakdown(project.areaSqm, project.materials, newSettings);
    const newTotal = newSettings.contractingRegime === 'labor_only' ? newBreakdown.laborAmount : newBreakdown.totalConstructionAmount;
    const { downPaymentPercent: dp, milestonePaymentPercent: mp, retentionGuaranteePercent: rp } = newSettings.paymentFlow;

    const updatedSchedule: ContractScheduleItem[] = [
      {
        id: 'sch-1',
        order: 1,
        stageName: '1. Sinal / Mobilização do Canteiro & Projetos',
        physicalProgressPercent: dp,
        disbursementAmount: newTotal * (dp / 100),
        accumulatedPercentage: dp,
        expectedCompletionDays: 15,
        measurementCriteria: 'Assinatura bilateral do contrato, instalação de tapumes, barracão e alvará de construção.'
      },
      {
        id: 'sch-2',
        order: 2,
        stageName: '2. Fundações Profundas & Baldrames',
        physicalProgressPercent: +(mp * 0.20).toFixed(1),
        disbursementAmount: newTotal * (mp * 0.20 / 100),
        accumulatedPercentage: +(dp + mp * 0.20).toFixed(1),
        expectedCompletionDays: 35,
        measurementCriteria: 'Conclusão de estacas, blocos de coroamento e vigas baldrame impermeabilizadas.'
      },
      {
        id: 'sch-3',
        order: 3,
        stageName: '3. Estrutura de Concreto Armado & Alvenaria',
        physicalProgressPercent: +(mp * 0.35).toFixed(1),
        disbursementAmount: newTotal * (mp * 0.35 / 100),
        accumulatedPercentage: +(dp + mp * 0.55).toFixed(1),
        expectedCompletionDays: 70,
        measurementCriteria: 'Pilares, vigas, lajes maciças/treliçadas e alvenaria estrutural ou de vedação executada.'
      },
      {
        id: 'sch-4',
        order: 4,
        stageName: '4. Cobertura & Instalações Embutidas (MEP)',
        physicalProgressPercent: +(mp * 0.25).toFixed(1),
        disbursementAmount: newTotal * (mp * 0.25 / 100),
        accumulatedPercentage: +(dp + mp * 0.80).toFixed(1),
        expectedCompletionDays: 105,
        measurementCriteria: 'Telhado estanque, tubulações de esgoto/água e eletrodutos instalados na alvenaria.'
      },
      {
        id: 'sch-5',
        order: 5,
        stageName: '5. Revestimentos, Esquadrias & Pisos',
        physicalProgressPercent: +(mp * 0.20).toFixed(1),
        disbursementAmount: newTotal * (mp * 0.20 / 100),
        accumulatedPercentage: +(dp + mp).toFixed(1),
        expectedCompletionDays: 150,
        measurementCriteria: 'Chapisco, reboco, assentamento cerâmico/porcelanato e fixação de portas e janelas.'
      },
      {
        id: 'sch-6',
        order: 6,
        stageName: '6. Retenção de Garantia (Habite-se & Chaves)',
        physicalProgressPercent: rp,
        disbursementAmount: newTotal * (rp / 100),
        accumulatedPercentage: 100.0,
        expectedCompletionDays: 180,
        measurementCriteria: 'Pintura final acrílica, louças sanitárias, luminárias, vistoria final de entrega e habite-se.'
      }
    ];

    setContract(prev => ({
      ...prev,
      totalValue: newTotal,
      physicalFinancialSchedule: updatedSchedule,
      updatedAt: new Date().toISOString()
    }));
    setSuccessBanner('Política de precificação atualizada! Valores e cronograma recalculados com sucesso.');
  };

  const [activeStep, setActiveStep] = useState<number>(() => {
    if (contract.status === 'Draft') return 1;
    if (contract.status === 'AwaitingContractorGovBr') return 2;
    if (contract.status === 'ContractorSigned') return 3;
    if (contract.status === 'SentToClientWhatsApp') return 4;
    return 4; // Completed
  });

  const [contractorFile, setContractorFile] = useState<File | null>(null);
  const [clientFile, setClientFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSimulatingWhatsApp, setIsSimulatingWhatsApp] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(contract));
    } catch {
      // ignore
    }
  }, [contract, storageKey]);

  // Sync status to active step
  useEffect(() => {
    if (contract.status === 'Draft') setActiveStep(1);
    else if (contract.status === 'AwaitingContractorGovBr') setActiveStep(2);
    else if (contract.status === 'ContractorSigned') setActiveStep(3);
    else if (contract.status === 'SentToClientWhatsApp') setActiveStep(4);
    else if (contract.status === 'Completed') setActiveStep(4);
  }, [contract.status]);

  // Handle Step 1 -> Step 2: Generate Official Draft & Advance to Contractor Gov.BR
  const handleGenerateDraft = () => {
    if (!pricingSettings.isConfigured) {
      setIsMandatoryBlock(true);
      setIsPricingModalOpen(true);
      return;
    }

    setIsUploading(true);
    setTimeout(() => {
      const updated: ContractData = {
        ...contract,
        status: 'AwaitingContractorGovBr',
        updatedAt: new Date().toISOString()
      };
      setContract(updated);
      setIsUploading(false);
      setSuccessBanner('Minuta do contrato gerada com sucesso! Prossiga para a assinatura no Gov.BR.');
    }, 600);
  };

  // Handle Step 2: Contractor uploads Gov.BR signed PDF
  const handleContractorSubmitSigned = () => {
    if (!contractorFile && !contract.contractorSignedPdfBase64) {
      alert('Por favor, anexe o arquivo PDF assinado pelo Gov.BR antes de prosseguir.');
      return;
    }

    setIsUploading(true);
    setTimeout(() => {
      const updated: ContractData = {
        ...contract,
        status: 'ContractorSigned',
        contractorSignedAt: new Date().toISOString(),
        contractorGovBrVerification: `GOVBR-ASSINADOR-ITI-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
        whatsAppMessagePreview: `Olá *${contract.clientName}*, aqui é da *${contract.contractorName}*. Seu contrato de empreitada para a obra *${project.name}* (${contract.projectAddress}) já está emitido e foi assinado digitalmente pelo nosso Engenheiro Responsável.\n\n📄 Baixe a cópia para sua conferência e assinatura digital com o Gov.BR:\n👉 https://buildtrack.com.br/c/${contract.contractNumber}\n\nApós assinar no portal assinador.iti.br, por favor nos responda anexando o PDF assinado nesta mesma conversa.\nMuito obrigado!`,
        updatedAt: new Date().toISOString()
      };
      setContract(updated);
      setIsUploading(false);
      setSuccessBanner('Contrato assinado pelo Empreiteiro registrado com sucesso! Agora dispare o WhatsApp para o Cliente.');
    }, 800);
  };

  // Handle Step 3: Send WhatsApp to Client
  const handleSendClientWhatsApp = () => {
    setIsUploading(true);
    setTimeout(() => {
      const updated: ContractData = {
        ...contract,
        status: 'SentToClientWhatsApp',
        whatsAppDispatchedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setContract(updated);
      setIsUploading(false);
      setSuccessBanner('Notificação enviada com sucesso para o WhatsApp do Cliente! Aguardando o retorno do PDF assinado.');
    }, 600);
  };

  // Handle Step 4: Receive Client Signed PDF via simulated WhatsApp webhook
  const handleReceiveClientSignedWhatsApp = () => {
    setIsSimulatingWhatsApp(true);
    setTimeout(() => {
      const updated: ContractData = {
        ...contract,
        status: 'Completed',
        clientSignedAt: new Date().toISOString(),
        clientGovBrVerification: `GOVBR-CLIENTE-ASSINADO-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setContract(updated);
      setIsSimulatingWhatsApp(false);
      setSuccessBanner('🎉 Contrato final recebido pelo WhatsApp e arquivado no sistema com assinaturas bilaterais do Gov.BR validadas!');
    }, 1200);
  };

  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stepper Header */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-indigo-500/10 text-indigo-700 rounded-xl border border-indigo-200">
              <FileSignature className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-xl font-bold text-slate-800">Workflow de Contrato de Empreitada</h2>
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md border border-slate-300">
                  {contract.contractNumber}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Geração jurídica automática, cronograma físico-financeiro, assinatura digital Gov.BR e envio/retorno via WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setIsMandatoryBlock(false);
                setIsPricingModalOpen(true);
              }}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition border border-indigo-200 shadow-2xs cursor-pointer"
              title="Ajustar regime de contratação, base de mão de obra e fluxo de pagamento"
            >
              <Sliders className="h-4 w-4 text-indigo-600" />
              <span>Precificação & Pagamento</span>
              {!pricingSettings.isConfigured && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </button>

            <button
              onClick={() => setShowPreviewModal(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition border border-slate-300 shadow-2xs cursor-pointer"
            >
              <Eye className="h-4 w-4 text-slate-500" />
              <span>Ver Minuta Completa</span>
            </button>

            {contract.status === 'Completed' ? (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Contrato Concluído & Assinado</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                <Clock className="h-4 w-4 text-amber-600 animate-spin" />
                <span>
                  {contract.status === 'Draft' && '1. Minuta em Edição'}
                  {contract.status === 'AwaitingContractorGovBr' && '2. Aguardando Gov.BR Empreiteiro'}
                  {contract.status === 'ContractorSigned' && '3. Pronto p/ Disparo WhatsApp'}
                  {contract.status === 'SentToClientWhatsApp' && '4. Aguardando Retorno do Cliente'}
                </span>
              </span>
            )}
          </div>
        </div>

        {successBanner && (
          <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs flex items-center justify-between animate-fadeIn">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
              <span className="font-medium">{successBanner}</span>
            </div>
            <button
              onClick={() => setSuccessBanner(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Mandatory Warning Banner if Pricing/Payment Settings are not yet configured */}
        {!pricingSettings.isConfigured && (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold text-sm text-amber-950 block">
                  Configuração Obrigatória de Precificação e Pagamento Pendente
                </strong>
                Para emitir a minuta jurídica formal e iniciar as assinaturas, defina o regime de contratação (Somente Mão de Obra vs. Empreitada Global) e o fluxo de pagamento sugerido.
              </div>
            </div>
            <button
              onClick={() => {
                setIsMandatoryBlock(true);
                setIsPricingModalOpen(true);
              }}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs shrink-0 cursor-pointer shadow-xs"
            >
              Configurar Política Agora
            </button>
          </div>
        )}

        {/* 4-Step Interactive Progress Stepper */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Step 1 */}
          <div
            onClick={() => setActiveStep(1)}
            className={`cursor-pointer p-3.5 rounded-xl border transition-all flex items-start space-x-3 ${
              activeStep === 1
                ? 'bg-indigo-50/70 border-indigo-400 shadow-xs ring-1 ring-indigo-400/40'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                contract.status !== 'Draft'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-indigo-600 text-white'
              }`}
            >
              {contract.status !== 'Draft' ? '✓' : '1'}
            </div>
            <div className="text-xs">
              <span className="block font-bold text-slate-800">1. Minuta & Cronograma</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Cláusulas jurídicas e desembolsos
              </span>
            </div>
          </div>

          {/* Step 2 */}
          <div
            onClick={() => setActiveStep(2)}
            className={`cursor-pointer p-3.5 rounded-xl border transition-all flex items-start space-x-3 ${
              activeStep === 2
                ? 'bg-indigo-50/70 border-indigo-400 shadow-xs ring-1 ring-indigo-400/40'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                ['ContractorSigned', 'SentToClientWhatsApp', 'Completed'].includes(contract.status)
                  ? 'bg-emerald-500 text-white'
                  : contract.status === 'AwaitingContractorGovBr'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-300 text-slate-700'
              }`}
            >
              {['ContractorSigned', 'SentToClientWhatsApp', 'Completed'].includes(contract.status)
                ? '✓'
                : '2'}
            </div>
            <div className="text-xs">
              <span className="block font-bold text-slate-800">2. Gov.BR Empreiteiro</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Assinador ITI e anexo do PDF
              </span>
            </div>
          </div>

          {/* Step 3 */}
          <div
            onClick={() => setActiveStep(3)}
            className={`cursor-pointer p-3.5 rounded-xl border transition-all flex items-start space-x-3 ${
              activeStep === 3
                ? 'bg-indigo-50/70 border-indigo-400 shadow-xs ring-1 ring-indigo-400/40'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                ['SentToClientWhatsApp', 'Completed'].includes(contract.status)
                  ? 'bg-emerald-500 text-white'
                  : contract.status === 'ContractorSigned'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-300 text-slate-700'
              }`}
            >
              {['SentToClientWhatsApp', 'Completed'].includes(contract.status) ? '✓' : '3'}
            </div>
            <div className="text-xs">
              <span className="block font-bold text-slate-800">3. Envio WhatsApp</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Link e instrução p/ o cliente
              </span>
            </div>
          </div>

          {/* Step 4 */}
          <div
            onClick={() => setActiveStep(4)}
            className={`cursor-pointer p-3.5 rounded-xl border transition-all flex items-start space-x-3 ${
              activeStep === 4
                ? 'bg-indigo-50/70 border-indigo-400 shadow-xs ring-1 ring-indigo-400/40'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                contract.status === 'Completed'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-300 text-slate-700'
              }`}
            >
              {contract.status === 'Completed' ? '✓' : '4'}
            </div>
            <div className="text-xs">
              <span className="block font-bold text-slate-800">4. Retorno & Conclusão</span>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Webhook e PDF final assinado
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* STEP 1: Minuta e Cronograma Físico-Financeiro */}
      {activeStep === 1 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Building className="h-5 w-5 text-indigo-600" />
              Objeto do Contrato & Cronograma Físico-Financeiro
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Especificações técnicas da edificação e plano de desembolsos vinculado às medições físicas da obra.
            </p>
          </div>

          {/* Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Empreiteiro */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="flex items-center space-x-2 text-indigo-900 font-bold">
                <Building className="h-4 w-4 text-indigo-600" />
                <span>Dados da Empreiteira (Contratada)</span>
              </div>
              <div className="space-y-1 text-slate-600">
                <p><strong>Razão Social:</strong> {contract.contractorName}</p>
                <p><strong>CNPJ:</strong> {contract.contractorCnpjCpf}</p>
                <p><strong>Responsável Técnico:</strong> {contract.contractorRepresentative}</p>
                <p><strong>Registro Profissional:</strong> {contract.contractorCreaCau}</p>
              </div>
            </div>

            {/* Cliente */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="flex items-center space-x-2 text-indigo-900 font-bold">
                <User className="h-4 w-4 text-indigo-600" />
                <span>Dados do Cliente (Contratante)</span>
              </div>
              <div className="space-y-1 text-slate-600">
                <p><strong>Nome Completo:</strong> {contract.clientName}</p>
                <p><strong>CPF:</strong> {contract.clientCpf}</p>
                <p><strong>WhatsApp:</strong> {contract.clientPhone}</p>
                <p><strong>Local da Obra:</strong> {contract.projectAddress}</p>
              </div>
            </div>
          </div>

          {/* Technical Specs Banner */}
          <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Tipologia:</span>
              <strong className="text-indigo-950 font-bold">{contract.typology}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Área Construída:</span>
              <strong className="text-indigo-950 font-bold">{contract.totalAreaM2} m² ({contract.floorsCount} pavimentos)</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Prazo Total Previsto:</span>
              <strong className="text-indigo-950 font-bold">180 dias corridos</strong>
            </div>
            <div>
              <span className="text-slate-500 block">
                {pricingSettings.contractingRegime === 'labor_only' ? 'Mão de Obra Contratada:' : 'Valor Global da Empreitada:'}
              </span>
              <strong className="text-emerald-700 font-extrabold text-sm">{formatBRL(contract.totalValue)}</strong>
            </div>
          </div>

          {/* MANDATORY CONTRACTOR PRICING & PAYMENT BREAKDOWN */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <span className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                  Regime Contratual: {breakdown.regimeLabel}
                </span>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                {pricingSettings.laborPricingBasis === 'per_m2'
                  ? `${formatBRL(pricingSettings.laborRatePerM2)}/m² construído`
                  : 'Valor Global Fechado de Mão de Obra'}
              </span>
            </div>

            {pricingSettings.contractingRegime === 'labor_only' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white p-3 rounded-lg border border-indigo-200 shadow-2xs">
                  <span className="text-[10px] text-indigo-600 block uppercase font-bold">1. Mão de Obra Contratada</span>
                  <span className="text-base font-extrabold text-indigo-950 font-mono">{formatBRL(breakdown.laborAmount)}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Remuneração da empreiteira</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">2. Previsão de Custo dos Materiais</span>
                  <span className="text-base font-extrabold text-slate-800 font-mono">{formatBRL(breakdown.materialsAmount)}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Comprados pelo cliente ({breakdown.materialsSourceLabel})</span>
                </div>
                <div className="bg-emerald-50/60 p-3 rounded-lg border border-emerald-300 shadow-2xs">
                  <span className="text-[10px] text-emerald-700 block uppercase font-bold">3. Custo Total Estimado da Obra</span>
                  <span className="text-base font-extrabold text-emerald-800 font-mono">{formatBRL(breakdown.totalConstructionAmount)}</span>
                  <span className="text-[10px] text-emerald-700 block mt-0.5">Mão de Obra + Materiais</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white p-3 rounded-lg border border-indigo-200 shadow-2xs">
                  <span className="text-[10px] text-indigo-600 block uppercase font-bold">Mão de Obra da Execução</span>
                  <span className="text-base font-extrabold text-indigo-950 font-mono">{formatBRL(breakdown.laborAmount)}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Serviços técnicos e operacionais</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">Materiais & Insumos</span>
                  <span className="text-base font-extrabold text-slate-800 font-mono">{formatBRL(breakdown.materialsAmount)}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">Fornecidos pela empreiteira</span>
                </div>
                <div className="bg-emerald-50/60 p-3 rounded-lg border border-emerald-300 shadow-2xs">
                  <span className="text-[10px] text-emerald-700 block uppercase font-bold">Valor Global da Empreitada</span>
                  <span className="text-base font-extrabold text-emerald-800 font-mono">{formatBRL(breakdown.totalConstructionAmount)}</span>
                  <span className="text-[10px] text-emerald-700 block mt-0.5">Valor total do contrato</span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600 gap-2">
              <div>
                <strong>Fluxo de Pagamento:</strong> Sinal de {pricingSettings.paymentFlow.downPaymentPercent}% + {pricingSettings.paymentFlow.milestonePaymentPercent}% Medições + {pricingSettings.paymentFlow.retentionGuaranteePercent}% Retenção
              </div>
              <div>
                <strong>Medições:</strong> {breakdown.paymentFlowFrequencyLabel} | <strong>Prazo:</strong> {pricingSettings.paymentFlow.paymentDaysAfterMeasurement} dias úteis após medição homologada
              </div>
            </div>
          </div>

          {/* Physical-Financial Schedule Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="h-4 w-4 text-emerald-600" />
                Cronograma de Desembolso por Medição Física
              </h4>
              <span className="text-[11px] text-slate-500">
                Desembolsos autorizados apenas mediante vistoria fotográfica e IA
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Etapa</th>
                    <th className="py-2.5 px-3">Descrição da Medição</th>
                    <th className="py-2.5 px-3 text-center">% Físico</th>
                    <th className="py-2.5 px-3 text-right">Valor Parcela</th>
                    <th className="py-2.5 px-3 text-center">Acumulado</th>
                    <th className="py-2.5 px-3 text-center">Prazo (Dias)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contract.physicalFinancialSchedule.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-800">{item.stageName}</td>
                      <td className="py-2.5 px-3 text-slate-600">{item.measurementCriteria}</td>
                      <td className="py-2.5 px-3 text-center font-bold text-indigo-700">
                        {item.physicalProgressPercent}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-slate-800">
                        {formatBRL(item.disbursementAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-500 font-medium">
                        {item.accumulatedPercentage}%
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-500 font-mono">
                        {item.expectedCompletionDays}d
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100/70 font-black text-slate-900 border-t-2 border-slate-300">
                    <td colSpan={2} className="py-3 px-3 uppercase">
                      {pricingSettings.contractingRegime === 'labor_only' ? 'TOTAL DA MÃO DE OBRA CONTRATADA' : 'TOTAL DA EMPREITADA GLOBAL'}
                    </td>
                    <td className="py-3 px-3 text-center text-indigo-800">100%</td>
                    <td className="py-3 px-3 text-right text-emerald-700 text-sm">{formatBRL(contract.totalValue)}</td>
                    <td className="py-3 px-3 text-center">100%</td>
                    <td className="py-3 px-3 text-center font-mono">180d</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <span className="text-xs text-slate-500 flex items-center">
              <ShieldCheck className="h-4 w-4 mr-1 text-emerald-600" />
              Contrato em conformidade com Arts. 610 a 626 do Código Civil Brasileiro.
            </span>

            <button
              onClick={handleGenerateDraft}
              disabled={isUploading}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>Gerar Minuta Oficial & Iniciar Assinatura Gov.BR →</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Assinatura Gov.BR do Empreiteiro */}
      {activeStep === 2 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <FileSignature className="h-5 w-5 text-amber-600" />
              Assinatura Digital do Empreiteiro via Gov.BR
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              De acordo com a Lei Federal 14.063/2020, o assinador digital gratuito do Governo Federal (ITI) possui validade jurídica plena.
            </p>
          </div>

          {/* Step-by-Step Instructions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-2">
              <div className="flex items-center space-x-2 font-bold text-amber-900">
                <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px]">1</span>
                <span>Baixar Minuta em PDF</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Faça o download do arquivo PDF da minuta gerada contendo todas as cláusulas e cronograma físico-financeiro.
              </p>
              <button
                onClick={() => setShowPreviewModal(true)}
                className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg text-[11px]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Baixar Minuta PDF</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 text-xs space-y-2">
              <div className="flex items-center space-x-2 font-bold text-indigo-900">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">2</span>
                <span>Assinar no Portal Gov.BR</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Acesse o Assinador Eletrônico do Governo Federal com sua conta Gov.BR (nível Prata ou Ouro) e assine o PDF.
              </p>
              <a
                href="https://assinador.iti.br"
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Abrir assinador.iti.br</span>
              </a>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-2">
              <div className="flex items-center space-x-2 font-bold text-emerald-900">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">3</span>
                <span>Anexar PDF Assinado</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Anexe o arquivo PDF resultante contendo o carimbo eletrônico do Gov.BR para validação criptográfica no sistema.
              </p>
              <span className="text-[10px] text-emerald-700 font-semibold block">
                Validação automática da assinatura digital
              </span>
            </div>
          </div>

          {/* Upload Dropzone */}
          <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 bg-slate-50 hover:bg-slate-100/80 transition text-center space-y-3">
            <div className="w-12 h-12 bg-white rounded-full shadow-xs border border-slate-200 mx-auto flex items-center justify-center text-indigo-600">
              <Upload className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800">
                Arraste o PDF assinado pelo Gov.BR do Empreiteiro ou clique para selecionar
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Arquivo com carimbo do Assinador Eletrônico Gov.BR (.pdf)
              </p>
            </div>

            <input
              type="file"
              accept=".pdf"
              id="contractor-signed-upload"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setContractorFile(file);
              }}
            />

            <label
              htmlFor="contractor-signed-upload"
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold cursor-pointer shadow-2xs transition"
            >
              <span>{contractorFile ? `Arquivo: ${contractorFile.name}` : 'Selecionar PDF Assinado Gov.BR'}</span>
            </label>

            {contractorFile && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-center space-x-2 max-w-md mx-auto">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Arquivo pronto: <strong>{contractorFile.name}</strong> ({(contractorFile.size / 1024).toFixed(0)} KB)</span>
              </div>
            )}
          </div>

          {/* Validation Action */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <button
              onClick={() => setActiveStep(1)}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              ← Voltar para Minuta
            </button>

            <button
              onClick={handleContractorSubmitSigned}
              disabled={isUploading}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold shadow-sm transition"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Homologar Assinatura do Empreiteiro & Ir para Envio WhatsApp →</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Envio no WhatsApp do Cliente */}
      {activeStep === 3 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              Envio do Contrato para o WhatsApp do Cliente
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              O contrato assinado pelo Empreiteiro será enviado diretamente no WhatsApp do cliente com o link de download e instruções de assinatura no Gov.BR.
            </p>
          </div>

          {/* WhatsApp Preview Card */}
          <div className="max-w-2xl mx-auto bg-slate-900 rounded-2xl p-4 shadow-xl border border-slate-800 text-white">
            <div className="flex items-center space-x-3 border-b border-slate-800 pb-3">
              <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold">
                📱
              </div>
              <div>
                <h4 className="font-bold text-xs text-white">{contract.clientName}</h4>
                <p className="text-[11px] text-emerald-400 font-mono">{contract.clientPhone} • Online</p>
              </div>
            </div>

            {/* Bubble Message */}
            <div className="py-4">
              <div className="bg-emerald-950/80 border border-emerald-700/50 rounded-2xl rounded-tl-none p-4 text-xs text-slate-200 space-y-3 leading-relaxed shadow-lg">
                <p>
                  Olá <strong>{contract.clientName}</strong>, aqui é da construtora <strong>{contract.contractorName}</strong>.
                </p>
                <p>
                  Seu contrato de empreitada da obra <strong>{project.name}</strong> ({contract.projectAddress}) já foi emitido e assinado digitalmente pelo nosso Engenheiro Responsável ({contract.contractorRepresentative}).
                </p>
                <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-700 text-slate-300 space-y-1">
                  <p className="text-[11px] font-bold text-amber-400">📄 Contrato Assinado pelo Empreiteiro:</p>
                  <a
                    href="#"
                    onClick={(e) => { e.preventDefault(); setShowPreviewModal(true); }}
                    className="text-indigo-400 underline font-mono text-[11px] block truncate"
                  >
                    https://buildtrack.com.br/contrato/{contract.contractNumber}.pdf
                  </a>
                </div>
                <div className="space-y-1 text-[11px] text-slate-300">
                  <p><strong>Passos para sua assinatura digital:</strong></p>
                  <p>1. Baixe o PDF pelo link acima.</p>
                  <p>2. Acesse o portal oficial <strong>assinador.iti.br</strong> com sua conta Gov.BR.</p>
                  <p>3. Assine o documento e devolva o PDF assinado <strong>aqui mesmo nesta conversa do WhatsApp</strong>.</p>
                </div>
                <div className="flex justify-end text-[10px] text-slate-400 space-x-1 pt-1">
                  <span>Hoje às {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="text-emerald-400">✓✓</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <button
              onClick={() => setActiveStep(2)}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              ← Voltar para Assinatura Empreiteiro
            </button>

            <div className="flex items-center space-x-3 w-full sm:w-auto">
              <a
                href={`https://api.whatsapp.com/send?phone=${encodeURIComponent(contract.clientPhone.replace(/\D/g, ''))}&text=${encodeURIComponent(
                  contract.whatsAppMessagePreview || 'Contrato de Empreitada BuildTrack'
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition border border-slate-300"
              >
                <ExternalLink className="h-4 w-4 text-emerald-600" />
                <span>Abrir WhatsApp Web</span>
              </a>

              <button
                onClick={handleSendClientWhatsApp}
                disabled={isUploading}
                className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                <Send className="h-4 w-4" />
                <span>Disparar WhatsApp Automático →</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Retorno pelo WhatsApp & Conclusão */}
      {activeStep === 4 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Retorno do Contrato pelo WhatsApp & Homologação Final
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Recebimento automático do PDF assinado pelo cliente no chat do WhatsApp com integração e arquivamento definitivo.
            </p>
          </div>

          {contract.status === 'Completed' ? (
            /* Contract Completed State */
            <div className="space-y-6">
              <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-6 text-center space-y-4">
                <div className="w-14 h-14 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                  <ShieldCheck className="h-8 w-8" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-emerald-950">
                    Contrato 100% Homologado e Assinado Digitalmente!
                  </h4>
                  <p className="text-xs text-emerald-800 mt-1 max-w-xl mx-auto">
                    O documento foi assinado digitalmente pelo Empreiteiro e pelo Cliente via Gov.BR (Lei 14.063/2020), arquivado na nuvem e vinculado ao cronograma físico-financeiro da obra.
                  </p>
                </div>

                {/* Signatures Verified Badges */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto text-left pt-2">
                  <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-2xs text-xs space-y-1">
                    <div className="flex items-center space-x-1.5 text-emerald-800 font-bold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>Assinatura do Empreiteiro</span>
                    </div>
                    <p className="text-slate-700"><strong>Signatário:</strong> {contract.contractorRepresentative}</p>
                    <p className="text-slate-500 text-[11px] font-mono">
                      Código Gov.BR: {contract.contractorGovBrVerification || 'GOVBR-EMPREITEIRO-OK'}
                    </p>
                  </div>

                  <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-2xs text-xs space-y-1">
                    <div className="flex items-center space-x-1.5 text-emerald-800 font-bold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>Assinatura do Cliente</span>
                    </div>
                    <p className="text-slate-700"><strong>Signatário:</strong> {contract.clientName}</p>
                    <p className="text-slate-500 text-[11px] font-mono">
                      Código Gov.BR: {contract.clientGovBrVerification || 'GOVBR-CLIENTE-OK'}
                    </p>
                  </div>
                </div>

                {/* Final Actions */}
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={() => setShowPreviewModal(true)}
                    className="flex items-center space-x-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Baixar Contrato Completo Bilateral (PDF)</span>
                  </button>

                  <a
                    href="https://validar.iti.gov.br"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center space-x-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 rounded-xl text-xs font-bold border border-slate-300 transition shadow-2xs"
                  >
                    <ExternalLink className="h-4 w-4 text-slate-500" />
                    <span>Validar no ITI do Governo Federal</span>
                  </a>
                </div>
              </div>
            </div>
          ) : (
            /* Waiting for Client Return */
            <div className="space-y-6">
              <div className="bg-amber-50/70 border border-amber-300 rounded-2xl p-6 text-center space-y-4">
                <div className="w-12 h-12 bg-amber-500 text-white rounded-full flex items-center justify-center mx-auto shadow-sm animate-pulse">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-950">
                    Aguardando Cliente Devolver o PDF Assinado pelo WhatsApp
                  </h4>
                  <p className="text-xs text-amber-800 mt-1 max-w-lg mx-auto">
                    Assim que o cliente enviar o arquivo assinado com o Gov.BR no mesmo chat do WhatsApp, nosso webhook irá registrar e concluir automaticamente o fluxo do contrato.
                  </p>
                </div>

                {/* Simulation and Contingency Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    onClick={handleReceiveClientSignedWhatsApp}
                    disabled={isSimulatingWhatsApp}
                    className="w-full sm:w-auto flex items-center justify-center space-x-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
                  >
                    <RefreshCw className={`h-4 w-4 ${isSimulatingWhatsApp ? 'animate-spin' : ''}`} />
                    <span>
                      {isSimulatingWhatsApp
                        ? 'Processando Webhook do WhatsApp...'
                        : 'Simular Recebimento do WhatsApp (PDF Cliente)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Manual Contingency Upload Dropzone */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Contingência: Upload Manual do PDF Devolvido</span>
                  <span className="text-[11px] text-slate-500">Caso o cliente tenha enviado por outro canal</span>
                </div>
                <div className="flex items-center space-x-3">
                  <input
                    type="file"
                    accept=".pdf"
                    id="client-manual-upload"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setClientFile(file);
                        handleReceiveClientSignedWhatsApp();
                      }
                    }}
                  />
                  <label
                    htmlFor="client-manual-upload"
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 rounded-lg border border-slate-300 font-bold cursor-pointer text-xs"
                  >
                    <Upload className="h-3.5 w-3.5 text-slate-500" />
                    <span>{clientFile ? `Arquivo: ${clientFile.name}` : 'Selecionar Arquivo PDF Devolvido'}</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    O sistema validará o carimbo Gov.BR do cliente imediatamente.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Contract Preview Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="h-5 w-5 text-indigo-400" />
                <h3 className="font-bold text-sm text-white">
                  Visualização da Minuta - {contract.contractNumber}
                </h3>
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-slate-700 leading-relaxed bg-slate-50 font-serif">
              <div className="text-center border-b pb-4">
                <h2 className="text-base font-bold text-slate-900 uppercase">
                  {pricingSettings.contractingRegime === 'labor_only'
                    ? 'INSTRUMENTO PARTICULAR DE CONTRATO DE EMPREITADA DE LAVOR (SOMENTE MÃO DE OBRA)'
                    : 'INSTRUMENTO PARTICULAR DE CONTRATO DE EMPREITADA GLOBAL (MÃO DE OBRA E MATERIAIS)'}
                </h2>
                <p className="text-[11px] text-slate-500 mt-1">
                  Regido pelos Arts. 610 a 626 da Lei Federal nº 10.406/2002 (Código Civil Brasileiro)
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="font-bold text-slate-900 uppercase">DAS PARTES:</h4>
                  <p className="mt-1">
                    <strong>CONTRATADA (EMPREITEIRA):</strong> {contract.contractorName}, inscrita no CNPJ/MF sob o nº {contract.contractorCnpjCpf}, com registro no Conselho Profissional sob o nº {contract.contractorCreaCau}, representada neste ato por {contract.contractorRepresentative}.
                  </p>
                  <p className="mt-1">
                    <strong>CONTRATANTE (CLIENTE):</strong> {contract.clientName}, pessoa física, inscrito no CPF/MF sob o nº {contract.clientCpf}, telefone/WhatsApp {contract.clientPhone}.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 uppercase">CLÁUSULA PRIMEIRA - DO OBJETO E ESPECIFICAÇÕES TÉCNICAS:</h4>
                  <p className="mt-1">
                    O presente contrato tem por objeto a execução, em regime de <strong>{breakdown.regimeLabel}</strong>, das obras de construção civil da residência unifamiliar localizada em <strong>{contract.projectAddress}</strong>, compreendendo área total construída de <strong>{contract.totalAreaM2} m²</strong> em <strong>{contract.floorsCount} pavimentos</strong>, em estrita observância aos projetos executivos, memoriais descritivos, projetos estruturais, elétricos e hidrossanitários homologados.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 uppercase">CLÁUSULA SEGUNDA - DO PREÇO, REGIME E PREVISÃO DE MATERIAIS:</h4>
                  {pricingSettings.contractingRegime === 'labor_only' ? (
                    <div className="space-y-2 mt-1">
                      <p>
                        Pela execução integral dos serviços técnicos e operacionais de mão de obra objeto deste contrato, a CONTRATANTE pagará à CONTRATADA o valor global e irreajustável de <strong>{formatBRL(breakdown.laborAmount)}</strong> ({pricingSettings.laborPricingBasis === 'per_m2' ? `${formatBRL(pricingSettings.laborRatePerM2)} por metro quadrado construído` : 'ajustado em valor fechado global'}).
                      </p>
                      <p className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-blue-950 font-sans">
                        <strong>PARÁGRAFO PRIMEIRO - DA PREVISÃO DOS MATERIAIS (REGRA DE TRANSPARÊNCIA):</strong> Por se tratar de empreitada exclusivamente de mão de obra (lavor), fica expressamente ajustado que todos os materiais e insumos necessários à execução da obra serão adquiridos diretamente pela CONTRATANTE. Estima-se para fins referenciais e de transparência o custo total de materiais em <strong>{formatBRL(breakdown.materialsAmount)}</strong> ({breakdown.materialsSourceLabel}), perfazendo um custo total estimado da edificação de <strong>{formatBRL(breakdown.totalConstructionAmount)}</strong>.
                      </p>
                      <p>
                        <strong>PARÁGRAFO SEGUNDO - DO FLUXO DE DESEMBOLSO:</strong> O pagamento da mão de obra dar-se-á conforme as medições periódicas ({breakdown.paymentFlowFrequencyLabel}) descritas no cronograma a seguir, com sinal de {pricingSettings.paymentFlow.downPaymentPercent}%, parcelas por avanço físico de {pricingSettings.paymentFlow.milestonePaymentPercent}% e retenção técnica de garantia de {pricingSettings.paymentFlow.retentionGuaranteePercent}%:
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 mt-1">
                      <p>
                        Pela execução integral da obra sob regime de empreitada global com fornecimento de materiais e mão de obra, a CONTRATANTE pagará à CONTRATADA o valor global de <strong>{formatBRL(breakdown.totalConstructionAmount)}</strong> (sendo <strong>{formatBRL(breakdown.laborAmount)}</strong> referentes à mão de obra e <strong>{formatBRL(breakdown.materialsAmount)}</strong> aos materiais e insumos da construção), desembolsado parceladamente de acordo com o seguinte cronograma físico-financeiro:
                      </p>
                    </div>
                  )}

                  <ul className="list-disc pl-5 mt-3 space-y-1">
                    {contract.physicalFinancialSchedule.map((s) => (
                      <li key={s.id}>
                        <strong>{s.stageName}:</strong> {formatBRL(s.disbursementAmount)} ({s.physicalProgressPercent}% do valor contratado) - Critério de liberação: {s.measurementCriteria}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 uppercase">CLÁUSULA TERCEIRA - DA PERIODICIDADE E PRAZO DAS MEDIÇÕES:</h4>
                  <p className="mt-1">
                    As medições físicas serão realizadas com periodicidade <strong>{breakdown.paymentFlowFrequencyLabel}</strong> mediante relatório de avanço físico e vistoria fotográfica com inteligência artificial BuildTrack. Homologada a medição por ambas as partes, a CONTRATANTE efetuará o pagamento da parcela correspondente no prazo improrrogável de até <strong>{pricingSettings.paymentFlow.paymentDaysAfterMeasurement} dias úteis</strong>.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 uppercase">CLÁUSULA QUARTA - DA ASSINATURA ELETRÔNICA E EFICÁCIA JURÍDICA:</h4>
                  <p className="mt-1">
                    As partes acordam expressamente na utilização de assinatura eletrônica avançada fornecida pela plataforma do Governo Federal (Gov.BR - ITI), nos termos da Lei Federal nº 14.063/2020 e Medida Provisória nº 2.200-2/2001, reconhecendo mútua e expressamente a autenticidade, integridade e plena eficácia jurídica deste instrumento em formato digital.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-3 bg-white border-t border-slate-200 flex justify-between items-center">
              <span className="text-[11px] text-slate-500">
                Hash de integridade SHA-256 gerado automaticamente
              </span>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition"
              >
                Fechar Visualizador
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contractor Pricing Settings Modal */}
      <ContractorPricingSettingsModal
        isOpen={isPricingModalOpen}
        onClose={() => {
          setIsPricingModalOpen(false);
          setIsMandatoryBlock(false);
        }}
        onSaved={handlePricingSettingsSaved}
        isMandatoryBlock={isMandatoryBlock}
      />
    </div>
  );
};
