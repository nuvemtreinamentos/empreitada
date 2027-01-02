import React from "react";
import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProjectWeatherRow,
  projectWeatherCity,
  WeatherIcon,
} from "../app/components/ProjectWeatherRow";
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
const project = { id: "obra", name: "Obra A", location: "Centro, Campinas, SP" };
const makeForecast = (): WeatherForecast => ({
  timezone: "UTC",
  updatedAt: new Date().toISOString(),
  days: [0, 1].map((offset) => ({
    date: new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10),
    description: offset ? "Céu limpo" : "Chuva",
    minimumTemperature: 20,
    maximumTemperature: 30,
    rainProbability: 70,
    rainMillimeters: 8,
    windSpeed: 15,
    windGusts: 30,
    impacts: ["Chuva: reavalie concretagem e pintura externa."],
  })),
});
describe("Clima automático no cadastro da obra", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(searchWeatherLocations).mockResolvedValue([location]);
    vi.mocked(loadWeatherForecast).mockResolvedValue(makeForecast());
  });
  it("consulta cidade cadastrada sem campo nem botão de consulta", async () => {
    render(<ProjectWeatherRow project={project} />);
    expect(await screen.findByText(/^Hoje/)).toBeVisible();
    expect(screen.getByText(/^Amanhã/)).toBeVisible();
    expect(screen.queryByText(/Atualizada em/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Fonte:.*Open-Meteo/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Impacto na obra")).not.toBeInTheDocument();
    expect(searchWeatherLocations).toHaveBeenCalledWith(
      "Campinas, São Paulo",
      expect.any(AbortSignal),
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("ignora cidade antiga do cache e solicita correção do cadastro sem localização", () => {
    localStorage.setItem("buildtrack_weather_city_obra", "Cidade antiga");
    render(<ProjectWeatherRow project={{ ...project, location: "" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Cadastre cidade e estado");
    expect(searchWeatherLocations).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
  it("não escolhe uma cidade arbitrária em localização ambígua", async () => {
    vi.mocked(searchWeatherLocations).mockResolvedValue([location, { ...location, id: 2 }]);
    render(<ProjectWeatherRow project={project} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("ambígua");
    expect(loadWeatherForecast).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("exibe erro explícito sem inventar previsão do provedor", async () => {
    vi.mocked(loadWeatherForecast).mockRejectedValue(new Error("Provider offline"));
    render(<ProjectWeatherRow project={project} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Previsão indisponível");
    expect(screen.queryByText(/^Hoje/)).not.toBeInTheDocument();
  });
  it("mantém clima em cada linha sem expandir a obra e fora da home", async () => {
    const row: ProjectSummary = {
      ...project,
      code: "OBR-1",
      typology: "",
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
    const { unmount } = render(
      <LanguageProvider>
        <ProjectListView projects={[row]} onSelectProject={vi.fn()} onNewProject={vi.fn()} />
      </LanguageProvider>,
    );
    const article = screen.getByRole("article", { name: "Obra — Obra A" });
    expect(await within(article).findByText(/^Hoje/)).toBeVisible();
    expect(
      within(article).queryByRole("button", { name: "Expandir detalhes da obra" }),
    ).not.toBeInTheDocument();
    unmount();
    render(<HomeExplanationView />);
    expect(screen.queryByText("Clima — hoje e amanhã")).not.toBeInTheDocument();
  });
  it("reaproveita a previsão em cache por até um dia", async () => {
    const first = render(<ProjectWeatherRow project={project} />);
    expect(await screen.findByText(/^Hoje/)).toBeVisible();
    first.unmount();
    render(<ProjectWeatherRow project={project} />);
    expect(screen.getByText(/^Hoje/)).toBeVisible();
    expect(searchWeatherLocations).toHaveBeenCalledTimes(1);
    expect(loadWeatherForecast).toHaveBeenCalledTimes(1);
  });
  it("renova automaticamente na virada diária", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T23:59:00Z"));
    vi.mocked(loadWeatherForecast).mockImplementation(async () => makeForecast());
    const { unmount } = render(<ProjectWeatherRow project={project} />);
    try {
      await act(async () => {});
      expect(screen.getByText(/^Hoje/)).toHaveTextContent("23/12/2026");
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(screen.getByText(/^Hoje/)).toHaveTextContent("24/12/2026");
    } finally {
      unmount();
      vi.useRealTimers();
    }
  });
  it("respeita data local do fuso da obra", () => {
    const forecast = makeForecast();
    forecast.timezone = "America/Sao_Paulo";
    forecast.updatedAt = "2026-12-23T02:55:00Z";
    forecast.days[0]!.date = "2026-12-22";
    expect(forecastNeedsRefresh(forecast, new Date("2026-12-23T02:59:00Z"))).toBe(false);
    expect(forecastNeedsRefresh(forecast, new Date("2026-12-23T03:00:00Z"))).toBe(true);
    expect(projectWeatherCity({ ...project, location: "", city: "Campinas", state: "SP" })).toBe(
      "Campinas, São Paulo",
    );
  });
  it.each([
    ["Céu limpo", "lucide-sun", "text-amber-500"],
    ["Chuva", "lucide-cloud-rain", "text-blue-600"],
    ["Nublado", "lucide-cloud", "text-sky-600"],
  ])("destaca ícone de %s", (description, icon, color) => {
    const { container } = render(<WeatherIcon description={description} />);
    expect(container.querySelector("svg")).toHaveClass(icon, color, "h-6", "w-6");
  });
});
