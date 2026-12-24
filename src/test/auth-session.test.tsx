import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError, type Session, type User } from "@supabase/supabase-js";
import { AuthProvider, getSessionAccessToken, useAuth } from "../app/context/AuthContext";
import { installRemoteDataFixture } from "./remote-data-fixture";
import * as apiClient from "../app/services/apiClient";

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
    return sdk.configured ? null : "Autenticação indisponível: configure o .env.";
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

function Probe() {
  const auth = useAuth();
  return (
    <>
      <p>{auth.loading ? "Validando" : auth.user && auth.session ? "Autenticado" : "Deslogado"}</p>
      {auth.authError && <p role="alert">{auth.authError}</p>}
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
    expect(screen.getByRole("alert")).toHaveTextContent("configure o .env");
    expect(sdk.getSession).not.toHaveBeenCalled();
    expect(getSessionAccessToken()).toBeNull();
  });
  it("não libera telas com armazenamento vazio quando a API de dados falha", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    vi.spyOn(apiClient, "apiFetch").mockResolvedValue(new Response(null, { status: 503 }));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("Deslogado")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("carregar/importar");
    expect(getSessionAccessToken()).toBeNull();
  });
  it("mostra instrução do bootstrap quando a API confirma schema ausente", async () => {
    sdk.getSession.mockResolvedValue({ data: { session }, error: null });
    vi.spyOn(apiClient, "apiFetch").mockResolvedValue(Response.json({ code: "SUPABASE_SCHEMA_REQUIRED" }, { status: 503 }));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("Deslogado")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("supabase/bootstrap_api.sql");
    expect(screen.getByRole("alert")).toHaveTextContent("SQL Editor");
    expect(getSessionAccessToken()).toBeNull();
  });
});
