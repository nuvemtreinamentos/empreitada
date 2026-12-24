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

const viteCommand =
  process.platform === "win32"
    ? resolve(root, "node_modules", ".bin", "vite.cmd")
    : resolve(root, "node_modules", ".bin", "vite");

const processes = [
  spawn(
    "dotnet",
    [
      "run",
      "--project",
      "apps/api/src/BuildTrack.Api/BuildTrack.Api.csproj",
      "--urls",
      "http://localhost:5000",
    ],
    { cwd: root, env: process.env, stdio: "inherit", shell: process.platform === "win32" },
  ),
  spawn(viteCommand, ["dev"], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  }),
];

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

  child.once("exit", (code, signal) => {
    if (!stopping) {
      stop(signal ? 1 : (code ?? 1));
    }
  });
}

process.once("SIGINT", () => stop(130));
process.once("SIGTERM", () => stop(143));
