import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { getUserStorage, setStorageUser, hydrateUserStorage, hydrateInitialProjects, flushUserStorage, getStorageSyncStatus, retryUserStorage, persistSourceFiles } from "../app/services/userStorage";
import { installRemoteDataFixture } from "./remote-data-fixture";

describe("Persistência Supabase por usuário", () => {
  let api: ReturnType<typeof installRemoteDataFixture>;
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    setStorageUser(null);
    vi.stubGlobal("crypto", webcrypto);
    api = installRemoteDataFixture();
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); setStorageUser(null); });

  it("anexa arquivo e salva a obra em uma nova sessão, preservando os anexos anteriores", async () => {
    await hydrateInitialProjects("a", "a");
    await persistSourceFiles([new File(["1"], "antigo.pdf")], { projectName: "Obra" });
    setStorageUser(null);
    await hydrateInitialProjects("a", "a");

    await persistSourceFiles([new File(["2"], "novo.pdf")], { projectName: "Obra" });
    getUserStorage().setItem("buildtrack_projects", '[{"id":"obra"}]');
    await flushUserStorage();

    const stored = JSON.parse(api.users.get("a")!.get("buildtrack_source_files")!.value);
    expect(stored.map((file: { name: string }) => file.name)).toEqual(["antigo.pdf", "novo.pdf"]);
    expect(api.users.get("a")?.get("buildtrack_projects")?.value).toBe('[{"id":"obra"}]');
  });
  it("não sobrescreve dado não carregado e o conflito não trava as outras gravações", async () => {
    await hydrateUserStorage("conflito", "conflito");
    getUserStorage().setItem("buildtrack_crew_1", "servidor");
    await flushUserStorage();
    setStorageUser(null);
    await hydrateInitialProjects("conflito", "conflito");

    getUserStorage().setItem("buildtrack_crew_1", "local");
    getUserStorage().setItem("buildtrack_projects", "[]");

    await expect(flushUserStorage(["buildtrack_projects"])).resolves.toBeUndefined();
    await expect(flushUserStorage()).rejects.toThrow("outra aba");
    expect(getStorageSyncStatus()).toMatchObject({ conflict: true, pending: 1 });
    expect(api.users.get("conflito")?.get("buildtrack_crew_1")?.value).toBe("servidor");
  });
  it("persiste remotamente e não grava dados de negócio no navegador", async () => {
    await hydrateUserStorage("a", "a");
    getUserStorage().setItem("buildtrack_projects", '[{"id":"real"}]');
    await flushUserStorage();
    expect(localStorage.length).toBe(0);
    expect(api.users.get("a")?.get("buildtrack_projects")?.value).toBe('[{"id":"real"}]');
    setStorageUser(null);
    await hydrateUserStorage("a", "a");
    expect(getUserStorage().getItem("buildtrack_projects")).toBe('[{"id":"real"}]');
  });
  it("troca de conta sem reaproveitar dados e bloqueia callback da identidade anterior", async () => {
    await hydrateUserStorage("a", "a");
    const old = getUserStorage();
    old.setItem("photos", "A");
    await flushUserStorage();
    await hydrateUserStorage("b", "b");
    expect(getUserStorage().getItem("photos")).toBeNull();
    expect(() => old.setItem("photos", "old")).toThrow("Sessão validada");
    getUserStorage().setItem("photos", "B");
    await flushUserStorage();
    expect(api.users.get("a")?.get("photos")?.value).toBe("A");
    expect(api.users.get("b")?.get("photos")?.value).toBe("B");
  });
  it("importa somente chaves próprias e apaga somente após confirmação", async () => {
    localStorage.setItem("buildtrack_user:a:projects", "own");
    localStorage.setItem("buildtrack_user:b:projects", "other");
    localStorage.setItem("buildtrack_projects", "unowned");
    await hydrateUserStorage("a", "a");
    expect(api.users.get("a")?.get("projects")?.value).toBe("own");
    expect(localStorage.getItem("buildtrack_user:a:projects")).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(api.calls.filter((call) => call.path === "/api/legacy-data/quarantine")).toHaveLength(2);
    expect([...api.users.get("a")!.values()].some((doc) => doc.value === "other" || doc.value === "unowned")).toBe(false);
  });
  it("preserva divergência em documento remoto sem sobrescrever valores atuais", async () => {
    await hydrateUserStorage("a", "a");
    getUserStorage().setItem("projects", "remote");
    await flushUserStorage();
    localStorage.setItem("buildtrack_user:a:projects", "legacy");
    await hydrateUserStorage("a", "a");
    expect(api.users.get("a")?.get("projects")?.value).toBe("remote");
    expect([...api.users.get("a")!.values()].some((doc) => doc.key.includes(":legacy-import:") && doc.value === "legacy")).toBe(true);
    expect(localStorage.length).toBe(0);
  });
  it("falha de migração não apaga origem e não libera armazenamento vazio", async () => {
    localStorage.setItem("buildtrack_user:a:projects", "own");
    const normal = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (path, init) => init?.method === "PUT" ? new Response(null, { status: 503 }) : normal(path, init));
    await expect(hydrateUserStorage("a", "a")).rejects.toThrow("temporariamente indisponível");
    expect(localStorage.getItem("buildtrack_user:a:projects")).toBe("own");
    expect(getStorageSyncStatus().ready).toBe(false);
  });
  it("erro de gravação permanece explícito e a tentativa seguinte confirma a fila", async () => {
    await hydrateUserStorage("a", "a");
    const normal = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (path, init) => init?.method === "PUT" ? new Response(null, { status: 503 }) : normal(path, init));
    getUserStorage().setItem("projects", "pending");
    await expect(flushUserStorage()).rejects.toThrow("temporariamente indisponível");
    expect(getStorageSyncStatus().pending).toBe(1);
    expect(localStorage.length).toBe(0);
    api.spy.mockImplementation(normal);
    await retryUserStorage();
    expect(getStorageSyncStatus().pending).toBe(0);
    expect(api.users.get("a")?.get("projects")?.value).toBe("pending");
  });
  it("fotos persistem como referência privada, nunca base64 ou URL temporária", async () => {
    await hydrateUserStorage("a", "a");
    getUserStorage().setItem("photos", JSON.stringify([{ photoUrl: "data:image/png;base64,YQ==" }]));
    await flushUserStorage();
    const saved = api.users.get("a")!.get("photos")!.value;
    expect(saved).toContain("supabase-file:a/");
    expect(saved).not.toContain("data:image");
    expect(saved).not.toContain("https://");
    expect(getUserStorage().getItem("photos")).toContain("https://storage.example.test/");
  });
  it("distingue gravação confirmada de falha no link privado e não repete o upload", async () => {
    await hydrateUserStorage("a", "a");
    const normal = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (path, init) => path === "/api/user-files/resolve"
      ? new Response(null, { status: 503 }) : normal(path, init));
    getUserStorage().setItem("photos", JSON.stringify([{ image: "data:image/png;base64,YQ==" }]));
    await expect(flushUserStorage()).rejects.toThrow("dados foram confirmados");
    expect(api.users.get("a")!.get("photos")!.value).toContain("supabase-file:");
    api.spy.mockImplementation(normal);
    await retryUserStorage();
    expect(api.calls.filter((call) => call.path === "/api/user-files")).toHaveLength(1);
    expect(getStorageSyncStatus().pending).toBe(0);
  });
  it("preserva arquivos fonte no inventário remoto antes da extração", async () => {
    await hydrateUserStorage("a", "a");
    await persistSourceFiles([new File(["pdf"], "project.pdf", { type: "application/pdf" })], { projectName: "Obra" });
    const saved = api.users.get("a")!.get("buildtrack_source_files")!.value;
    expect(saved).toContain("project.pdf");
    expect(saved).toContain("supabase-file:a/");
    expect(saved).not.toContain("data:");
    expect(localStorage.length).toBe(0);
  });
  it("anexo recusado não impede salvar a obra e o motivo é informado", async () => {
    await hydrateUserStorage("anexo", "anexo");
    const normal = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (path, init) => path === "/api/user-files"
      ? Response.json({ detail: "bucket recusou" }, { status: 502 }) : normal(path, init));

    await expect(persistSourceFiles([new File(["x"], "a.pdf")], { projectName: "Obra" })).rejects.toThrow("erro 502 em /api/user-files: bucket recusou");
    getUserStorage().setItem("buildtrack_projects", "[]");

    await expect(flushUserStorage(["buildtrack_projects"])).resolves.toBeUndefined();
    expect(getStorageSyncStatus()).toMatchObject({ pending: 1, conflict: false });
    expect(getStorageSyncStatus().error).toContain("bucket recusou");
  });
  it("sem sessão não lê nem escreve dados internos", () => {
    expect(getUserStorage().getItem("projects")).toBeNull();
    expect(() => getUserStorage().setItem("projects", "x")).toThrow("Sessão validada");
  });
  it("somente a sessão Auth continua no navegador após importação completa", async () => {
    localStorage.setItem("sb-fixture-auth-token", "auth-session");
    localStorage.setItem("buildtrack_user:a:projects", "own");
    localStorage.setItem("buildtrack_old", "unowned");
    await hydrateUserStorage("a", "a");
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("sb-fixture-auth-token")).toBe("auth-session");
  });
  it("sem confirmação do arquivo administrativo não apaga dados sem dono", async () => {
    localStorage.setItem("buildtrack_old", "unowned");
    const normal = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (path, init) => path === "/api/legacy-data/quarantine"
      ? new Response(null, { status: 503 }) : normal(path, init));
    await expect(hydrateUserStorage("a", "a")).rejects.toThrow("temporariamente indisponível");
    expect(localStorage.getItem("buildtrack_old")).toBe("unowned");
    expect(api.users.get("a")?.has("buildtrack_old")).toBe(false);
  });
  it("schema ausente é acionável e não remove registros locais", async () => {
    localStorage.setItem("buildtrack_user:a:projects", "preserve");
    api.spy.mockResolvedValue(Response.json({ code: "SUPABASE_SCHEMA_REQUIRED" }, { status: 503 }));
    await expect(hydrateUserStorage("a", "a")).rejects.toThrow("todos os recursos da conta");
    expect(localStorage.getItem("buildtrack_user:a:projects")).toBe("preserve");
    expect(getStorageSyncStatus().ready).toBe(false);
  });
});
