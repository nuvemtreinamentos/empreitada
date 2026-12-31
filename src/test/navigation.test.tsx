import React from "react";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../app/BuildTrackApp";
import { setStorageUser, hydrateUserStorage, getUserStorage, flushUserStorage, retryUserStorage } from "../app/services/userStorage";
import { UserDataSyncStatus } from "../app/components/UserDataSyncStatus";
import * as apiClient from "../app/services/apiClient";
import { installRemoteDataFixture } from "./remote-data-fixture";

const authState = vi.hoisted(() => ({ authenticated: true, loading: false, authError: null as string | null, signIn: vi.fn() }));
vi.mock("../app/context/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    user: authState.authenticated ? { id: "test-user", email: "test@example.test" } : null,
    session: authState.authenticated ? { access_token: "simulated-session" } : null,
    loading: authState.loading,
    authError: authState.authError,
    signOut: vi.fn(),
    signIn: authState.signIn,
    signUp: vi.fn(),
  }),
  getSessionAccessToken: () => null,
}));

vi.mock("../app/components/OnboardingWizard", () => ({
  OnboardingWizard: () => <div>Assistente de cadastro</div>,
}));
vi.mock("../app/components/SuppliersManagementView", () => ({
  SuppliersManagementView: () => <div>Catálogo de fornecedores</div>,
}));
vi.mock("../app/components/ContractorPricingSettingsModal", () => ({
  ContractorPricingSettingsModal: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div>Configuração de preços</div> : null,
}));

