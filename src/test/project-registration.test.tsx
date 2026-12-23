import React from "react";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../app/BuildTrackApp";
import { setStorageUser, getUserStorage, hydrateUserStorage, getStorageSyncStatus } from "../app/services/userStorage";
import { installRemoteDataFixture } from "./remote-data-fixture";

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
    expect(screen.getByLabelText(/nome do empreendimento/i)).toHaveValue("");
    expect(screen.getByLabelText(/nome do proprietário/i)).toHaveValue("");
    expect(screen.getByLabelText(/engenheiro \/ arquiteto/i)).toHaveValue("");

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
    for (const select of screen.getAllByRole("combobox")) expect(select).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Estado (UF)"), { target: { value: "SP" } });
    fireEvent.change(screen.getByLabelText("Município / Cidade"), {
      target: { value: "Campinas" },
    });
    fireEvent.click(screen.getByRole("button", { name: /5\. etapas construtivas/i }));
    expect(screen.queryByDisplayValue(/canteiro|fundações/i)).not.toBeInTheDocument();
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
      milestones: [],
      crewTeam: [],
      otherParticipants: [{ name: "Beatriz", role: "Arquiteta", contact: "contato real" }],
    });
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

  it("exibe precificação no corpo da página", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /precificação & pagamento/i }));
    expect(
      within(screen.getByRole("main")).getByText("Precificação & Fluxo de Pagamento Global"),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
