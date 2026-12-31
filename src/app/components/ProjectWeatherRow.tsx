import React, { useEffect, useRef, useState } from "react";
import {
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  CloudLightning,
  Snowflake,
  Wind,
  Thermometer,
} from "lucide-react";
import {
  cacheWeather,
  forecastNeedsRefresh,
  loadWeatherForecast,
  readCachedWeather,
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

export function projectWeatherCity(project: WeatherProject): string {
  const parts =
    project.location
      ?.split(",")
      .map((value) => value.trim())
      .filter(Boolean) ?? [];
  const state = project.state?.trim().toUpperCase() || parts.at(-1)?.toUpperCase() || "";
  const city = project.city?.trim() || (states[state] ? parts.at(-2) : "");
  return city && states[state] ? `${city}, ${states[state]}` : "";
}

export function WeatherIcon({ description }: { description: string }) {
  const props = { "aria-hidden": true as const, className: "h-12 w-12 shrink-0" };
  if (/trovoada/i.test(description))
    return <CloudLightning {...props} className={`${props.className} text-violet-600`} />;
  if (/chuva|garoa/i.test(description))
    return <CloudRain {...props} className={`${props.className} text-blue-600`} />;
  if (/neve/i.test(description))
    return <Snowflake {...props} className={`${props.className} text-cyan-600`} />;
  if (/parcialmente/i.test(description))
    return <CloudSun {...props} className={`${props.className} text-amber-500`} />;
  if (/limpo/i.test(description))
    return <Sun {...props} className={`${props.className} text-amber-500`} />;
  return <Cloud {...props} className={`${props.className} text-sky-600`} />;
}

export function ProjectWeatherRow({ project }: { project: WeatherProject }) {
  const city = projectWeatherCity(project);
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const latestForecast = useRef<WeatherForecast | null>(null);
  const lastAttempt = useRef(0);

  useEffect(() => {
    setForecast(null);
    setLocation(null);
    latestForecast.current = null;
    setError("");
    if (!city) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let inFlight = false;
    let resolvedLocation: WeatherLocation | null = null;
    const cached = readCachedWeather(city);
    if (cached) {
      resolvedLocation = cached.location;
      latestForecast.current = cached.forecast;
      setLocation(cached.location);
      setForecast(cached.forecast);
      setLoading(false);
    }
    const refresh = async () => {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      lastAttempt.current = Date.now();
      setLoading(true);
      setError("");
      setForecast(null);
      latestForecast.current = null;
      try {
        if (!resolvedLocation) {
          const matches = await searchWeatherLocations(city, controller.signal);
          if (matches.length !== 1) {
            throw new Error(
              matches.length === 0
                ? "Cidade do cadastro não encontrada. Corrija a localização da obra."
                : "Localização do cadastro ambígua. Corrija a cidade e o estado da obra.",
            );
          }
          resolvedLocation = matches[0] ?? null;
        }
        if (!resolvedLocation) throw new Error("Localização indisponível.");
        const result = await loadWeatherForecast(resolvedLocation, controller.signal);
        if (forecastNeedsRefresh(result)) throw new Error("Previsão desatualizada no provedor.");
        if (!controller.signal.aborted) {
          cacheWeather(city, resolvedLocation, result);
          setForecast(result);
          setLocation(resolvedLocation);
          latestForecast.current = result;
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          console.error("Falha ao consultar clima da obra:", cause);
          setError(
            cause instanceof Error && cause.message.includes("Localização do cadastro")
              ? "A localização da obra está ambígua. Corrija a cidade e o estado no cadastro."
              : "Previsão indisponível no momento. A consulta será repetida automaticamente.",
          );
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
          : Date.now() - lastAttempt.current >= 60 * 60 * 1000)
      )
        void refresh();
    };
    if (!cached) void refresh();
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [city]);

  return (
    <article
      aria-label={`Clima — ${project.name}`}
      className="border-t border-slate-200 bg-slate-50/50 px-4 py-3 sm:px-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900">Clima — hoje e amanhã</h3>
        {location && (
          <p className="text-xs text-slate-600">
            {location.name} · {location.region}
          </p>
        )}
      </div>
      {!city && (
        <p role="status" className="text-sm text-amber-900">
          Cadastre cidade e estado da obra para consultar o clima automaticamente.
        </p>
      )}
      {loading && (
        <p role="status" className="text-sm text-slate-600">
          Consultando previsão climática…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-900">
          {error}
        </p>
      )}
      {forecast && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {forecast.days.map((day, index) => (
              <section
                key={day.date}
                className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
              >
                <div className="flex items-center gap-3">
                  <WeatherIcon description={day.description} />
                  <div>
                    <h4 className="text-base font-bold">
                      {index === 0 ? "Hoje" : "Amanhã"}{" "}
                      <span className="text-xs font-medium">
                        {day.date.split("-").reverse().join("/")}
                      </span>
                    </h4>
                    <p className="text-sm">{day.description}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <p className="flex items-center gap-1">
                    <Thermometer aria-hidden="true" className="h-4 w-4" />
                    {day.minimumTemperature} a {day.maximumTemperature} °C
                  </p>
                  <p className="flex items-center gap-1">
                    <CloudRain aria-hidden="true" className="h-4 w-4 text-blue-600" />
                    Chuva: {day.rainProbability}% · {day.rainMillimeters} mm
                  </p>
                  <p className="flex items-center gap-1">
                    <Wind aria-hidden="true" className="h-4 w-4" />
                    Vento: {day.windSpeed} km/h · rajadas: {day.windGusts} km/h
                  </p>
                </div>
                <details className="text-xs">
                  <summary className="font-semibold cursor-pointer">Impacto na obra</summary>
                  <ul className="mt-1 list-disc pl-5 space-y-1">
                    {day.impacts.map((impact) => (
                      <li key={impact}>{impact}</li>
                    ))}
                  </ul>
                </details>
              </section>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            Atualizada em{" "}
            {new Date(forecast.updatedAt).toLocaleString("pt-BR", { timeZone: forecast.timezone })}{" "}
            · fuso {forecast.timezone}. Atualização automática diária e horária.
          </p>
        </>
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
