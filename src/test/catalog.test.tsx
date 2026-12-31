import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogView } from "../app/components/CatalogView";
import * as apiClient from "../app/services/apiClient";

const page = (number: number) =>
  new Response(
    JSON.stringify({
      items: [
        {
          id: `${number}`,
          description: `Produto da página ${number}`,
          unit: "UN",
          sinapiCode: "123",
          price: null,
        },
      ],
      total: 30,
      page: number,
      pageSize: 25,
      referenceMonth: "2026-11",
    }),
  );

describe("Catálogo de produtos", () => {
  afterEach(() => vi.restoreAllMocks());

  it("pagina e volta à primeira página ao buscar", async () => {
    const fetch = vi
      .spyOn(apiClient, "apiFetch")
      .mockImplementation(async (path) =>
        page(Number(new URL(path, "http://localhost").searchParams.get("page"))),
      );
    render(<CatalogView />);
    expect(await screen.findByText("Produto da página 1")).toBeVisible();
    expect(screen.getByText("Sem preço")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Produto da página 2")).toBeVisible();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "cimento" } });
    expect(await screen.findByText("Produto da página 1", {}, { timeout: 2000 })).toBeVisible();
    expect(fetch.mock.calls.at(-1)?.[0]).toContain("query=cimento&uf=SP&page=1&sort=relevancia");

    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Produto da página 2")).toBeVisible();
    fireEvent.change(screen.getByRole("combobox", { name: "Ordenar por" }), {
      target: { value: "preco" },
    });
    expect(await screen.findByText("Produto da página 1")).toBeVisible();
    expect(fetch.mock.calls.at(-1)?.[0]).toContain("page=1&sort=preco");
  });

  it("mostra o erro e permite tentar novamente", async () => {
    vi.spyOn(apiClient, "apiFetch")
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(page(1));
    render(<CatalogView />);
    fireEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Produto da página 1")).toBeVisible();
  });
});
