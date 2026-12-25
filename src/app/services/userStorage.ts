import { apiFetch } from "./apiClient";

interface Document {
  key: string;
  value: string;
  revision: string;
}
interface Change {
  key: string;
  value: string | null;
}
interface UserStore {
  token: string;
  ready: boolean;
  values: Map<string, string>;
  confirmed: Map<string, Document>;
  references: Map<string, string>;
  changes: Change[];
  flight: Promise<void> | null;
  error: string | null;
  archives: number;
}
export interface SyncStatus {
  ready: boolean;
  pending: number;
  error: string | null;
  archives: number;
}
export class SyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SyncError";
  }
}
const httpCauses: Record<number, string> = {
  401: "Sua sessão expirou. Saia e entre novamente.",
  403: "Você não tem acesso a estes dados. Entre novamente com sua conta.",
  409: "Os dados foram alterados em outra aba ou aparelho. Recarregue a página antes de editar.",
  503: "O serviço está temporariamente indisponível. Tente novamente em alguns instantes.",
};
export class SupabaseSchemaRequiredError extends SyncError {
  constructor() {
    super("Não foi possível carregar todos os recursos da conta. Atualize o sistema e tente novamente. Seus dados não confirmados foram preservados.");
    this.name = "SupabaseSchemaRequiredError";
  }
}

let currentUserId: string | null = null;
const stores = new Map<string, UserStore>();
const listeners = new Set<() => void>();
let status: SyncStatus = { ready: false, pending: 0, error: null, archives: 0 };
let initialProjectsHydration: Promise<void> | null = null;

