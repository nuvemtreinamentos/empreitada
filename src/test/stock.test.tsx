import React, { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StockView } from "../app/components/StockView";
import type { MaterialItem } from "../app/components/OnboardingWizard";
import { availableQuantity, keepStock, setPurchaseStatus } from "../app/services/stock";

const item = (id: string, extra: Partial<MaterialItem> = {}): MaterialItem => ({
  id,
  name: id,
  quantity: 10,
  unit: "un",
  estimatedUnitCost: 1,
  wasteFactorPercent: 0,
  ...extra,
});

afterEach(cleanup);

function Stock({ initial }: { initial: MaterialItem[] }) {
  const [materials, setMaterials] = useState(initial);
  return <StockView materials={materials} onUpdateMaterials={setMaterials} />;
}

const type = (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

describe("Estoque da obra", () => {
  it("lista apenas os itens que saíram de pendente de compra e controla as quantidades", () => {
    render(
      <Stock initial={[item("Cimento", { purchaseStatus: "received" }), item("Areia")]} />,
    );
    expect(screen.queryByText("Areia")).toBeNull();
    const used = "Quantidade utilizada de Cimento";
    const available = "Quantidade disponível de Cimento";
    expect(screen.getByLabelText(available)).toHaveValue(10);

    type(used, "4");
    expect(screen.getByLabelText(available)).toHaveValue(6);
    type(available, "5");
    type(used, "6");
    expect(screen.getByLabelText(available)).toHaveValue(3);

    fireEvent.change(screen.getByLabelText("Situação de Cimento"), {
      target: { value: "pending_purchase" },
    });
    expect(screen.getByText("Nenhum material no estoque")).toBeVisible();
  });

  it("ao marcar como utilizado, consome tudo o que estava disponível", () => {
    render(<Stock initial={[item("Cimento", { purchaseStatus: "received", usedQuantity: 4 })]} />);
    fireEvent.change(screen.getByLabelText("Situação de Cimento"), { target: { value: "used" } });

    expect(screen.getByLabelText("Quantidade utilizada de Cimento")).toHaveValue(10);
    expect(screen.getByLabelText("Quantidade disponível de Cimento")).toHaveValue(0);
    expect(setPurchaseStatus(item("Aço"), "used").usedQuantity).toBe(10);
  });

  it("só considera disponível o material recebido", () => {
    const waiting = setPurchaseStatus(item("Aço"), "awaiting_delivery");
    expect(availableQuantity(waiting)).toBe(0);
    expect(availableQuantity(setPurchaseStatus(waiting, "received"))).toBe(10);
  });

  it("mantém o estoque quando a lista de materiais é limpa ou recriada", () => {
    const current = [item("comprado", { purchaseStatus: "returned" }), item("pendente")];
    expect(keepStock(current, []).map((m) => m.id)).toEqual(["comprado"]);
    expect(keepStock(current, [item("novo")]).map((m) => m.id)).toEqual(["comprado", "novo"]);
  });
});
