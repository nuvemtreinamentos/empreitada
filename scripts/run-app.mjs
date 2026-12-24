import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envFiles = [resolve(root, ".env"), resolve(root, ".env.local")];
const inheritedEnvKeys = new Set(Object.keys(process.env));

function parseEnvFile(file) {
  if (!existsSync(file)) return;

  const contents = readFileSync(file, "utf8");

  for (const rawLine of contents.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u);
    if (!match) continue;

    let value = match[2].trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/u, "").trim();
    }

    if (!inheritedEnvKeys.has(match[1])) {
      process.env[match[1]] = value;
    }
  }
}

for (const envFile of envFiles) {
  parseEnvFile(envFile);
}

if (!process.env.VITE_SUPABASE_URL?.trim() && process.env.SUPABASE_URL?.trim()) {
  process.env.VITE_SUPABASE_URL = process.env.SUPABASE_URL.trim();
}

if (
  !process.env.VITE_SUPABASE_ANON_KEY?.trim() &&
  process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
) {
  process.env.VITE_SUPABASE_ANON_KEY = process.env.SUPABASE_PUBLISHABLE_KEY.trim();
}

function invalidPlaceholder(value) {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized === "your-supabase-anon-key" ||
    normalized.includes("placeholder") ||
    normalized.includes("your-supabase") ||
    normalized.includes("change-me")
  );
}

const supabaseUrl = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim();

if (!supabaseUrl || !/^https?:\/\//iu.test(supabaseUrl)) {
  console.error("Não foi possível iniciar: a URL do Supabase não está configurada corretamente.");
  process.exit(1);
}

if (invalidPlaceholder(supabaseAnonKey)) {
  console.error("Não foi possível iniciar: a chave pública do Supabase não está configurada corretamente.");
  process.exit(1);
}

const databaseConfigured =
  Boolean(process.env.ConnectionStrings__DefaultConnection?.trim()) ||
  Boolean(process.env.DB_PASSWORD?.trim() && supabaseUrl);

if (!databaseConfigured) {
  console.error("Não foi possível iniciar: a conexão com o banco do Supabase não está configurada.");
  process.exit(1);
}

const viteCommand = resolve(root, "node_modules", "vite", "bin", "vite.js");
const dotnetCommand = process.platform === "win32" ? "dotnet.exe" : "dotnet";

async function apiIsAlreadyRunning() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1000);
    const response = await fetch("http://127.0.0.1:5000/swagger/v1/swagger.json", {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
}

const reuseApi = await apiIsAlreadyRunning();
const processes = [
  spawn(process.execPath, [viteCommand, "dev"], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  }),
];

let apiProcess = null;
if (!reuseApi) {
  apiProcess = spawn(
    dotnetCommand,
    [
      "run",
      "--project",
      "apps/api/src/BuildTrack.Api/BuildTrack.Api.csproj",
      "--urls",
      "http://127.0.0.1:5000",
    ],
    { cwd: root, env: process.env, stdio: "inherit" },
  );
  processes.push(apiProcess);
} else {
  console.log("API já está em execução na porta 5000; reutilizando o processo existente.");
}

let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;

  for (const child of processes) {
    if (!child.killed) child.kill("SIGTERM");
  }

  process.exitCode = code;
}

for (const child of processes) {
  child.once("error", (error) => {
    console.error(error.message);
    stop(1);
  });

  child.once("exit", async (code, signal) => {
    if (child === apiProcess) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (await apiIsAlreadyRunning()) {
        console.log("A API já está disponível na porta 5000.");
        return;
      }
    }
    if (!stopping) {
      stop(signal ? 1 : (code ?? 1));
    }
  });
}

process.once("SIGINT", () => stop(130));
process.once("SIGTERM", () => stop(143));
