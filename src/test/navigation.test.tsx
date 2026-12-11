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

  it("mantém os acessos na barra superior sem banner ou troca de idioma", () => {
    render(<App />);
    const header = screen.getByRole("banner");
    const main = screen.getByRole("main");
    expect(within(header).getByRole("button", { name: /fornecedores/i })).toBeVisible();
    expect(within(header).getByRole("button", { name: /precificação & pagamento/i })).toBeVisible();
    expect(within(header).getByRole("button", { name: /novo projeto/i })).toBeVisible();
    expect(within(main).queryByRole("button", { name: /fornecedores|precificação|nova obra|primeira obra/i })).not.toBeInTheDocument();
    expect(within(main).queryByRole("img", { name: /blueprint/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(PT|EN)$/ })).not.toBeInTheDocument();
  });

  it("volta à página inicial pelo logo a partir do catálogo e do assistente", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /fornecedores/i }));
    expect(screen.getByText("Catálogo de fornecedores")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /buildtrack — página inicial/i }));
    expect(screen.getByText("Nenhuma obra cadastrada")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /novo projeto/i }));
    expect(screen.getByText("Assistente de cadastro")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /buildtrack — página inicial/i }));
    expect(screen.getByText("Nenhuma obra cadastrada")).toBeVisible();
  });

  it("abre a configuração de preços pela barra superior", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /precificação & pagamento/i }));
    expect(screen.getByText("Configuração de preços")).toBeVisible();
  });
});
