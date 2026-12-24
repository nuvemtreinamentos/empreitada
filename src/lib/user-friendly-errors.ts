export function friendlyAuthError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : "";
  const normalized = message.toLowerCase();

  if (!message || normalized.includes("autenticação indisponível")) {
    return "O serviço de acesso está indisponível no momento. Tente novamente mais tarde.";
  }
  if (normalized.includes("invalid login credentials") || normalized.includes("invalid credentials")) {
    return "E-mail ou senha inválidos. Verifique seus dados.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de acessar sua conta.";
  }
  if (normalized.includes("user already registered") || normalized.includes("email already")) {
    return "Este e-mail já está cadastrado. Tente fazer login.";
  }
  if (normalized.includes("signup") && normalized.includes("disabled")) {
    return "O cadastro de novas contas está temporariamente indisponível.";
  }
  if (normalized.includes("weak password") || normalized.includes("password")) {
    if (normalized.includes("least") || normalized.includes("short")) {
      return "A senha não atende aos requisitos de segurança. Use uma senha mais longa.";
    }
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Foram feitas muitas tentativas. Aguarde alguns minutos e tente novamente.";
  }
  if (normalized.includes("failed to fetch") || normalized.includes("network")) {
    return "Não foi possível conectar ao serviço. Verifique sua internet e tente novamente.";
  }
  if (
    normalized.includes("invalid api key") ||
    normalized.includes("invalid jwt") ||
    normalized.includes("apikey") ||
    normalized.includes("project not found")
  ) {
    return "A configuração de acesso está desatualizada. Atualize o sistema ou tente novamente mais tarde.";
  }
  if (normalized.includes("email") && (normalized.includes("invalid") || normalized.includes("format"))) {
    return "Informe um endereço de e-mail válido.";
  }
  if (normalized.includes("timeout") || normalized.includes("unavailable") || normalized.includes("temporarily")) {
    return "O serviço de acesso está temporariamente indisponível. Tente novamente em alguns minutos.";
  }
  return "Não foi possível concluir a operação. Verifique os dados e tente novamente.";
}

export function friendlyOperationError(
  _error: unknown,
  fallback = "Não foi possível concluir esta operação. Tente novamente.",
): string {
  return fallback;
}
