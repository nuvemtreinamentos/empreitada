export type Locale = 'pt-BR' | 'en';

export const translations = {
  'pt-BR': {
    appName: 'Empreitada',
    appSubtitle: 'Controle de Obras & Empreitada',
    project: 'Obra',
    status: 'Status',
    overallProgress: 'Progresso Físico Geral',
    scheduleHealth: 'Saúde do Cronograma',
    onTrack: 'No Prazo',
    delayed: 'Atrasado',
    atRisk: 'Em Risco',
    nav: {
      dashboard: 'Visão Geral',
      onboarding: 'Novo Projeto',
      gantt: 'Cronograma & Caminho Crítico',
      procurement: 'Materiais & Suprimentos',
      stock: 'Estoque da obra',
      crews: 'Mão de Obra & Efetivo',
      photos: 'Fotos & Inspeção com IA',
      approvals: 'Aprovações de Compras',
      contract: 'Contrato & Gov.BR',
      housing: 'Alojamento da Equipe',
      report: 'Relatório Semanal'
    },
    onboarding: {
      title: 'Assistente de Configuração da Obra (8 Etapas)',
      step1: '1. Identificação',
      step2: '2. Localização & Índices (SINAPI/CUB)',
      step3: '3. Tipologia & Área',
      step4: '4. Prazos & Orçamento',
      step5: '5. Etapas Construtivas',
      step6: '6. Lista Preliminar de Materiais (Lista de Materiais)',
      step7: '7. Equipes & Mão de Obra',
      step8: '8. Revisão & Inicialização',
      prev: 'Anterior',
      next: 'Próximo',
      finish: 'Concluir & Criar Obra'
    },
    procurement: {
      title: 'Fila de Compras e Suprimentos (Lead Time)',
      urgent: 'URGENTE: Pedido Imediato',
      dueSoon: 'Próximo do Prazo',
      onTrack: 'No Prazo',
      orderBy: 'Pedir até',
      needDate: 'Data de Necessidade',
      supplierQuotes: 'Cotações de Fornecedores',
      draftMessage: 'Gerar Mensagem de Cotação'
    },
    crews: {
      title: 'Previsão de Capacidade & Demanda de Mão de Obra (4 Semanas)',
      activeWorkers: 'Operários Ativos',
      blockedWorkers: 'Bloqueios de Segurança (NR-18/35)',
      shortfall: 'Déficit de Profissionais',
      surplus: 'Ociosidade Detectada',
      balanced: 'Capacidade Balanceada'
    },
    photos: {
      title: 'Inspeção Visual com Inteligência Artificial',
      upload: 'Nova Foto do Canteiro',
      aiAnalysis: 'Análise Multimodal (YOLOv8 + Claude)',
      detectedElements: 'Elementos Detectados',
      safetyIssues: 'Conformidade de Segurança (NR-18)',
      qualityIssues: 'Conformidade Técnica (NBR 6118)',
      recommendations: 'Ações Imediatas Recomendadas'
    },
    approvals: {
      title: 'Aprovações Pendentes de Mensagens e Pedidos',
      strictNotice: 'Regra de Segurança: Nenhuma mensagem para fornecedor é enviada sem sua aprovação explícita.',
      approveAndSend: 'Aprovar & Enviar Mensagem',
      channel: 'Canal'
    },
    projects: {
      title: 'Obras & Projetos',
      subtitle: 'Selecione uma obra para acessar o painel de controle operacional',
      newProject: 'Nova Obra',
      suppliers: 'Fornecedores',
      openProject: 'Abrir Obra',
      backToProjects: '← Obras',
      searchPlaceholder: 'Buscar obras por nome, cidade ou tipologia...',
      all: 'Todas',
      active: 'Em Andamento',
      planning: 'Planejamento',
      completed: 'Concluídas',
      area: 'Área Construída',
      budget: 'Orçamento Previsto',
      spent: 'Investimento Executado',
      forecastEnd: 'Previsão de Término',
      activeWorkers: 'Efetivo no Canteiro',
      currentStage: 'Fase Atual',
      progress: 'Progresso'
    }
  },
  'en': {
    appName: 'Empreitada',
    appSubtitle: 'Construction Project Control',
    project: 'Project',
    status: 'Status',
    overallProgress: 'Overall Physical Progress',
    scheduleHealth: 'Schedule Health',
    onTrack: 'On Track',
    delayed: 'Delayed',
    atRisk: 'At Risk',
    nav: {
      dashboard: 'Overview',
      onboarding: 'New Project (Wizard)',
      gantt: 'Schedule & Critical Path',
      procurement: 'Procurement & Materials',
      stock: 'Site stock',
      crews: 'Crews & Workforce',
      photos: 'Photos & AI Inspection',
      approvals: 'Message Approvals',
      contract: 'Contract & Gov.BR',
      housing: 'Worker Housing',
      report: 'Weekly Report'
    },
    onboarding: {
      title: 'Project Setup Wizard (8 Steps)',
      step1: '1. Identification',
      step2: '2. Location & Reference Indices',
      step3: '3. Typology & Area',
      step4: '4. Deadlines & Budget',
      step5: '5. Construction Milestones',
      step6: '6. Preliminary Lista de Materiais',
      step7: '7. Trades & Crew Team',
      step8: '8. Review & Launch',
      prev: 'Previous',
      next: 'Next',
      finish: 'Finish & Create Project'
    },
    procurement: {
      title: 'Procurement Queue & Lead Times',
      urgent: 'URGENT: Order Now',
      dueSoon: 'Due Soon',
      onTrack: 'On Track',
      orderBy: 'Order by',
      needDate: 'Need Date',
      supplierQuotes: 'Supplier Quotes',
      draftMessage: 'Draft Negotiation Message'
    },
    crews: {
      title: 'Crew Capacity & Demand Forecast (4-Week Lookahead)',
      activeWorkers: 'Active Workers',
      blockedWorkers: 'Safety Blocks (NR-18/35)',
      shortfall: 'Labor Shortfall',
      surplus: 'Surplus Capacity',
      balanced: 'Balanced Capacity'
    },
    photos: {
      title: 'Visual AI Site Inspection',
      upload: 'Upload Site Photo',
      aiAnalysis: 'Multimodal Evaluation (YOLOv8 + Claude)',
      detectedElements: 'Detected Elements',
      safetyIssues: 'Safety Compliance (NR-18)',
      qualityIssues: 'Technical Quality (ABNT NBR)',
      recommendations: 'Recommended Actions'
    },
    approvals: {
      title: 'Pending Message Approvals',
      strictNotice: 'Security Policy: No outbound supplier communication is sent without explicit user approval.',
      approveAndSend: 'Approve & Send Message',
      channel: 'Channel'
    },
    projects: {
      title: 'Projects & Sites',
      subtitle: 'Select a project to access its operational control dashboard',
      newProject: 'New Project (Wizard)',
      suppliers: 'Suppliers',
      openProject: 'Open Project',
      backToProjects: '← Projects',
      searchPlaceholder: 'Search projects by name, location or typology...',
      all: 'All',
      active: 'In Progress',
      planning: 'Planning',
      completed: 'Completed',
      area: 'Built Area',
      budget: 'Total Budget',
      spent: 'Spent to Date',
      forecastEnd: 'Forecast Handover',
      activeWorkers: 'Site Workers',
      currentStage: 'Current Stage',
      progress: 'Progress'
    }
  }
};