function notify() {
  const store = currentUserId ? stores.get(currentUserId) : undefined;
  status = {
    ready: store?.ready ?? false,
    pending: store?.changes.length ?? 0,
    error: store?.error ?? null,
    archives: store?.archives ?? 0,
  };
  listeners.forEach((listener) => listener());
}
export const getStorageSyncStatus = () => status;
export function subscribeStorageSync(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setStorageUser(userId: string | null): void {
  if (currentUserId !== userId && currentUserId) {
    const old = stores.get(currentUserId);
    if (old && !old.changes.length && !old.flight) stores.delete(currentUserId);
  }
  currentUserId = userId;
  notify();
}

export function refreshStorageToken(userId: string, token: string): void {
  const store = stores.get(userId);
  if (store) store.token = token;
}

async function request(store: UserStore, path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  headers.set("Authorization", `Bearer ${store.token}`);
  let response: Response;
  try {
    response = await apiFetch(path, { ...init, headers });
  } catch {
    throw new SyncError("A API do Empreitada não está respondendo. Verifique se ela está em execução (porta 5000) e tente novamente. Nada foi apagado.");
  }
  if (!response.ok) {
    if (response.status === 503) {
      const body: unknown = await response.json().catch(() => null);
      if (body && typeof body === "object" && "code" in body && body.code === "SUPABASE_SCHEMA_REQUIRED")
        throw new SupabaseSchemaRequiredError();
    }
    throw new SyncError(httpCauses[response.status] ?? "Não foi possível confirmar os dados no momento. Tente novamente.");
  }
  return response;
}
function document(value: unknown): Document {
  if (!value || typeof value !== "object" || !("key" in value) || !("value" in value) ||
      !("revision" in value) || typeof value.key !== "string" || typeof value.value !== "string" ||
      typeof value.revision !== "string") throw new Error("Resposta inválida da persistência Supabase.");
  return { key: value.key, value: value.value, revision: value.revision };
}
async function transform(value: string, convert: (text: string) => Promise<string>): Promise<string> {
  async function visit(input: unknown): Promise<unknown> {
    if (typeof input === "string") return convert(input);
    if (Array.isArray(input)) return Promise.all(input.map(visit));
    if (input && typeof input === "object") {
      return Object.fromEntries(await Promise.all(Object.entries(input).map(async ([key, item]) => [key, await visit(item)])));
    }
    return input;
  }
  let parsed: unknown;
  try { parsed = JSON.parse(value); } catch { return convert(value); }
  return JSON.stringify(await visit(parsed));
}
async function canonical(store: UserStore, value: string): Promise<string> {
  return transform(value, async (text) => {
    const known = store.references.get(text);
    if (known) return known;
    if (!/^data:[^;,]+;base64,/.test(text)) return text;
    const response = await request(store, "/api/user-files", { method: "POST", body: JSON.stringify({ dataUrl: text }) });
    const file: unknown = await response.json();
    if (!file || typeof file !== "object" || !("reference" in file) || !("url" in file) ||
        typeof file.reference !== "string" || typeof file.url !== "string")
      throw new Error("Upload não confirmado pelo Supabase Storage.");
    store.references.set(text, file.reference);
    store.references.set(file.url, file.reference);
    return file.reference;
  });
}
async function visible(store: UserStore, value: string): Promise<string> {
  const references = new Set<string>();
  await transform(value, async (text) => {
    if (text.startsWith("supabase-file:")) references.add(text);
    return text;
  });
  if (!references.size) return value;
  const response = await request(store, "/api/user-files/resolve", {
    method: "POST", body: JSON.stringify({ references: [...references] }),
  });
  const files: unknown = await response.json();
  if (!Array.isArray(files)) throw new Error("Resposta inválida do Supabase Storage.");
  const urls = new Map<string, string>();
  for (const file of files) {
    if (!file || typeof file.reference !== "string" || typeof file.url !== "string")
      throw new Error("Link privado não confirmado pelo Supabase Storage.");
    urls.set(file.reference, file.url);
    store.references.set(file.url, file.reference);
  }
  return transform(value, async (text) => {
    if (!text.startsWith("supabase-file:")) return text;
    const url = urls.get(text);
    if (!url) throw new Error("Arquivo privado não disponível no Supabase Storage.");
    return url;
  });
}
async function write(store: UserStore, key: string, value: string): Promise<Document> {
  const response = await request(store, "/api/user-data", {
    method: "PUT",
    body: JSON.stringify({ key, value, expectedRevision: store.confirmed.get(key)?.revision ?? null }),
  });
  const saved = document(await response.json());
  if (saved.key !== key || saved.value !== value) throw new Error("Gravação divergente: dados não confirmados.");
  store.confirmed.set(key, saved);
  return saved;
}
async function run(userId: string, store: UserStore): Promise<void> {
  if (store.flight || store.error || userId !== currentUserId) return store.flight ?? Promise.resolve();
  store.flight = Promise.resolve().then(async () => {
    try {
      while (store.changes.length && currentUserId === userId) {
        const change = store.changes[0];
        if (!change) break;
        if (change.value === null) {
          const existing = store.confirmed.get(change.key);
          if (existing) {
            await request(store, `/api/user-data?key=${encodeURIComponent(change.key)}&expectedRevision=${encodeURIComponent(existing.revision)}`, { method: "DELETE" });
            store.confirmed.delete(change.key);
          }
        } else {
          const value = await canonical(store, change.value);
          if (store.confirmed.get(change.key)?.value !== value) await write(store, change.key, value);
          if (store.values.get(change.key) === change.value) {
            try {
              store.values.set(change.key, await visible(store, value));
            } catch {
              throw new SyncError("Os dados foram confirmados, mas não foi possível preparar os arquivos anexados. Tente sincronizar novamente.");
            }
          }
        }
        store.changes.shift();
        notify();
      }
    } catch (error) {
      store.error =
        error instanceof SyncError
          ? error.message
          : "Não foi possível confirmar os dados no momento. Tente novamente.";
      notify();
    } finally {
      store.flight = null;
      if (!store.changes.length && !store.error && currentUserId === userId)
        window.dispatchEvent(new Event("buildtrack-storage-synced"));
    }
  });
  await store.flight;
}

export async function hydrateInitialProjects(userId: string, token: string): Promise<void> {
  if (initialProjectsHydration) return initialProjectsHydration;

  initialProjectsHydration = (async () => {
    setStorageUser(userId);
    let store = stores.get(userId);
    if (!store) {
      store = {
        token,
        ready: false,
        values: new Map(),
        confirmed: new Map(),
        references: new Map(),
        changes: [],
        flight: null,
        error: null,
        archives: 0,
      };
      stores.set(userId, store);
    }
    store.token = token;
    const active = store;

    try {
      const response = await request(active, "/api/user-data?keys=buildtrack_projects");
      const records: unknown = await response.json();
      if (!Array.isArray(records)) throw new Error("Resposta inválida da persistência Supabase.");

      const projectRecord = records.find((record) => (
        record &&
        typeof record === "object" &&
        "key" in record &&
        record.key === "buildtrack_projects"
      ));
      if (projectRecord) {
        const saved = document(projectRecord);
        active.confirmed.set(saved.key, saved);
        active.values.set(saved.key, await visible(active, saved.value));
      } else {
        active.confirmed.delete("buildtrack_projects");
        active.values.delete("buildtrack_projects");
      }

      active.ready = true;
      active.error = null;
      notify();
    } catch (error) {
      active.error =
        error instanceof SyncError
          ? error.message
          : "Não foi possível carregar as obras. Tente novamente.";
      active.ready = false;
      notify();
      throw error;
    }
  })().finally(() => {
    initialProjectsHydration = null;
  });

  return initialProjectsHydration;
}

export async function loadUserStorageKeys(keys: readonly string[]): Promise<void> {
  const userId = currentUserId;
  if (!userId) return;
  const store = stores.get(userId);
  if (!store?.ready) return;

  const uniqueKeys = [...new Set(keys)].filter((key) => key.length > 0);
  if (uniqueKeys.length === 0) return;

  try {
    const response = await request(store, `/api/user-data?keys=${encodeURIComponent(uniqueKeys.join(","))}`);
    const records: unknown = await response.json();
    if (!Array.isArray(records)) throw new Error("Resposta inválida da persistência Supabase.");

    for (const record of records) {
      const saved = document(record);
      if (!uniqueKeys.includes(saved.key)) continue;
      store.confirmed.set(saved.key, saved);
      store.values.set(saved.key, await visible(store, saved.value));
    }

    for (const key of uniqueKeys) {
      if (!records.some((record) => record && typeof record === "object" && "key" in record && record.key === key)) {
        store.confirmed.delete(key);
        store.values.delete(key);
      }
    }
    notify();
  } catch (error) {
    throw error instanceof SyncError
      ? error
      : new SyncError("Não foi possível carregar estes dados. Tente novamente.");
  }
}

export async function hydrateUserStorage(userId: string, token: string, legacy: Storage = localStorage): Promise<void> {
  setStorageUser(userId);
  let store = stores.get(userId);
  if (!store) {
    store = { token, ready: false, values: new Map(), confirmed: new Map(), references: new Map(), changes: [], flight: null, error: null, archives: 0 };
    stores.set(userId, store);
  }
  store.token = token;
  const active = store;
  try {
    const response = await request(active, "/api/user-data");
    const records: unknown = await response.json();
    if (!Array.isArray(records)) throw new Error("Resposta inválida da persistência Supabase.");
    const dirty = new Set(active.changes.map((change) => change.key));
    const savedRecords = records.map(document);
    const remoteKeys = new Set(savedRecords.map((saved) => saved.key));
    for (const key of active.confirmed.keys()) {
      if (!dirty.has(key) && !remoteKeys.has(key)) {
        active.confirmed.delete(key);
        active.values.delete(key);
      }
    }
    for (const saved of savedRecords) {
      if (!dirty.has(saved.key)) {
        active.confirmed.set(saved.key, saved);
        active.values.set(saved.key, await visible(active, saved.value));
      }
    }
    const prefix = `buildtrack_user:${userId}:`;
    const keys = Array.from({ length: legacy.length }, (_, index) => legacy.key(index))
      .filter((key): key is string => Boolean(key?.startsWith(prefix)));
    for (const fullKey of keys) {
      if (currentUserId !== userId) throw new Error("Sessão alterada durante a importação.");
      const original = legacy.getItem(fullKey);
      if (original === null) continue;
      const key = fullKey.slice(prefix.length);
      const value = await canonical(active, original);
      const existing = active.confirmed.get(key);
      let importedKey = key;
      if (existing && existing.value !== value) {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
        const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
        importedKey = `${key.slice(0, 150)}:legacy-import:${hash}`;
      }
      const imported = active.confirmed.get(importedKey);
      if (!imported) await write(active, importedKey, value);
      else if (imported.value !== value) throw new Error("Conflito de importação: dados locais foram preservados.");
      active.values.set(importedKey, await visible(active, value));
      if (legacy.getItem(fullKey) === original) legacy.removeItem(fullKey);
    }
    const unassigned = Array.from({ length: legacy.length }, (_, index) => legacy.key(index))
      .filter((key): key is string => Boolean(key?.startsWith("buildtrack_")));
    let quarantined = 0;
    for (const sourceKey of unassigned) {
      if (currentUserId !== userId) throw new Error("Sessão alterada durante o arquivamento.");
      const value = legacy.getItem(sourceKey);
      if (value === null) continue;
      const archive = await request(active, "/api/legacy-data/quarantine", {
        method: "POST", body: JSON.stringify({ sourceKey, value }),
      });
      const confirmation: unknown = await archive.json();
      if (!confirmation || typeof confirmation !== "object" || !("confirmed" in confirmation) ||
          confirmation.confirmed !== true || !("sourceKey" in confirmation) || confirmation.sourceKey !== sourceKey)
        throw new Error("Arquivamento administrativo não confirmado; dados locais preservados.");
      if (legacy.getItem(sourceKey) === value) legacy.removeItem(sourceKey);
      quarantined++;
    }
    if (quarantined) {
      const key = "buildtrack_legacy_quarantine_notice";
      const value = String(quarantined + Number(active.confirmed.get(key)?.value || "0"));
      await write(active, key, value);
      active.values.set(key, value);
    }
    active.archives = [...active.confirmed.keys()].filter((key) => key.includes(":legacy-import:")).length;
    active.ready = true;
    active.error = null;
    if (currentUserId === userId) await run(userId, active);
  } catch (error) {
    active.error = error instanceof Error ? error.message : "Importação não confirmada; dados locais preservados.";
    throw error;
  } finally { notify(); }
}

export function getUserStorage(_legacy?: Storage, userId: string | null = currentUserId) {
  function writable() {
    const store = userId ? stores.get(userId) : undefined;
    if (!userId || currentUserId !== userId) throw new Error("Sessão validada necessária para salvar dados.");
    if (!store?.ready) throw new Error("Os dados do Supabase ainda não foram carregados.");
    return store;
  }
  return {
    getItem(name: string): string | null {
      return userId && userId === currentUserId ? stores.get(userId)?.values.get(name) ?? null : null;
    },
    setItem(name: string, value: string): void {
      const store = writable();
      if (store.values.get(name) === value) return;
      store.values.set(name, value);
      store.changes.push({ key: name, value });
      notify();
      void run(userId!, store);
    },
    removeItem(name: string): void {
      const store = writable();
      if (!store.values.has(name)) return;
      store.values.delete(name);
      store.changes.push({ key: name, value: null });
      notify();
      void run(userId!, store);
    },
  };
}
export async function flushUserStorage(): Promise<void> {
  const store = currentUserId ? stores.get(currentUserId) : undefined;
  // With nothing pending, a failed load must not block sign-out or account switching.
  if (!store || (!store.changes.length && !store.flight)) return;
  await run(currentUserId!, store);
  if (store.error || store.changes.length) throw new Error(store.error ?? "Alterações ainda não confirmadas no Supabase.");
}
export async function retryUserStorage(): Promise<void> {
  const store = currentUserId ? stores.get(currentUserId) : undefined;
  if (!store) return;
  store.error = null;
  notify();
  await flushUserStorage();
}
export function getImportedArchives() {
  const store = currentUserId ? stores.get(currentUserId) : undefined;
  return [...(store?.confirmed.values() ?? [])].filter((item) => item.key.includes(":legacy-import:"));
}
export async function resolveStoredFile(source: string): Promise<string> {
  const store = currentUserId ? stores.get(currentUserId) : undefined;
  if (!store?.ready) throw new Error("Sessão necessária para abrir arquivo privado.");
  const reference = source.startsWith("supabase-file:") ? source : store.references.get(source);
  if (!reference) throw new Error("Referência de arquivo privado indisponível.");
  return visible(store, reference);
}
export async function persistSourceFiles(files: File[], context: { projectName: string; documentType?: string; projectId?: string }): Promise<void> {
  const storage = getUserStorage();
  const existing: unknown = JSON.parse(storage.getItem("buildtrack_source_files") || "[]");
  if (!Array.isArray(existing)) throw new Error("Inventário de arquivos inválido.");
  const added = await Promise.all(files.map(async (file) => ({
    name: file.name,
    ...context,
    url: await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Arquivo sem conteúdo."));
      reader.onerror = () => reject(new Error("Não foi possível ler o arquivo selecionado."));
      reader.readAsDataURL(file);
    }),
  })));
  storage.setItem("buildtrack_source_files", JSON.stringify([...existing, ...added]));
  await flushUserStorage();
}
