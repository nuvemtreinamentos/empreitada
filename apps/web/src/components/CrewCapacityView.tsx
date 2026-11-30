import React from 'react';
import { ShieldAlert, TrendingUp } from 'lucide-react';
import { ProjectSummary } from './ProjectListView';

interface CrewCapacityViewProps {
  project?: ProjectSummary | null;
}

export const CrewCapacityView: React.FC<CrewCapacityViewProps> = ({ project }) => {
  // Use dynamic crew team if project has one from wizard
  const projectCrew = project?.crewTeam || [];
  const totalActiveWorkers = projectCrew.length > 0
    ? projectCrew.reduce((acc, c) => acc + (c.count || 0), 0)
    : (project?.activeWorkers || 6);

  const baseTrades = projectCrew.length > 0
    ? projectCrew.map(c => ({
        trade: c.trade,
        active: c.count,
        hourlyRate: c.hourlyRate
      }))
    : [
        { trade: 'Pedreiro', active: 2, hourlyRate: 35 },
        { trade: 'Servente', active: 2, hourlyRate: 22 },
        { trade: 'Carpinteiro', active: 1, hourlyRate: 32 },
        { trade: 'Armador', active: 1, hourlyRate: 34 }
      ];

  const weeks = [1, 2, 3, 4].map((weekNumber) => {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() + (weekNumber - 1) * 7);
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    const dates = `${startDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} a ${endDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;

    const trades = baseTrades.map((t, idx) => {
      const capacityHours = t.active * 44;
      // Realistic lookahead demand based on week
      let demandHours = capacityHours;
      if (weekNumber === 2 && idx === 0) demandHours = Math.round(capacityHours * 1.5);
      if (weekNumber === 4 && idx === 1) demandHours = Math.round(capacityHours * 0.5);

      const status = demandHours > capacityHours ? 'Shortfall' : demandHours < capacityHours ? 'Surplus' : 'Balanced';
      return {
        trade: t.trade,
        active: t.active,
        demandHours,
        capacityHours,
        status,
        deficit: demandHours > capacityHours ? demandHours - capacityHours : undefined,
        surplus: demandHours < capacityHours ? capacityHours - demandHours : undefined
      };
    });

    return { weekNumber, dates, trades };
  });

  const safetyAlerts = [
    { worker: 'Antônio Marcos (Servente)', issue: 'Exame Periódico ASO vencido há 5 dias', rule: 'NR-7 / NR-18', blocked: true },
    { worker: 'José Carlos (Pedreiro)', issue: 'Certificação NR-35 (Trabalho em Altura) expira em 10 dias', rule: 'NR-35', blocked: false }
  ];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Dimensionamento & Capacidade de Equipes (Lookahead 4 Semanas)</h2>
          <p className="text-xs text-slate-500">
            {project?.name ? `Equipes alocadas para ${project.name}: ` : ''}
            Cálculo de oferta de horas vs. demanda por etapa construtiva, alertas de escassez e conformidade NR-18/NR-35.
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs">
          <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-medium">
            {totalActiveWorkers} Operários Ativos
          </span>
          <span className="px-2.5 py-1 rounded bg-rose-100 text-rose-800 font-medium">1 Bloqueio de Segurança</span>
        </div>
      </div>

      {/* Safety Compliance Cards */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-1.5">
          <ShieldAlert className="h-4 w-4 text-rose-500" />
          <span>Alertas de Conformidade e Normas Regulamentadoras</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {safetyAlerts.map((alert, i) => (
            <div
              key={i}
              className={`p-3 rounded-lg border text-xs flex items-start justify-between ${
                alert.blocked ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div>
                <span className="font-semibold">{alert.worker}</span>
                <p className="mt-0.5">{alert.issue}</p>
                <span className="font-mono text-[10px] mt-1 inline-block uppercase text-slate-600">Regra: {alert.rule}</span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${alert.blocked ? 'bg-rose-200 text-rose-800' : 'bg-amber-200 text-amber-800'}`}>
                {alert.blocked ? 'IMPEDIDO' : 'ATENÇÃO'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Weekly Forecast Table */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-1.5">
          <TrendingUp className="h-4 w-4 text-amber-500" />
          <span>Balanço Semanal de Mão de Obra</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {weeks.map((w) => (
            <div key={w.weekNumber} className="border rounded-xl p-4 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="font-bold text-sm text-slate-800">Semana {w.weekNumber}</span>
                <span className="text-[10px] text-slate-500">{w.dates}</span>
              </div>

              <div className="space-y-2">
                {w.trades.map((t, idx) => (
                  <div key={idx} className="bg-white p-2.5 rounded border text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">{t.trade}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          t.status === 'Shortfall'
                            ? 'bg-rose-100 text-rose-700'
                            : t.status === 'Surplus'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {t.status === 'Shortfall' ? 'Déficit' : t.status === 'Surplus' ? 'Sobra' : 'OK'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-500 text-[11px]">
                      <span>Disp: {t.capacityHours}h</span>
                      <span>Dem: {t.demandHours}h</span>
                    </div>

                    {t.status === 'Shortfall' && (
                      <div className="text-[10px] text-rose-600 font-semibold mt-1">
                        Recomendação: Escalar +{Math.ceil((t.deficit || 0) / 44)} profissional
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