describe("Navegação principal", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    installRemoteDataFixture();
    localStorage.clear();
    setStorageUser(null);
    await hydrateUserStorage("test-user", "test-user");
    authState.authenticated = true;
    authState.loading = false;
    authState.authError = null;
    authState.signIn.mockResolvedValue({ error: null });
  });

  it("exibe o botão Entrar no cabeçalho, as 4 opções na barra de navegação e a explicação na página inicial com botão Começar", () => {
    authState.authenticated = false;
    render(<App />);
    const header = screen.getByRole("banner");
    const nav = screen.getByRole("navigation", { name: /navegação principal/i });
    const main = screen.getByRole("main");

    // Botão de login no cabeçalho
    expect(within(header).getByRole("button", { name: /entrar/i })).toBeVisible();

    // Barra de navegação principal tem 4 botões (Início é acionado pelo logo)
    const navButtons = within(nav).getAllByRole("button");
    expect(navButtons).toHaveLength(4);
    expect(within(nav).getByRole("button", { name: /catálogo de produtos/i })).toBeVisible();
    expect(within(nav).queryByRole("button", { name: /^início$/i })).not.toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: /obras & projetos/i })).toBeVisible();
    expect(within(nav).getByRole("button", { name: /fornecedores/i })).toBeVisible();
    expect(within(nav).getByRole("button", { name: /precificação & pagamento/i })).toBeVisible();

    // Na página inicial (Início), exibe a utilidade do sistema e o botão Começar, sem listagem de obras e sem botão novo projeto
    expect(within(main).queryByText(/empreitada — plataforma de gestão de obras/i)).not.toBeInTheDocument();
    expect(within(main).queryByText(/entenda o funcionamento completo da plataforma/i)).not.toBeInTheDocument();
    expect(within(main).queryByText(/obras monitoradas.*empreitada multi-site/i)).not.toBeInTheDocument();
    expect(within(main).getByRole("button", { name: /começar/i })).toBeVisible();
    expect(within(main).queryByRole("button", { name: /novo projeto/i })).not.toBeInTheDocument();
    expect(within(main).queryByText(/nenhuma obra cadastrada/i)).not.toBeInTheDocument();
  });

  it("home pública não mostra falha de dados; acesso interno mostra diagnóstico no login", () => {
    authState.authenticated = false;
    authState.authError = "Execute supabase/bootstrap_api.sql no SQL Editor.";
    render(<App />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /começar/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^entrar$/i }));
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent("supabase/bootstrap_api.sql");
  });
  it("omite mensagens técnicas de sucesso e quarentena sem excluir o registro preservado", async () => {
    getUserStorage().setItem("buildtrack_legacy_quarantine_notice", "2");
    await flushUserStorage();
    const { container } = render(<UserDataSyncStatus />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/Dados confirmados no Supabase/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Legados sem proprietário/)).not.toBeInTheDocument();
    expect(getUserStorage().getItem("buildtrack_legacy_quarantine_notice")).toBe("2");
  });
  it("continua exibindo erro real de sincronização e ação para tentar novamente", async () => {
    vi.spyOn(apiClient, "apiFetch").mockResolvedValue(new Response(null, { status: 503 }));
    getUserStorage().setItem("buildtrack_projects", "[]");
    await expect(flushUserStorage()).rejects.toThrow("temporariamente indisponível");
    const { unmount } = render(<UserDataSyncStatus />);
    expect(screen.getByRole("alert")).toHaveTextContent("temporariamente indisponível");
    expect(screen.getByRole("button", { name: /tentar sincronizar/i })).toBeVisible();
    unmount();
    vi.restoreAllMocks();
    installRemoteDataFixture();
    await retryUserStorage();
  });
  it("botão Começar exige autenticação mesmo com precificação persistida", () => {
    authState.authenticated = false;
    const { unmount } = render(<App />);
    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /começar/i }));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(
      within(screen.getByRole("main")).queryByText("Configuração de preços"),
    ).not.toBeInTheDocument();
    unmount();

    // Caso 2: Configurado -> vai para Obras
    localStorage.setItem(
      "buildtrack_contractor_pricing_settings",
      JSON.stringify({ isConfigured: true }),
    );
    render(<App />);
    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /começar/i }));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.queryByRole("button", { name: /novo projeto/i })).not.toBeInTheDocument();
  });
  it("login não anuncia sucesso nem fecha antes de carregar os dados", async () => {
    authState.authenticated = false;
    const { rerender } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /^entrar$/i }));
    fireEvent.change(screen.getByLabelText("E-mail *"), { target: { value: "fixture@example.test" } });
    fireEvent.change(screen.getByLabelText("Senha *"), { target: { value: "test-only-password" } });
    fireEvent.click(screen.getByRole("button", { name: /entrar no sistema/i }));
    await waitFor(() => expect(screen.getByText(/validando sessão e carregando dados/i)).toBeVisible());
    expect(screen.queryByText("Autenticado com sucesso!")).not.toBeInTheDocument();
    authState.authError = "Execute supabase/bootstrap_api.sql no SQL Editor.";
    rerender(<App />);
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent("SQL Editor");
    expect(screen.queryByText(/validando sessão e carregando dados/i)).not.toBeInTheDocument();
  });

  it("navega para a listagem de Obras pela barra superior e exibe o botão Novo Projeto", () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: /navegação principal/i });
    fireEvent.click(within(nav).getByRole("button", { name: /obras & projetos/i }));
    expect(within(nav).getByRole("button", { name: /obras & projetos/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByText("Nenhuma obra cadastrada")).toBeVisible();
    expect(
      within(screen.getByRole("main")).getByRole("button", { name: /novo projeto/i }),
    ).toBeVisible();
  });

  it("abre o assistente de novo projeto imediatamente sem consultar dados remotos", () => {
    const apiFetchSpy = vi.spyOn(apiClient, "apiFetch");
    render(<App />);
    const callsBeforeClick = apiFetchSpy.mock.calls.filter(
      ([input]) => String(input).includes("/api/user-data"),
    ).length;

    fireEvent.click(
      within(screen.getByRole("main")).getByRole("button", { name: /novo projeto/i }),
    );

    expect(screen.getByText("Assistente de cadastro")).toBeVisible();
    expect(
      apiFetchSpy.mock.calls.filter(
        ([input]) => String(input).includes("/api/user-data"),
      ).length,
    ).toBe(callsBeforeClick);
  });

  it("usuário autenticado volta às obras pelo logo, nunca à home pública", async () => {
    render(<App />);
    // Vai para fornecedores
    fireEvent.click(screen.getByRole("button", { name: /fornecedores/i }));
    expect(await screen.findByText("Catálogo de fornecedores")).toBeVisible();

    // Clica no logo -> volta para Início
    fireEvent.click(
      screen.getByRole("button", { name: /(empreitada|buildtrack) — página inicial/i }),
    );
    expect(screen.getByRole("button", { name: /novo projeto/i })).toBeVisible();
    expect(screen.queryByRole("button", { name: /começar/i })).not.toBeInTheDocument();

    // Vai para Obras e abre o assistente
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    expect(await screen.findByText("Assistente de cadastro")).toBeVisible();

    // Clica no logo -> volta para Início
    fireEvent.click(
      screen.getByRole("button", { name: /(empreitada|buildtrack) — página inicial/i }),
    );
    expect(screen.getByRole("button", { name: /novo projeto/i })).toBeVisible();
  });

  it("abre a configuração de preços pela barra superior", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: /navegação principal/i });
    fireEvent.click(within(nav).getByRole("button", { name: /precificação & pagamento/i }));
    await waitFor(() =>
      expect(within(nav).getByRole("button", { name: /precificação & pagamento/i })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
    expect(await within(screen.getByRole("main")).findByText("Configuração de preços")).toBeVisible();
    fireEvent.click(within(nav).getByRole("button", { name: /fornecedores/i }));
    await waitFor(() =>
      expect(within(nav).getByRole("button", { name: /fornecedores/i })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
  });

  it.each(["obras & projetos", "fornecedores", "precificação & pagamento", "catálogo de produtos"])(
    "bloqueia a navegação deslogada para %s",
    (name) => {
      authState.authenticated = false;
      render(<App />);
      fireEvent.click(screen.getByRole("button", { name: new RegExp(name, "i") }));
      expect(screen.getByRole("dialog")).toBeVisible();
      expect(screen.getByRole("button", { name: /começar/i })).toBeVisible();
      expect(screen.queryByText("Catálogo de fornecedores")).not.toBeInTheDocument();
      expect(screen.queryByText("Configuração de preços")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /novo projeto/i })).not.toBeInTheDocument();
    },
  );

  it("oculta imediatamente estado interno após perder a sessão", async () => {
    const { rerender } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    expect(await screen.findByText("Assistente de cadastro")).toBeVisible();
    authState.authenticated = false;
    rerender(<App />);
    expect(screen.queryByText("Assistente de cadastro")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /começar/i })).toBeVisible();
  });

  it("não mostra páginas nem dados internos enquanto valida a sessão", () => {
    authState.loading = true;
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Verificando sessão");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("dados persistidos e tentativa de acesso direto não liberam páginas internas", () => {
    authState.authenticated = false;
    localStorage.setItem(
      "buildtrack_projects",
      JSON.stringify([{ id: "private", name: "Obra privada" }]),
    );
    const originalUrl = window.location.href;
    window.history.replaceState({}, "", "/?view=projects&project=private");
    try {
      render(<App />);
      expect(screen.queryByText("Obra privada")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /novo projeto/i })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Começar" })).toBeVisible();
    } finally {
      window.history.replaceState({}, "", originalUrl);
    }
  });
});
