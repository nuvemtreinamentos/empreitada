import React from 'react';
import type { ProjectSummary } from './ProjectListView';

export const ContractWorkflowView: React.FC<{ project: ProjectSummary }> = ({ project }) => (
  <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
    Contratos de {project.name}: integração de assinatura e envio ainda não configurada.
    Nenhum contrato, assinatura ou envio é simulado.
  </div>
);
