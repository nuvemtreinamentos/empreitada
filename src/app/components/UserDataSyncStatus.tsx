import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { getStorageSyncStatus, subscribeStorageSync, retryUserStorage, getImportedArchives } from "../services/userStorage";

export function UserDataSyncStatus() {
  const status = useSyncExternalStore(subscribeStorageSync, getStorageSyncStatus, getStorageSyncStatus);
  const discarding = useRef(false);
  useEffect(() => {
    const preventLoss = (event: BeforeUnloadEvent) => {
      if (getStorageSyncStatus().pending && !discarding.current) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, []);
  const reload = () => {
    if (!window.confirm("Recarregar descarta as alterações que não foram confirmadas. Continuar?")) return;
    discarding.current = true;
    window.location.reload();
  };
  const exportArchives = () => {
    const file = new Blob([JSON.stringify(getImportedArchives(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dados-importados-supabase.json";
    link.click();
    URL.revokeObjectURL(url);
  };
  if (!status.error && !status.pending && !status.archives) return null;
  return (
    <div className="mx-auto max-w-7xl px-4 py-2 text-sm">
      {status.error ? (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
          {status.error}{status.conflict ? "" : " Não feche a página enquanto houver alterações pendentes."}
          <button className="ml-auto mt-2 block rounded border border-gray-300 bg-white px-3 py-1 text-black" onClick={status.conflict ? reload : () => { void retryUserStorage().catch(() => {}); }}>
            {status.conflict ? "Recarregar dados" : "Tentar sincronizar"}
          </button>
        </div>
      ) : status.pending ? (
        <div role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-amber-300 bg-amber-50 p-3 shadow-lg">
          Sincronizando {status.pending} alteração(ões) no Supabase. Não feche a página até a confirmação.
        </div>
      ) : null}
      {status.archives > 0 && (
        <p className="mt-2">
          {status.archives} registro(s) antigo(s) divergente(s) preservado(s) no Supabase, sem sobrescrever os atuais.
          <button className="ml-auto mt-2 block rounded border border-gray-300 bg-white px-3 py-1 text-black" onClick={exportArchives}>Exportar registros preservados</button>
        </p>
      )}
    </div>
  );
}
