import React, { useEffect, useSyncExternalStore } from "react";
import { getStorageSyncStatus, subscribeStorageSync, retryUserStorage, getImportedArchives, getUserStorage } from "../services/userStorage";

export function UserDataSyncStatus() {
  const status = useSyncExternalStore(subscribeStorageSync, getStorageSyncStatus, getStorageSyncStatus);
  let sources: { name: string; url: string }[] = [];
  let sourcesError = false;
  try {
    const parsed: unknown = JSON.parse(getUserStorage().getItem("buildtrack_source_files") || "[]");
    if (!Array.isArray(parsed)) throw new Error("Inventário inválido.");
    sources = parsed.map((item) => {
      if (typeof item?.name !== "string" || typeof item?.url !== "string") throw new Error("Arquivo inválido.");
      return { name: item.name, url: item.url };
    });
  } catch { sourcesError = true; }
  useEffect(() => {
    const preventLoss = (event: BeforeUnloadEvent) => {
      if (getStorageSyncStatus().pending) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, []);
  const exportArchives = () => {
    const file = new Blob([JSON.stringify(getImportedArchives(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dados-importados-supabase.json";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-2 text-sm">
      {status.error ? (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
          {status.error} Não feche a página enquanto houver alterações pendentes.
          <button className="ml-auto mt-2 block rounded border border-gray-300 bg-white px-3 py-1 text-black" onClick={() => { void retryUserStorage().catch(() => {}); }}>
            Tentar sincronizar
          </button>
        </div>
      ) : status.pending ? (
        <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          Sincronizando {status.pending} alteração(ões) no Supabase. Não feche a página até a confirmação.
        </div>
      ) : status.ready ? <p role="status" className="text-slate-600">Dados confirmados no Supabase.</p> : null}
      {status.archives > 0 && (
        <p className="mt-2">
          {status.archives} registro(s) antigo(s) divergente(s) preservado(s) no Supabase, sem sobrescrever os atuais.
          <button className="ml-auto mt-2 block rounded border border-gray-300 bg-white px-3 py-1 text-black" onClick={exportArchives}>Exportar registros preservados</button>
        </p>
      )}
      {getUserStorage().getItem("buildtrack_legacy_quarantine_notice") && (
        <p className="mt-2">
          Legados sem proprietário verificado foram preservados em arquivo administrativo no Supabase.
          Não foram atribuídos a esta conta; a recuperação exige revisão de propriedade pelo administrador.
        </p>
      )}
      {sourcesError && <p role="alert">Não foi possível apresentar o inventário de arquivos privados.</p>}
      {sources.length > 0 && (
        <details className="mt-2">
          <summary>Arquivos privados no Supabase ({sources.length})</summary>
          {sources.map((file, index) => <a key={`${file.name}-${index}`} href={file.url} target="_blank" rel="noreferrer" className="mr-4 underline">{file.name}</a>)}
        </details>
      )}
    </div>
  );
}
