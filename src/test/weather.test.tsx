import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectWeatherRow, projectWeatherCity } from "../app/components/ProjectWeatherRow";
import { HomeExplanationView } from "../app/components/HomeExplanationView";
import { ProjectListView, type ProjectSummary } from "../app/components/ProjectListView";
import { LanguageProvider } from "../app/i18n/LanguageContext";
import {
  forecastNeedsRefresh,
  loadWeatherForecast,
  searchWeatherLocations,
  type WeatherForecast,
} from "../app/services/weatherService";

vi.mock("../app/services/weatherService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../app/services/weatherService")>()),
  loadWeatherForecast: vi.fn(),
  searchWeatherLocations: vi.fn(),
}));

const location = {
  id: 1,
  name: "Campinas",
  region: "São Paulo",
  country: "Brasil",
  latitude: -22.9,
  longitude: -47.1,
};
const makeForecast = (): WeatherForecast => ({
  timezone: "UTC",
  updatedAt: new Date().toISOString(),
  days: [0, 1].map((offset) => ({
    date: new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10),
    description: "Chuva",
    minimumTemperature: 20,
    maximumTemperature: 30,
    rainProbability: 70,
    rainMillimeters: 8,
    windSpeed: 15,
    windGusts: 30,
    impacts: ["Chuva: reavalie concretagem e pintura externa."],
  })),
});

describe("Clima na linha de cada obra", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(searchWeatherLocations).mockResolvedValue([location]);
    vi.mocked(loadWeatherForecast).mockResolvedValue(makeForecast());
  });

  it("solicita cidade sem inventar previsão para obra sem localização", () => {
    render(<ProjectWeatherRow project={{ id: "home", name: "Obra", location: "" }} />);
    expect(screen.getByText(/informe a cidade para ver a previsão real/i)).toBeVisible();
    expect(searchWeatherLocations).not.toHaveBeenCalled();
    expect(screen.queryByText(/^Hoje/)).not.toBeInTheDocument();
  });

  it("consulta cidade informada e exibe hoje, amanhã e impacto real", async () => {
    render(<ProjectWeatherRow project={{ id: "home", name: "Obra", location: "" }} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Campinas, São Paulo" } });
    fireEvent.click(screen.getByRole("button", { name: "Consultar previsão" }));
    expect(await screen.findByText(/^Hoje/)).toBeVisible();
    expect(screen.getByText(/^Amanhã/)).toBeVisible();
    expect(screen.getAllByText(/reavalie concretagem/)).toHaveLength(2);
    expect(loadWeatherForecast).toHaveBeenCalledWith(location, expect.any(AbortSignal));
    expect(localStorage.getItem("buildtrack_weather_city_home")).toBe("Campinas, São Paulo");
  });

  it("exige escolha da cidade quando o provedor retorna nomes ambíguos", async () => {
    vi.mocked(searchWeatherLocations).mockResolvedValue([
      location,
      { ...location, id: 2, region: "Outro estado" },
    ]);
    render(
      <ProjectWeatherRow
        project={{ id: "obra", name: "Obra A", location: "Centro, Campinas, SP" }}
      />,
    );
    expect(await screen.findByText(/selecione a cidade correta/i)).toBeVisible();
    expect(loadWeatherForecast).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Campinas · São Paulo, Brasil" }));
    expect(await screen.findByText(/^Hoje/)).toBeVisible();
  });

  it("mostra erro explícito do provedor e permite nova tentativa", async () => {
    vi.mocked(loadWeatherForecast).mockRejectedValueOnce(new Error("Provider offline"));
    render(
      <ProjectWeatherRow
        project={{ id: "obra", name: "Obra A", city: "Campinas", state: "SP", location: "" }}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Previsão indisponível");
    expect(screen.queryByText(/^Hoje/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText(/^Hoje/)).toBeVisible();
  });

  it("identifica cada obra e pede localização para a obra sem cidade", async () => {
    render(
      <>
        <ProjectWeatherRow
          project={{ id: "a", name: "Obra A", location: "Centro, Campinas, SP" }}
        />
        <ProjectWeatherRow project={{ id: "b", name: "Obra B", location: "" }} />
      </>,
    );
    const second = screen.getByRole("article", { name: "Clima — Obra B" });
    expect(within(second).getByText(/informe a cidade/i)).toBeVisible();
    await waitFor(() => expect(searchWeatherLocations).toHaveBeenCalledTimes(1));
    expect(projectWeatherCity({ id: "a", name: "A", location: "Campinas, SP" })).toBe(
      "Campinas, São Paulo",
    );
    expect(projectWeatherCity({ id: "b", name: "B", location: "Endereço desconhecido" })).toBe("");
  });

  it("não exibe clima na home pública", () => {
    render(<HomeExplanationView />);
    expect(screen.queryByText(/clima — hoje e amanhã/i)).not.toBeInTheDocument();
    expect(searchWeatherLocations).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Começar" })).toBeVisible();
  });

  it("exibe hoje e amanhã em cada linha sem expandir detalhes da obra", async () => {
    const project: ProjectSummary = {
      id: "row",
      name: "Obra na lista",
      code: "OBR-1",
      typology: "",
      location: "Campinas, SP",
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
    };
    render(
      <LanguageProvider>
        <ProjectListView projects={[project]} onSelectProject={vi.fn()} onNewProject={vi.fn()} />
      </LanguageProvider>,
    );
    const row = screen.getByRole("article", { name: "Obra — Obra na lista" });
    expect(await within(row).findByText(/^Hoje/)).toBeVisible();
    expect(within(row).getByText(/^Amanhã/)).toBeVisible();
    expect(within(row).getByRole("button", { name: "Expandir detalhes da obra" })).toBeVisible();
  });
});

describe("Atualização diária no fuso da obra", () => {
  it("atualiza o destaque automaticamente na virada do dia com a página aberta", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T23:59:00Z"));
    vi.mocked(searchWeatherLocations).mockResolvedValue([location]);
    vi.mocked(loadWeatherForecast).mockImplementation(async () => makeForecast());
    const { unmount } = render(
      <ProjectWeatherRow
        project={{ id: "daily", name: "Obra diária", location: "Campinas, SP" }}
      />,
    );
    try {
      await act(async () => {});
      expect(screen.getByText(/Hoje/)).toHaveTextContent("23/12/2026");
      const calls = vi.mocked(loadWeatherForecast).mock.calls.length;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(loadWeatherForecast).toHaveBeenCalledTimes(calls + 1);
      expect(screen.getByText(/Hoje/)).toHaveTextContent("24/12/2026");
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });

  it("renova ao virar o dia local mesmo com previsão consultada há poucos minutos", () => {
    const forecast = makeForecast();
    forecast.timezone = "America/Sao_Paulo";
    forecast.updatedAt = "2026-12-23T02:55:00Z";
    forecast.days[0]!.date = "2026-12-22";
    expect(forecastNeedsRefresh(forecast, new Date("2026-12-23T02:59:00Z"))).toBe(false);
    expect(forecastNeedsRefresh(forecast, new Date("2026-12-23T03:00:00Z"))).toBe(true);
  });

  it("renova previsões com uma hora de idade", () => {
    const forecast = makeForecast();
    forecast.updatedAt = "2026-12-23T10:00:00Z";
    forecast.days[0]!.date = "2026-12-23";
    expect(forecastNeedsRefresh(forecast, new Date("2026-12-23T10:59:00Z"))).toBe(false);
    expect(forecastNeedsRefresh(forecast, new Date("2026-12-23T11:00:00Z"))).toBe(true);
  });
});
