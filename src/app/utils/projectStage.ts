export const PROJECT_STAGES = [
  { id: 'prospeccao', label: 'Prospecção' },
  { id: 'viabilidade', label: 'Análise de viabilidade' },
  { id: 'proposta', label: 'Orçamento e proposta' },
  { id: 'contrato', label: 'Contrato' },
  { id: 'licenciamento', label: 'Projetos e licenciamento' },
  { id: 'planejamento', label: 'Planejamento e mobilização' },
  { id: 'execucao', label: 'Execução' },
  { id: 'entrega', label: 'Entrega e vistoria' },
  { id: 'pos_obra', label: 'Pós-obra e garantia' },
  { id: 'cancelada', label: 'Perdida / Cancelada' },
] as const;

export type ProjectStage = (typeof PROJECT_STAGES)[number]['id'];

interface StagedProject {
  stage?: ProjectStage;
  status: string;
  progress: number;
}

/** Projects saved before the board existed have no stage, so it follows their status. */
export function getProjectStage(project: StagedProject): ProjectStage {
  if (project.stage) return project.stage;
  if (project.status === 'completed') return 'entrega';
  if (project.status === 'in_progress' || project.status === 'at_risk') return 'execucao';
  return 'planejamento';
}

/** Physical progress only moves a project forward, and only when the progress actually changes. */
export function stageAfterProgress(project: StagedProject, newProgress: number): ProjectStage | undefined {
  if (newProgress === project.progress || newProgress <= 0 || project.stage === 'cancelada') {
    return project.stage;
  }
  const order = (stage: ProjectStage) => PROJECT_STAGES.findIndex((item) => item.id === stage);
  const target: ProjectStage = newProgress >= 100 ? 'entrega' : 'execucao';
  return order(target) > order(getProjectStage(project)) ? target : project.stage;
}
