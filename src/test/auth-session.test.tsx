import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError, type Session, type User } from "@supabase/supabase-js";
import { AuthProvider, getSessionAccessToken, useAuth } from "../app/context/AuthContext";
import { installRemoteDataFixture } from "./remote-data-fixture";
import * as apiClient from "../app/services/apiClient";
import { getUserStorage } from "../app/services/userStorage";
import { friendlyAuthError } from "../lib/user-friendly-errors";

const sdk = vi.hoisted(() => ({
  configured: true,
  getSession: vi.fn(),
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  listener: null as ((event: string, session: Session | null) => void) | null,
}));

vi.mock("../app/services/supabaseClient", () => ({
  get supabase() {
    return sdk.configured
      ? {
          auth: {
            getSession: sdk.getSession,
            getUser: sdk.getUser,
            signInWithPassword: sdk.signInWithPassword,
            signUp: sdk.signUp,
            signOut: sdk.signOut,
            onAuthStateChange: (listener: typeof sdk.listener) => {
              sdk.listener = listener;
              return { data: { subscription: { unsubscribe: vi.fn() } } };
            },
          },
        }
      : null;
  },
  get authConfigurationError() {
    return sdk.configured ? null : "O serviço de acesso está indisponível no momento. Tente novamente mais tarde.";
  },
}));

const user: User = {
  id: "verified-user",
  app_metadata: {},
  user_metadata: {},
  aud: "authenticated",
  created_at: "2026-12-23T00:00:00Z",
  email: "fixture@example.test",
};
const session: Session = {
  user,
  access_token: "simulated-token-not-a-real-credential",
  refresh_token: "simulated-refresh",
  expires_in: 3600,
  token_type: "bearer",
};

describe("Mensagens de autenticação", () => {
  it.each([
    ["Invalid login credentials", "E-mail ou senha inválidos"],
    ["Invalid API key", "configuração de acesso"],
    ["Email not confirmed", "Confirme seu e-mail"],
    ["Too many requests", "Aguarde alguns minutos"],
    ["Unexpected backend response", "Não foi possível concluir a operação"],
  ])("traduz %s", (message, expected) => {
    expect(friendlyAuthError(new AuthError(message))).toContain(expected);
  });
});

function Probe() {
  const auth = useAuth();
  return (
    <>
      <p>{auth.loading ? "Validando" : auth.user && auth.session ? "Autenticado" : "Deslogado"}</p>
      {auth.authError && <p role="alert">{auth.authError}</p>}
      {auth.syncError && <p role="alert">{auth.syncError}</p>}
      <button onClick={auth.retrySync}>Tentar novamente</button>
      <button onClick={() => void auth.signOut()}>Sair</button>
    </>
  );
}

describe("Sessão Supabase sem bypass", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    installRemoteDataFixture();
    vi.clearAllMocks();
    sdk.configured = true;
    sdk.listener = null;
    sdk.getSession.mockResolvedValue({ data: { session: null }, error: null });
    sdk.getUser.mockResolvedValue({ data: { user }, error: null });
  });

  it("não confia na sessão do armazenamento sem validação remota do token", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    sdk.getUser.mockResolvedValue({ data: { user: null }, error: new AuthError("Invalid token") });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("Deslogado")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível validar");
    expect(sdk.getUser).toHaveBeenCalledWith(session.access_token);
    expect(getSessionAccessToken()).toBeNull();
  });

  it("libera acesso apenas após o Supabase validar o usuário da sessão", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("Autenticado")).toBeVisible();
    expect(sdk.getUser).toHaveBeenCalledWith(session.access_token);
    expect(getSessionAccessToken()).toBe(session.access_token);
  });

  it("autenticação inicial carrega somente a chave de obras", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText("Autenticado");

    const calls = vi.mocked(apiClient.apiFetch).mock.calls;
    const userDataCalls = calls
      .map(([path]) => path)
      .filter((path) => typeof path === "string" && path.startsWith("/api/user-data"));
    expect(userDataCalls).toEqual(["/api/user-data?keys=buildtrack_projects%2Cbuildtrack_locale"]);
  });

  it("remove acesso imediatamente no evento de saída", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText("Autenticado");
    act(() => {
      sdk.listener?.("SIGNED_OUT", null);
    });
    expect(screen.getByText("Deslogado")).toBeVisible();
    expect(getSessionAccessToken()).toBeNull();
  });

  it("ignora uma validação antiga que conclui depois de sair", async () => {
    let finish: ((result: { data: { user: User }; error: null }) => void) | undefined;
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    sdk.getUser.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(sdk.getUser).toHaveBeenCalled());
    act(() => {
      sdk.listener?.("SIGNED_OUT", null);
    });
    await act(async () => {
      finish?.({ data: { user }, error: null });
    });
    expect(screen.getByText("Deslogado")).toBeVisible();
    expect(getSessionAccessToken()).toBeNull();
  });

  it("sem configuração não libera sessão nem chama provedor placeholder", async () => {
    sdk.configured = false;
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("Deslogado")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("indisponível");
    expect(sdk.getSession).not.toHaveBeenCalled();
    expect(getSessionAccessToken()).toBeNull();
  });
  it.each([
    ["API fora do ar", () => Promise.reject(new TypeError("Failed to fetch")), "não está respondendo"],
    ["banco indisponível", () => Promise.resolve(new Response(null, { status: 503 })), "temporariamente indisponível"],
    ["token recusado pela API", () => Promise.resolve(new Response(null, { status: 401 })), "sessão expirou"],
    ["schema ausente", () => Promise.resolve(Response.json({ code: "SUPABASE_SCHEMA_REQUIRED" }, { status: 503 })), "todos os recursos da conta"],
  ])("mantém o login e explica a causa: %s", async (_name, respond, message) => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    vi.spyOn(apiClient, "apiFetch").mockImplementation(respond);
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("Autenticado")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(() => getUserStorage().setItem("buildtrack_projects", "[]")).toThrow("ainda não foram carregados");
  });
  it("recupera os dados ao tentar novamente", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    const api = vi.spyOn(apiClient, "apiFetch").mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<AuthProvider><Probe /></AuthProvider>);
    await screen.findByRole("alert");
    api.mockImplementation(async () => Response.json([]));
    act(() => screen.getByText("Tentar novamente").click());
    expect(await screen.findByText("Autenticado")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it.each(["SIGNED_IN", "TOKEN_REFRESHED"])("não desmonta a tela em %s da mesma conta", async (event) => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    let mounts = 0;
    function Screen() {
      React.useEffect(() => { mounts++; }, []);
      return null;
    }
    function Gate() {
      const auth = useAuth();
      return auth.loading || !auth.user ? <p>Validando</p> : <Screen />;
    }
    render(<AuthProvider><Gate /></AuthProvider>);
    await waitFor(() => expect(mounts).toBe(1));
    await act(async () => {
      sdk.listener?.(event, { ...session, access_token: "renewed-token" });
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(screen.queryByText("Validando")).not.toBeInTheDocument();
    expect(mounts).toBe(1);
    expect(getSessionAccessToken()).toBe("renewed-token");
  });
  it("permite sair quando os dados não carregaram", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    sdk.signOut.mockResolvedValue({ error: null });
    vi.spyOn(apiClient, "apiFetch").mockRejectedValue(new TypeError("Failed to fetch"));
    render(<AuthProvider><Probe /></AuthProvider>);
    await screen.findByRole("alert");
    await act(async () => screen.getByText("Sair").click());
    expect(sdk.signOut).toHaveBeenCalled();
    expect(screen.getByText("Deslogado")).toBeVisible();
  });
});
