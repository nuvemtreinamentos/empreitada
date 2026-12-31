import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { apiFetch } from "../services/apiClient";
import { BRAZILIAN_UF_LIST } from "../services/housingService";
import { LoadingModal } from "./LoadingModal";

interface CatalogPage {
  items: {
    id: string;
    description: string;
    unit: string;
    sinapiCode: string | null;
    price: number | null;
  }[];
  total: number;
  page: number;
  pageSize: number;
  referenceMonth: string | null;
}

const UFS = [...BRAZILIAN_UF_LIST].sort();
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function CatalogView() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState({ query: "", uf: "SP", page: 1, sort: "relevancia" });
  const [data, setData] = useState<CatalogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (search.trim() === filter.query) return;
    const timer = setTimeout(
      () => setFilter((current) => ({ ...current, query: search.trim(), page: 1 })),
      400,
    );
    return () => clearTimeout(timer);
  }, [search, filter.query]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      query: filter.query,
      uf: filter.uf,
      page: String(filter.page),
      sort: filter.sort,
    });
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        const response = await apiFetch(`/api/catalog/products?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const page: CatalogPage = await response.json();
        if (!controller.signal.aborted) setData(page);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [filter, attempt]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const month = data?.referenceMonth?.split("-").reverse().join("/");
  const goTo = (page: number) => setFilter((current) => ({ ...current, page }));

  return (
    <div className="space-y-4">
      {loading && !data && <LoadingModal message="Carregando catálogo…" />}
      <div className="flex flex-col sm:flex-row gap-3">
        <label className="relative flex-1">
          <Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            aria-label="Buscar produto"
            placeholder="Buscar por nome ou código SINAPI"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          Ordenar por
          <select
            value={filter.sort}
            onChange={(event) =>
              setFilter((current) => ({ ...current, sort: event.target.value, page: 1 }))
            }
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="relevancia">Relevância</option>
            <option value="nome">Nome (A–Z)</option>
            <option value="nome_desc">Nome (Z–A)</option>
            <option value="preco">Menor preço</option>
            <option value="preco_desc">Maior preço</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          Estado
          <select
            value={filter.uf}
            onChange={(event) => setFilter((current) => ({ ...current, uf: event.target.value }))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {UFS.map((uf) => (
              <option key={uf}>{uf}</option>
            ))}
          </select>
        </label>
      </div>

      {failed ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          Não foi possível carregar o catálogo.{" "}
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="font-bold underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : data && data.total === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          {filter.query ? "Nenhum produto encontrado." : "O catálogo ainda não tem produtos."}
        </p>
      ) : (
        data && (
          <>
            <p role="status" className="text-xs text-slate-500">
              {loading ? "Atualizando…" : `${data.total.toLocaleString("pt-BR")} produtos`}
              {month && ` · Preços de referência SINAPI ${month}, sem frete`}
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Produto</th>
                    <th className="px-3 py-2">Unidade</th>
                    <th className="px-3 py-2">Código SINAPI</th>
                    <th className="px-3 py-2 text-right">Preço ({filter.uf})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 text-slate-900">{item.description}</td>
                      <td className="px-3 py-2 text-slate-600">{item.unit}</td>
                      <td className="px-3 py-2 text-slate-600">{item.sinapiCode ?? "—"}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {item.price === null ? "Sem preço" : currency.format(item.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <button
                type="button"
                disabled={loading || data.page <= 1}
                onClick={() => goTo(data.page - 1)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-semibold disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="text-slate-600">
                Página {data.page} de {pages}
              </span>
              <button
                type="button"
                disabled={loading || data.page >= pages}
                onClick={() => goTo(data.page + 1)}
                className="rounded-xl border border-slate-300 px-4 py-2 font-semibold disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </>
        )
      )}
    </div>
  );
}
