import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectListView, type ProjectSummary } from "../app/components/ProjectListView";
import { LanguageProvider } from "../app/i18n/LanguageContext";
import { getProjectStage, stageAfterProgress } from "../app/utils/projectStage";

const project = {
  id: "obra",
  name: "Obra A",
  code: "OBR-1",
  typology: "",
  location: "",
  state: "",
  status: "planning",
  progress: 0,
  budgetTotal: 0,
  budgetSpent: 0,
  areaSqm: 0,
  startDate: "",
  expectedEndDate: "",
  activeWorkers: 0,
  currentMilestone: "",
  criticalPathSlackDays: 0,
  indexReference: "",
  stage: "prospeccao",
} as ProjectSummary;

describe("Quadro Kanban de obras", () => {
  it("move a obra arrastando e abre os detalhes em toda a área do cartão", () => {
    const onChangeStage = vi.fn();
    const onSelectProject = vi.fn();
    render(
      <LanguageProvider>
        <ProjectListView
          projects={[project]}
          onSelectProject={onSelectProject}
          onNewProject={vi.fn()}
          onChangeStage={onChangeStage}
        />
      </LanguageProvider>,
    );
    const column = (name: string) => screen.getByRole("region", { name });
    const card = within(column("Prospecção")).getByRole("article", { name: "Obra — Obra A" });

    const data: Record<string, string> = {};
    const dataTransfer = {
      setData: (type: string, value: string) => (data[type] = value),
      getData: (type: string) => data[type] ?? "",
    };
    fireEvent.dragStart(card, { dataTransfer });
    fireEvent.drop(column("Contrato"), { dataTransfer });
    expect(onChangeStage).toHaveBeenLastCalledWith("obra", "contrato");

    expect(within(card).queryByRole("combobox")).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Obra A" }));
    expect(onSelectProject).toHaveBeenCalledWith(project);

    onSelectProject.mockClear();
    fireEvent.click(within(card).getByText("0.0%"));
    expect(onSelectProject).toHaveBeenCalledWith(project);

    onSelectProject.mockClear();
    fireEvent.click(card);
    expect(onSelectProject).toHaveBeenCalledWith(project);
  });

  it("posiciona obras antigas conforme o status", () => {
    const legacy = { progress: 0, stage: undefined };
    expect(getProjectStage({ ...legacy, status: "planning" })).toBe("planejamento");
    expect(getProjectStage({ ...legacy, status: "at_risk" })).toBe("execucao");
    expect(getProjectStage({ ...legacy, status: "completed" })).toBe("entrega");
  });

  it("avança pelo progresso sem regredir nem reativar canceladas", () => {
    expect(stageAfterProgress(project, 10)).toBe("execucao");
    expect(stageAfterProgress(project, 100)).toBe("entrega");
    expect(stageAfterProgress({ ...project, progress: 10 }, 10)).toBe("prospeccao");
    expect(stageAfterProgress({ ...project, stage: "pos_obra" }, 100)).toBe("pos_obra");
    expect(stageAfterProgress({ ...project, stage: "cancelada" }, 100)).toBe("cancelada");
  });
});
