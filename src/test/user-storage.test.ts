import { beforeEach, describe, expect, it } from "vitest";
import { getUserStorage, setStorageUser } from "../app/services/userStorage";
import {
  getStoredContractorPricingSettings,
  saveContractorPricingSettings,
  DEFAULT_CONTRACTOR_PRICING_SETTINGS,
} from "../app/types/contractorPricing";

describe("Isolamento do cache por usuário validado", () => {
  beforeEach(() => {
    localStorage.clear();
    setStorageUser(null);
  });
  it("separa obras, fotos, preços e fornecedores entre dois usuários", () => {
    const a = getUserStorage(localStorage, "user-a"),
      b = getUserStorage(localStorage, "user-b");
    for (const key of [
      "buildtrack_projects",
      "buildtrack_snapshots_obra",
      "buildtrack_suppliers",
      "buildtrack_crew_obra",
      "buildtrack_contract_obra",
    ]) {
      a.setItem(key, "dados A");
      expect(b.getItem(key)).toBeNull();
      b.setItem(key, "dados B");
      expect(a.getItem(key)).toBe("dados A");
    }
    setStorageUser("user-a");
    saveContractorPricingSettings({ ...DEFAULT_CONTRACTOR_PRICING_SETTINGS, laborRatePerM2: 100 });
    setStorageUser("user-b");
    expect(getStoredContractorPricingSettings().isConfigured).toBe(false);
    setStorageUser("user-a");
    expect(getStoredContractorPricingSettings().laborRatePerM2).toBe(100);
  });
  it("preserva dados legados sem dono sem atribuir a nenhum usuário", () => {
    localStorage.setItem("buildtrack_projects", "legado sem dono");
    expect(getUserStorage(localStorage, "user-a").getItem("buildtrack_projects")).toBeNull();
    expect(getUserStorage(localStorage, "user-b").getItem("buildtrack_projects")).toBeNull();
    expect(localStorage.getItem("buildtrack_projects")).toBe("legado sem dono");
  });
  it("callback antigo conserva o proprietário original após trocar de conta", () => {
    setStorageUser("user-a");
    const old = getUserStorage();
    setStorageUser("user-b");
    old.setItem("photo", "resultado A");
    expect(getUserStorage().getItem("photo")).toBeNull();
    expect(getUserStorage(localStorage, "user-a").getItem("photo")).toBe("resultado A");
  });
  it("sem sessão não lê nem escreve dados internos", () => {
    expect(getUserStorage().getItem("buildtrack_projects")).toBeNull();
    expect(() => getUserStorage().setItem("buildtrack_projects", "x")).toThrow("Sessão validada");
  });
});
