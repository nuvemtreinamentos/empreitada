import { vi } from "vitest";
import * as api from "../app/services/apiClient";

export function installRemoteDataFixture() {
  const users = new Map<string, Map<string, { key: string; value: string; revision: string }>>();
  const original = api.apiFetch;
  let revision = 0;
  const calls: { token: string; path: string; method: string; body: unknown }[] = [];
  const spy = vi.spyOn(api, "apiFetch").mockImplementation(async (path, init) => {
    if (!path.startsWith("/api/user-") && path !== "/api/legacy-data/quarantine") return original(path, init);
    const token = new Headers(init?.headers).get("Authorization")?.replace("Bearer ", "") ?? "";
    let data = users.get(token);
    if (!data) { data = new Map(); users.set(token, data); }
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    calls.push({ token, path, method, body });
    if (path === "/api/legacy-data/quarantine") return Response.json({ sourceKey: body.sourceKey, confirmed: true });
    if (path === "/api/user-files") {
      const reference = `supabase-file:${token}/file-${++revision}.png`;
      return Response.json({ reference, url: `https://storage.example.test/${encodeURIComponent(reference)}` });
    }
    if (path === "/api/user-files/resolve")
      return Response.json(body.references.map((reference: string) => ({ reference, url: `https://storage.example.test/${encodeURIComponent(reference)}` })));
    if (method === "GET") {
      const url = new URL(path, "http://fixture.test");
      const keys = url.searchParams.get("keys")?.split(",").filter(Boolean);
      const values = keys
        ? [...data.values()].filter((record) => keys.includes(record.key))
        : [...data.values()];
      return Response.json(values);
    }
    if (method === "DELETE") {
      const url = new URL(path, "http://fixture.test");
      data.delete(url.searchParams.get("key")!);
      return new Response(null, { status: 204 });
    }
    const existing = data.get(body.key);
    if (existing && existing.revision !== body.expectedRevision && existing.value !== body.value)
      return new Response(null, { status: 409 });
    const saved = { key: body.key, value: body.value, revision: `00000000-0000-0000-0000-${String(++revision).padStart(12, "0")}` };
    data.set(body.key, saved);
    return Response.json(saved);
  });
  return { users, calls, spy };
}
