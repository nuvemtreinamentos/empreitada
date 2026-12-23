import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.trim() ?? "";
export const SUPABASE_ANON_KEY =
  (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined)?.trim() ?? "";

function validConfiguration(): boolean {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.includes("placeholder"))
    return false;
  try {
    const url = new URL(SUPABASE_URL);
    return (
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    );
  } catch {
    return false;
  }
}

export const supabase = validConfiguration() ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
export const authConfigurationError = supabase
  ? null
  : "Autenticação indisponível. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY válidos no .env local.";
