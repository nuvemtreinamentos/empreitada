import React, { useEffect, useRef, useState } from "react";
import { CloudSun, CloudRain, Wind, Thermometer } from "lucide-react";
import {
  forecastNeedsRefresh,
  loadWeatherForecast,
  searchWeatherLocations,
  type WeatherForecast,
  type WeatherLocation,
} from "../services/weatherService";

export interface WeatherProject {
  id: string;
  name: string;
  location: string;
  city?: string;
  state?: string;
}

const states: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};
const buttonStyle =
  "rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-black hover:border-slate-900 disabled:opacity-50";

export function projectWeatherCity(project: WeatherProject): string {
  const parts =
    project.location
      ?.split(",")
      .map((value) => value.trim())
      .filter(Boolean) ?? [];
  const state = project.state?.trim().toUpperCase() || parts.at(-1)?.toUpperCase() || "";
  const city = project.city?.trim() || (states[state] ? parts.at(-2) : "");
  return city ? [city, states[state]].filter(Boolean).join(", ") : "";
}

function ForecastCard({
  id,
  title,
  initialCity,
}: {
  id: string;
  title: string;
  initialCity: string;
}) {
  const [city, setCity] = useState(initialCity);
  const [query, setQuery] = useState(initialCity);
  const [choices, setChoices] = useState<WeatherLocation[]>([]);
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [revision, setRevision] = useState(0);
  const [editingCity, setEditingCity] = useState(false);
  const latestForecast = useRef<WeatherForecast | null>(null);
  const latestAttempt = useRef(0);
  const storageKey = `buildtrack_weather_city_${id}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setCity(saved);
        setQuery(saved);
      }
    } catch (cause) {
      console.error("Falha ao ler cidade da previsão:", cause);
      setStorageError("Não foi possível recuperar a cidade salva neste navegador.");
    }
  }, [storageKey]);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setChoices([]);
    setLocation(null);
    setForecast(null);
    searchWeatherLocations(query, controller.signal)
      .then((results) => {
        if (controller.signal.aborted) return;
        if (results.length === 1) setLocation(results[0] ?? null);
        else if (results.length > 1) setChoices(results);
        else setError("Cidade não encontrada. Informe o nome e o estado.");
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          console.error("Falha ao localizar cidade:", cause);
          setError("Não foi possível localizar a cidade. Verifique o backend e tente novamente.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, revision]);

  useEffect(() => {
    if (!location) return;
    const controller = new AbortController();
    let inFlight = false;
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      latestAttempt.current = Date.now();
      setLoading(true);
      setError("");
      setForecast(null);
      latestForecast.current = null;
      try {
        const result = await loadWeatherForecast(location, controller.signal);
        if (forecastNeedsRefresh(result)) throw new Error("Previsão desatualizada no provedor.");
        if (!controller.signal.aborted) {
          setForecast(result);
          latestForecast.current = result;
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          console.error("Falha ao consultar previsão:", cause);
          setError("Previsão indisponível. Verifique o backend e tente novamente.");
        }
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    const check = () => {
      if (
        document.visibilityState === "visible" &&
        (latestForecast.current
          ? forecastNeedsRefresh(latestForecast.current)
          : Date.now() - latestAttempt.current >= 60 * 60 * 1000)
      )
        void refresh();
    };
    void refresh();
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [location]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = city.trim();
    if (value.length < 2) {
      setError("Informe uma cidade com pelo menos 2 caracteres.");
      return;
    }
    try {
      localStorage.setItem(storageKey, value);
      setStorageError("");
    } catch (cause) {
      console.error("Falha ao salvar cidade da previsão:", cause);
      setStorageError(
        "A cidade não pôde ser salva; será necessário informá-la novamente ao abrir a página.",
      );
    }
    setQuery(value);
    setRevision((value) => value + 1);
  };

  return (
    <article
      className="border-t border-slate-200 bg-slate-50/50 px-4 py-3 sm:px-5 space-y-3"
      aria-label={`Clima — ${title}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <CloudSun aria-hidden="true" className="h-5 w-5" />
          Clima — hoje e amanhã
        </h3>
        {location && (
          <p className="text-xs text-slate-600">
            {location.name} · {location.region}, {location.country}
          </p>
        )}
        {forecast && (
          <button
            type="button"
            className={buttonStyle}
            onClick={() => setEditingCity((value) => !value)}
          >
            Alterar cidade
          </button>
        )}
      </div>
      {(!forecast || editingCity) && (
        <form onSubmit={submit} className="flex flex-wrap items-end justify-end gap-3">
          <label className="flex-1 min-w-0 text-sm font-medium text-slate-900">
            Cidade da obra (Brasil)
            <input
              value={city}
              onChange={(event) => setCity(event.target.value)}
              maxLength={100}
              placeholder="Ex.: Campinas, São Paulo"
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-black"
            />
          </label>
          <button type="submit" disabled={loading} className={buttonStyle}>
            Consultar previsão
          </button>
        </form>
      )}
      {!query && (
        <p className="text-slate-700">
          Informe a cidade para ver a previsão real de hoje e amanhã.
        </p>
      )}
      {storageError && (
        <p role="alert" className="text-amber-900">
          {storageError}
        </p>
      )}
      {loading && (
        <p role="status" className="font-medium text-slate-700">
          Consultando previsão climática…
        </p>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-red-900">
          <p>{error}</p>
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              className={buttonStyle}
              onClick={() => setRevision((value) => value + 1)}
            >
              Tentar novamente
            </button>
          </div>
        </div>
      )}
      {choices.length > 0 && (
        <div className="space-y-2">
          <p className="font-medium">
            Selecione a cidade correta para não usar uma localização ambígua:
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className={buttonStyle}
                onClick={() => {
                  setChoices([]);
                  setLocation(choice);
                }}
              >
                {choice.name} · {choice.region}, {choice.country}
              </button>
            ))}
          </div>
        </div>
      )}
      {forecast && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {forecast.days.map((day, index) => (
              <section
                key={day.date}
                className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
              >
                <h4 className="text-sm font-bold text-slate-900">
                  {index === 0 ? "Hoje" : "Amanhã"}{" "}
                  <span className="text-sm font-medium">
                    {day.date.split("-").reverse().join("/")}
                  </span>
                </h4>
                <p className="font-medium text-sm">{day.description}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <p className="flex items-center gap-1">
                    <Thermometer aria-hidden="true" className="h-5 w-5 shrink-0" />
                    {day.minimumTemperature} a {day.maximumTemperature} °C
                  </p>
                  <p className="flex items-center gap-1">
                    <CloudRain aria-hidden="true" className="h-5 w-5 shrink-0" />
                    Chuva: {day.rainProbability}% · {day.rainMillimeters} mm
                  </p>
                  <p className="flex items-center gap-1">
                    <Wind aria-hidden="true" className="h-5 w-5 shrink-0" />
                    Vento: {day.windSpeed} km/h · rajadas: {day.windGusts} km/h
                  </p>
                </div>
                <details className="text-xs">
                  <summary className="font-semibold cursor-pointer">Impacto na obra</summary>
                  <ul className="mt-1 list-disc pl-5 space-y-2 text-sm">
                    {day.impacts.map((impact) => (
                      <li key={impact}>{impact}</li>
                    ))}
                  </ul>
                </details>
              </section>
            ))}
          </div>
          <p className="text-xs text-slate-600">
            Atualizada em{" "}
            {new Date(forecast.updatedAt).toLocaleString("pt-BR", { timeZone: forecast.timezone })}{" "}
            · fuso {forecast.timezone}. Atualização automática diária e a cada hora.
          </p>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Fonte:{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">
          Open-Meteo
        </a>{" "}
        (CC BY 4.0). Previsão orientativa; confirme condições locais com o responsável técnico.
      </p>
    </article>
  );
}

export function ProjectWeatherRow({ project }: { project: WeatherProject }) {
  return (
    <ForecastCard id={project.id} title={project.name} initialCity={projectWeatherCity(project)} />
  );
}
