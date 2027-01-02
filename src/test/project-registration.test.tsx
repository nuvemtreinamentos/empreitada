import React from "react";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../app/BuildTrackApp";
import { rebalanceWeights } from "../app/utils/projectProgress";
import { setStorageUser, getUserStorage, hydrateUserStorage, getStorageSyncStatus, flushUserStorage } from "../app/services/userStorage";
import { installRemoteDataFixture } from "./remote-data-fixture";
import * as api from "../app/services/apiClient";

vi.mock("../app/context/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    user: { id: "test-user" },
    session: { access_token: "simulated-session" },
    loading: false,
    authError: null,
    signOut: vi.fn(),
  }),
  getSessionAccessToken: () => null,
}));

vi.mock("../app/components/GanttView", () => ({ GanttView: () => null }));
vi.mock("../app/components/CrewCapacityView", () => ({ CrewCapacityView: () => null }));
vi.mock("../app/components/ProcurementQueueView", () => ({ ProcurementQueueView: () => null }));
vi.mock("../app/components/PhotoAnalysisTimelineView", () => ({
  PhotoAnalysisTimelineView: () => null,
}));

describe("Cadastro de projeto", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    installRemoteDataFixture();
    localStorage.clear();
    setStorageUser(null);
    await hydrateUserStorage("test-user", "test-user");
  });

  it("começa sem dados de exemplo e persiste os envolvidos informados", async () => {
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    expect(screen.queryByText("Código Interno da Obra")).not.toBeInTheDocument();
    expect(await screen.findByLabelText(/nome do empreendimento/i)).toHaveValue("");
    expect(screen.getByLabelText(/nome do proprietário/i)).toHaveValue("");
    expect(screen.getByLabelText("Engenheiro Responsável")).toHaveValue("");
    expect(screen.getByLabelText("Arquiteto Responsável")).toHaveValue("");

    fireEvent.change(screen.getByLabelText(/nome do empreendimento/i), {
      target: { value: "Obra real" },
    });
    fireEvent.change(screen.getByLabelText(/nome do proprietário/i), { target: { value: "Ana" } });
    fireEvent.click(screen.getByRole("button", { name: /adicionar outro envolvido/i }));
    fireEvent.change(screen.getByLabelText("Nome do envolvido 1"), {
      target: { value: "Beatriz" },
    });
    fireEvent.change(screen.getByLabelText("Função do envolvido 1"), {
      target: { value: "Arquiteta" },
    });
    fireEvent.change(screen.getByLabelText("Contato do envolvido 1"), {
      target: { value: "contato real" },
    });
    fireEvent.click(screen.getByRole("button", { name: /adicionar outro envolvido/i }));
    fireEvent.click(screen.getByRole("button", { name: /remover envolvido 2/i }));
    expect(screen.queryByLabelText("Nome do envolvido 2")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /2\. localização/i }));
    for (const select of screen.getAllByRole("combobox").filter((element) => element.tagName === "SELECT")) {
      expect(select).toHaveValue("");
    }
    const ufSelect = screen.getByLabelText("Estado (UF)") as HTMLSelectElement;
    expect(ufSelect.options).toHaveLength(28);
    expect(within(ufSelect).getByRole("option", { name: "Acre (AC)" })).toBeInTheDocument();
    expect(within(ufSelect).getByRole("option", { name: "Tocantins (TO)" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Estado (UF)"), { target: { value: "SP" } });
    const cityInput = screen.getByLabelText("Município / Cidade") as HTMLInputElement;
    expect(cityInput).not.toBeDisabled();
    fireEvent.change(cityInput, { target: { value: "Camp" } });
    expect(screen.getByRole("option", { name: "Campinas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Campinas" }));
    expect(cityInput).toHaveValue("Campinas");
    fireEvent.click(screen.getByRole("button", { name: /5\. etapas construtivas/i }));
    const stages = [
      ["Estudo de viabilidade", 1], ["Projetos", 5], ["Licenciamento", 2],
      ["Planejamento e contratação", 1], ["Serviços preliminares", 3], ["Fundações", 8],
      ["Estrutura", 17], ["Vedações, cobertura e instalações", 30], ["Acabamentos", 31],
      ["Entrega e regularização", 2],
    ] as const;
    stages.forEach(([name, weight], index) => {
      expect(screen.getByLabelText(`Nome da etapa ${index + 1}`)).toHaveValue(name);
      expect(screen.getByLabelText(`% do custo total da etapa ${index + 1}`)).toHaveValue(weight);
    });
    expect(screen.getByRole("columnheader", { name: "% do custo total" })).toBeVisible();
    expect(screen.getByText("100%")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /7\. equipes/i }));
    expect(screen.getByText("Total: 0 operários")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /8\. revisão/i }));
    expect(screen.getByText(/Arquiteta:/).parentElement).toHaveTextContent("Beatriz");
    fireEvent.click(screen.getByRole("button", { name: /criar e salvar obra/i }));
    await waitFor(() => expect(getStorageSyncStatus().pending).toBe(0));

    const [saved] = JSON.parse(getUserStorage().getItem("buildtrack_projects")!);
    expect(saved).toMatchObject({
      name: "Obra real",
      ownerName: "Ana",
      budgetTotal: 0,
      areaSqm: 0,
      startDate: "",
      activeWorkers: 0,
      crewTeam: [],
      otherParticipants: [{ name: "Beatriz", role: "Arquiteta", contact: "contato real" }],
    });
    expect(saved.milestones.map(({ name, weight }: { name: string; weight: number }) => [name, weight])).toEqual(stages);
    expect(saved.milestones.every((stage: { plannedCost: number }) => stage.plannedCost === 0)).toBe(true);
    expect(
      within(screen.getByRole("region", { name: /envolvidos no projeto/i })).getByText(
        /Arquiteta: Beatriz/,
      ),
    ).toBeVisible();
    unmount();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));
    fireEvent.click(screen.getByText("Obra real"));
    expect(
      within(screen.getByRole("region", { name: /envolvidos no projeto/i })).getByText(
        /Arquiteta: Beatriz.*contato real/,
      ),
    ).toBeVisible();
  });

  it("preserva obras existentes ao criar uma obra parcial na etapa 1", async () => {
    getUserStorage().setItem("buildtrack_projects", JSON.stringify([{
      id: "existente",
      name: "Obra anterior",
      code: "OBR-ANTIGA",
      typology: "",
      location: "",
      state: "SP",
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
      milestones: [],
    }]));
    await flushUserStorage(["buildtrack_projects"]);

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    fireEvent.change(await screen.findByLabelText(/nome do empreendimento/i), {
      target: { value: "Obra nova" },
    });
    fireEvent.click(screen.getByRole("button", { name: /próximo/i }));

    await waitFor(() => {
      expect(getStorageSyncStatus().pending).toBe(0);
      expect(JSON.parse(getUserStorage().getItem("buildtrack_projects") || "[]")).toHaveLength(2);
    });
    fireEvent.click(screen.getByRole("button", { name: /fechar cadastro/i }));
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));

    expect(screen.getByRole("article", { name: "Obra — Obra nova" })).toBeVisible();
    expect(screen.getByRole("article", { name: "Obra — Obra anterior" })).toBeVisible();
  });

  it("cria a obra na etapa 1 e extrai em segundo plano ao avançar da lista de materiais", async () => {
    const job = {
      id: "job-1", status: "completed", createdAt: "", totalUnits: 1, completedUnits: 1, failedUnits: 0,
      progressPercent: 100, resultPendingReview: true, units: [],
      report: {
        documentos: [], especificacoes: [], divergencias: [], itens_nao_quantificados: [],
        itens: [{ descricao: "Cimento", quantidade: 4, unidade: "sc", papel: "compra" }],
      },
    };
    const remote = vi.mocked(api.apiFetch).getMockImplementation()!;
    let release!: () => void;
    const uploaded = new Promise<void>((resolve) => { release = resolve; });
    vi.mocked(api.apiFetch).mockImplementation(async (path, init) => {
      if (path === "/api/material-list/extractions") {
        await uploaded;
        return Response.json({ ...job, status: "queued", report: null }, { status: 202 });
      }
      if (path === "/api/material-list/extractions/job-1") return Response.json(job);
      return remote(path, init);
    });
    const stored = () => JSON.parse(getUserStorage().getItem("buildtrack_projects") || "[]");

    const { container } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    fireEvent.change(await screen.findByLabelText(/nome do empreendimento/i), { target: { value: "Obra cedo" } });
    fireEvent.click(screen.getByRole("button", { name: /próximo/i }));
    expect(stored()).toMatchObject([{ name: "Obra cedo" }]);

    fireEvent.click(screen.getByRole("button", { name: /6\. /i }));
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(["%PDF-1.7"], "planta.pdf", { type: "application/pdf" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: /próximo/i }));
    expect(screen.getByText(/equipes & mão de obra de campo/i)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /fechar cadastro/i }));
    release();
    await waitFor(() => expect(stored()[0].materials).toMatchObject([{ name: "Cimento" }]));
    expect(stored()).toHaveLength(1);
    expect(stored()[0].pendingExtractionJobIds).toEqual([]);
  });

  it("mostra o progresso da extração somente na aba de materiais", async () => {
    const job = {
      id: "job-2", status: "processing", createdAt: "", totalUnits: 2, completedUnits: 0, failedUnits: 0,
      progressPercent: 10, resultPendingReview: true, units: [], report: null,
    };
    const remote = vi.mocked(api.apiFetch).getMockImplementation()!;
    vi.mocked(api.apiFetch).mockImplementation(async (path, init) =>
      path === "/api/material-list/extractions/job-2" ? Response.json(job) : remote(path, init));
    getUserStorage().setItem("buildtrack_projects", JSON.stringify([{
      id: "p1", name: "Obra com extração", milestones: [], materials: [], progress: 0, pendingExtractionJobIds: ["job-2"],
    }]));

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));
    fireEvent.click(screen.getByText("Obra com extração"));
    await waitFor(() => expect(vi.mocked(api.apiFetch).mock.calls.some(([path]) => path.endsWith("job-2"))).toBe(true));
    expect(screen.queryByLabelText("Status das extrações")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /materiais & suprimentos/i }));
    expect(await screen.findByLabelText("Status das extrações")).toBeVisible();
  });

  it("mascara telefones, alerta composição diferente de 100% e divide o custo das etapas", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    const phone = await screen.findByLabelText("Telefone / WhatsApp do Engenheiro");
    fireEvent.change(phone, { target: { value: "11987654321" } });
    expect(phone).toHaveValue("(11) 98765-4321");
    const architect = screen.getByLabelText("Telefone / WhatsApp do Arquiteto");
    fireEvent.change(architect, { target: { value: "1134567890" } });
    expect(architect).toHaveValue("(11) 3456-7890");

    fireEvent.click(screen.getByRole("button", { name: /4\./ }));
    fireEvent.change(screen.getByLabelText("Orçamento Geral Previsto (R$)"), { target: { value: "100000" } });
    fireEvent.change(screen.getByLabelText("Percentual de Mão de Obra (%)"), { target: { value: "40" } });
    expect(screen.getByRole("alert")).toHaveTextContent("40%, menor que 100%");
    fireEvent.change(screen.getByLabelText("Percentual de Material (%)"), { target: { value: "70" } });
    expect(screen.getByRole("alert")).toHaveTextContent("110%, maior que 100%");
    fireEvent.change(screen.getByLabelText("Percentual de Material (%)"), { target: { value: "60" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /5\. etapas construtivas/i }));
    expect(screen.getAllByRole("row")[1]).toHaveTextContent(/Mão de obra: R\$\s400,00 · Material: R\$\s600,00/);
  });

  it("exige os dados do trabalhador e fornecedor e oferece a equipe na próxima obra", async () => {
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    render(<App />);
    const openWizard = async (name: string) => {
      fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
      fireEvent.change(await screen.findByLabelText(/nome do empreendimento/i), { target: { value: name } });
      fireEvent.click(screen.getByRole("button", { name: /7\. equipes/i }));
    };

    await openWizard("Primeira");
    fireEvent.click(screen.getByRole("button", { name: /adicionar trabalhador/i }));
    fireEvent.click(screen.getByRole("button", { name: /próximo/i }));
    expect(alert).toHaveBeenLastCalledWith(expect.stringContaining("cada trabalhador"));

    const worker = within(screen.getByRole("group", { name: "Trabalhador 1" }));
    const fill = (label: string, value: string) =>
      fireEvent.change(worker.getByLabelText(label), { target: { value } });
    fill("Nome *", "João");
    fill("WhatsApp *", "11987654321");
    fill("Função *", "Pedreiro");
    fill("Remuneração *", "Dia");
    fill("Valor Remuneração *", "25000");
    expect(worker.getByLabelText("Valor Remuneração *")).toHaveDisplayValue(/250,00/);

    fireEvent.click(screen.getByRole("button", { name: /adicionar fornecedor/i }));
    fireEvent.click(screen.getByRole("button", { name: /próximo/i }));
    expect(alert).toHaveBeenLastCalledWith(expect.stringContaining("cada fornecedor"));
    fireEvent.change(screen.getByLabelText("Nome do fornecedor"), { target: { value: "Concreto SA" } });
    fireEvent.change(screen.getByLabelText("Categoria do fornecedor"), { target: { value: "Concreteira" } });
    fireEvent.click(screen.getByRole("button", { name: /próximo/i }));
    expect(screen.getByText("1 operários")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /fechar cadastro/i }));
    await openWizard("Segunda");
    expect(within(screen.getByRole("group", { name: "Trabalhador 1" })).getByLabelText("Nome *")).toHaveValue("João");
  });

  it("exibe precificação no corpo da página", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /precificação & pagamento/i }));
    expect(
      await within(screen.getByRole("main")).findByText("Precificação & Fluxo de Pagamento Global"),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("fecha exatamente 100% ao redistribuir, inclusive nos casos de borda", () => {
    const rebalance = (...weights: number[]) =>
      rebalanceWeights(weights.map((weight) => ({ weight }))).map((stage) => stage.weight);
    expect(rebalance(10, 30)).toEqual([25, 75]);
    expect(rebalance(1, 1, 1)).toEqual([33.34, 33.33, 33.33]);
    expect(rebalance(0, 0, 0, 0)).toEqual([25, 25, 25, 25]);
    expect(rebalance(0, 7)).toEqual([0, 100]);
    expect(rebalance(0)).toEqual([100]);
    expect(rebalance(80, 80)).toEqual([50, 50]);
    expect(rebalance()).toEqual([]);
  });

  it("redistribui ao remover etapa, não ao adicionar ou editar, e persiste custos na API", async () => {
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    fireEvent.change(await screen.findByLabelText(/nome do empreendimento/i), { target: { value: "Obra personalizada" } });
    fireEvent.click(screen.getByRole("button", { name: /2\. localização/i }));
    fireEvent.change(screen.getByLabelText("Estado (UF)"), { target: { value: "SP" } });
    fireEvent.change(screen.getByLabelText("Município / Cidade"), { target: { value: "Campinas" } });
    fireEvent.click(screen.getByRole("button", { name: /4\./i }));
    fireEvent.change(screen.getByLabelText("Orçamento Geral Previsto (R$)"), { target: { value: "100000" } });
    fireEvent.click(screen.getByRole("button", { name: /5\. etapas construtivas/i }));
    fireEvent.click(screen.getByRole("button", { name: /^remover etapa 1$/i }));
    expect(screen.queryByDisplayValue("Estudo de viabilidade")).not.toBeInTheDocument();
    expect(screen.getByLabelText("% do custo total da etapa 1")).toHaveValue(5.05);
    expect(screen.getByLabelText("% do custo total da etapa 8")).toHaveValue(31.32);
    expect(screen.getByText("100%")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /adicionar etapa/i }));
    fireEvent.change(screen.getByLabelText("Nome da etapa 10"), { target: { value: "Paisagismo" } });
    fireEvent.change(screen.getByLabelText("% do custo total da etapa 10"), { target: { value: "1.5" } });
    expect(screen.getByText("101.5%")).toBeVisible();
    expect(screen.getByText("R$ 1.500,00")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /8\. revisão/i }));
    fireEvent.click(screen.getByRole("button", { name: /criar e salvar obra/i }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /criar e salvar obra/i })).not.toBeInTheDocument());
    unmount();
    setStorageUser(null);
    await hydrateUserStorage("test-user", "test-user");
    const [saved] = JSON.parse(getUserStorage().getItem("buildtrack_projects")!);
    expect(saved.milestones).toHaveLength(10);
    expect(saved.milestones[0]).toMatchObject({ name: "Projetos", weight: 5.05, plannedCost: 5050 });
    expect(saved.milestones[9]).toMatchObject({ name: "Paisagismo", weight: 1.5, plannedCost: 1500 });
    expect(localStorage.length).toBe(0);
  });
});
