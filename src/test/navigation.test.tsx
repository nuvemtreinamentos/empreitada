import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../app/BuildTrackApp";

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
  beforeEach(() => localStorage.clear());

  it("exibe as 4 opções na barra superior e a explicação do sistema na página inicial com botão Começar", () => {
    render(<App />);
    const header = screen.getByRole("banner");
    const nav = screen.getByRole("navigation", { name: /navegação principal/i });
    const main = screen.getByRole("main");

    // Barra de navegação principal tem 4 botões
    const navButtons = within(nav).getAllByRole("button");
    expect(navButtons).toHaveLength(4);
    expect(within(nav).getByRole("button", { name: /^início$/i })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("button", { name: /obras & projetos/i })).toBeVisible();
    expect(within(nav).getByRole("button", { name: /fornecedores/i })).toBeVisible();
    expect(within(nav).getByRole("button", { name: /precificação & pagamento/i })).toBeVisible();

    // Na página inicial (Início), exibe a utilidade do sistema e o botão Começar, sem listagem de obras
    expect(within(main).getByText(/entenda o funcionamento completo da plataforma/i)).toBeVisible();
    expect(within(main).getByRole("button", { name: /começar/i })).toBeVisible();
    expect(within(main).queryByText(/nenhuma obra cadastrada/i)).not.toBeInTheDocument();
  });

  it("botão Começar direciona para Precificação quando não configurada, ou para Obras quando configurada", () => {
    // Caso 1: Não configurado -> vai para Precificação
    const { unmount } = render(<App />);
    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /começar/i }));
    expect(within(screen.getByRole("main")).getByText("Configuração de preços")).toBeVisible();
    unmount();

    // Caso 2: Configurado -> vai para Obras
    localStorage.setItem(
      "buildtrack_contractor_pricing_settings",
      JSON.stringify({ isConfigured: true })
    );
    render(<App />);
    fireEvent.click(within(screen.getByRole("main")).getByRole("button", { name: /começar/i }));
    expect(screen.getByText("Nenhuma obra cadastrada")).toBeVisible();
    expect(within(screen.getByRole("main")).getByRole("button", { name: /novo projeto/i })).toBeVisible();
  });

  it("navega para a listagem de Obras pela barra superior e exibe o botão Novo Projeto", () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: /navegação principal/i });
    fireEvent.click(within(nav).getByRole("button", { name: /obras & projetos/i }));
    expect(within(nav).getByRole("button", { name: /obras & projetos/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Nenhuma obra cadastrada")).toBeVisible();
    expect(within(screen.getByRole("main")).getByRole("button", { name: /novo projeto/i })).toBeVisible();
  });

  it("volta à página inicial pelo logo a partir de qualquer tela", () => {
    render(<App />);
    // Vai para fornecedores
    fireEvent.click(screen.getByRole("button", { name: /fornecedores/i }));
    expect(screen.getByText("Catálogo de fornecedores")).toBeVisible();

    // Clica no logo -> volta para Início
    fireEvent.click(screen.getByRole("button", { name: /(empreitada|buildtrack) — página inicial/i }));
    expect(screen.getByRole("button", { name: /começar/i })).toBeVisible();

    // Vai para Obras e abre o assistente
    fireEvent.click(screen.getByRole("button", { name: /obras & projetos/i }));
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    expect(screen.getByText("Assistente de cadastro")).toBeVisible();

    // Clica no logo -> volta para Início
    fireEvent.click(screen.getByRole("button", { name: /(empreitada|buildtrack) — página inicial/i }));
    expect(screen.getByRole("button", { name: /começar/i })).toBeVisible();
  });

  it("abre a configuração de preços pela barra superior", () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: /navegação principal/i });
    fireEvent.click(within(nav).getByRole("button", { name: /precificação & pagamento/i }));
    expect(within(nav).getByRole("button", { name: /precificação & pagamento/i })).toHaveAttribute("aria-current", "page");
    expect(within(screen.getByRole("main")).getByText("Configuração de preços")).toBeVisible();
    fireEvent.click(within(nav).getByRole("button", { name: /fornecedores/i }));
    expect(within(nav).getByRole("button", { name: /fornecedores/i })).toHaveAttribute("aria-current", "page");
  });
});
