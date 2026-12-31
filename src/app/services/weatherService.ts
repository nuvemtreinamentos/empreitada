import { getApiUrl } from "./apiClient";
import { getSessionAccessToken } from "../context/AuthContext";

export interface WeatherLocation {
  id: number;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface WeatherDay {
  date: string;
  description: string;
  minimumTemperature: number;
  maximumTemperature: number;
  rainProbability: number;
  rainMillimeters: number;
  windSpeed: number;
  windGusts: number;
  impacts: string[];
}

export interface WeatherForecast {
  timezone: string;
  updatedAt: string;
  days: WeatherDay[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLocation(value: unknown): value is WeatherLocation {
  return (
    isRecord(value) &&
    typeof value["id"] === "number" &&
    typeof value["name"] === "string" &&
    typeof value["region"] === "string" &&
    typeof value["country"] === "string" &&
    Number.isFinite(value["latitude"]) &&
    Number.isFinite(value["longitude"])
  );
}

function isDay(value: unknown): value is WeatherDay {
  return (
    isRecord(value) &&
    typeof value["date"] === "string" &&
    typeof value["description"] === "string" &&
    [
      "minimumTemperature",
      "maximumTemperature",
      "rainProbability",
      "rainMillimeters",
      "windSpeed",
      "windGusts",
    ].every((key) => typeof value[key] === "number" && Number.isFinite(value[key])) &&
    Array.isArray(value["impacts"]) &&
    value["impacts"].every((impact) => typeof impact === "string")
  );
}

async function request(path: string, signal: AbortSignal): Promise<unknown> {
  const token = getSessionAccessToken();
  const response = await fetch(getApiUrl(path), {
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error("Serviço climático indisponível. Tente novamente.");
  return response.json();
}

export async function searchWeatherLocations(
  city: string,
  signal: AbortSignal,
): Promise<WeatherLocation[]> {
  const result = await request(`/api/weather/locations?city=${encodeURIComponent(city)}`, signal);
  if (!Array.isArray(result) || !result.every(isLocation))
    throw new Error("Resposta de localização inválida.");
  return result;
}

export async function loadWeatherForecast(
  location: WeatherLocation,
  signal: AbortSignal,
): Promise<WeatherForecast> {
  const result = await request(
    `/api/weather/forecast?latitude=${location.latitude}&longitude=${location.longitude}`,
    signal,
  );
  if (
    !isRecord(result) ||
    typeof result["timezone"] !== "string" ||
    typeof result["updatedAt"] !== "string" ||
    !Array.isArray(result["days"]) ||
    result["days"].length !== 2 ||
    !result["days"].every(isDay)
  )
    throw new Error("Previsão de hoje e amanhã incompleta.");
  return { timezone: result["timezone"], updatedAt: result["updatedAt"], days: result["days"] };
}

export const WEATHER_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_PREFIX = "empreitada_weather:";

export function readCachedWeather(
  city: string,
): { location: WeatherLocation; forecast: WeatherForecast } | null {
  try {
    const cached: unknown = JSON.parse(localStorage.getItem(CACHE_PREFIX + city) ?? "null");
    if (!isRecord(cached) || !isLocation(cached["location"])) return null;
    const forecast = cached["forecast"] as WeatherForecast;
    if (!forecast.days.every(isDay) || forecastNeedsRefresh(forecast)) return null;
    return { location: cached["location"], forecast };
  } catch {
    return null;
  }
}

export function cacheWeather(city: string, location: WeatherLocation, forecast: WeatherForecast) {
  try {
    localStorage.setItem(CACHE_PREFIX + city, JSON.stringify({ location, forecast }));
  } catch {
    // Without storage space the forecast is simply fetched again.
  }
}

export function forecastNeedsRefresh(forecast: WeatherForecast, now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: forecast.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  return (
    forecast.days[0]?.date !== today ||
    now.getTime() - Date.parse(forecast.updatedAt) >= WEATHER_TTL_MS
  );
}
