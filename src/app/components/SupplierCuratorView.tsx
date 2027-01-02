import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  decideProposal, getCuratorOverview, resolvePending, saveCuratorCategory, saveCuratorCity, startCuratorRun,
  type CuratorOverview,
} from '../services/supplierCuratorApi';

const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const button = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50';
const list = (value: FormDataEntryValue | null) =>
  String(value ?? '').split(/[,;]/).map((item) => item.trim()).filter(Boolean);

export function SupplierCuratorView() {
  const [data, setData] = useState<CuratorOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => getCuratorOverview().then(setData), []);
  useEffect(() => { load().catch((e: Error) => setError(e.message)); }, [load]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = (save: (form: FormData) => Promise<unknown>) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const element = event.currentTarget;
    if (await run(() => save(new FormData(element)))) element.reset();
  };

  const addCity = submit((form) => saveCuratorCity({
    codigoIbge: String(form.get('codigo')), nome: String(form.get('nome')), uf: String(form.get('uf')),
    ativa: true, raioKm: Number(form.get('raio')), vizinhas: list(form.get('vizinhas')),
  }));
  const addCategory = submit((form) => saveCuratorCategory({
    nome: String(form.get('categoria')), grupo: String(form.get('grupo')), tipo: String(form.get('tipo')),
    termos: list(form.get('termos')), sinonimos: list(form.get('sinonimos')), cnaes: list(form.get('cnaes')),
    exigeRegistro: form.get('registro') === 'on',
  }));

  if (!data) {
    return error ? <p role="alert" className="text-red-800">{error}</p> : <p role="status">Carregando curador…</p>;
  }

  return (
    <div className="space-y-8">
      {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}

      <section aria-labelledby="curator-proposals" className="space-y-3">
        <h2 id="curator-proposals" className="text-lg font-bold">Propostas para aprovação ({data.propostas.length})</h2>
        {data.propostas.length === 0 && <p className="text-sm text-slate-600">Nenhuma proposta pendente.</p>}
        {data.propostas.map(({ id, dados, ...proposal }) => (
          <article key={id} className="rounded-xl border border-slate-200 p-4 text-sm space-y-1">
            <h3 className="font-bold">{dados.nome}</h3>
            {dados.mei && <p className="font-semibold text-amber-800">MEI: confirme que o contato é comercial antes de aprovar (LGPD).</p>}
            <p>{proposal.tipo === 'criar' ? 'Novo' : 'Atualização'} · {proposal.identificador_tipo.toUpperCase()} {proposal.identificador} · confiança {Math.round(proposal.confianca * 100)}%</p>
            <p>{dados.categorias?.join(', ')}</p>
            <p>{Object.values(dados.contato_comercial ?? {}).filter(Boolean).join(' · ')}</p>
            <p>{dados.cidades_atendidas?.map((c) => `${c.nome}/${c.uf} (${c.relacao === 'a_confirmar' ? 'a confirmar' : c.relacao})`).join(', ')}</p>
            <p className="text-slate-600">{proposal.justificativa}</p>
            <ul className="text-xs text-slate-600">
              {dados.fontes?.map((f, index) => (
                <li key={index}>
                  {f.url && /^https?:\/\//i.test(f.url)
                    ? <a className="underline" href={f.url} target="_blank" rel="noreferrer">{f.fonte}</a>
                    : f.fonte} · {f.data_verificacao}
                </li>
              ))}
            </ul>
            <div className="flex gap-2 pt-2">
              <button type="button" className={button} disabled={busy} onClick={() => run(() => decideProposal(id, true))}>Aprovar</button>
              <button type="button" className={button} disabled={busy} onClick={() => run(() => decideProposal(id, false))}>Rejeitar</button>
            </div>
          </article>
        ))}
      </section>

      <section aria-labelledby="curator-pendings" className="space-y-2">
        <h2 id="curator-pendings" className="text-lg font-bold">Pendências ({data.pendencias.length})</h2>
        {data.pendencias.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm">
            <p><strong>{item.motivo.replaceAll('_', ' ')}:</strong> {item.descricao}</p>
            <button type="button" className={button} disabled={busy} onClick={() => run(() => resolvePending(item.id))}>Resolver</button>
          </div>
        ))}
      </section>

      <section aria-labelledby="curator-runs" className="space-y-2">
        <h2 id="curator-runs" className="text-lg font-bold">Execuções</h2>
        <button type="button" className={button} disabled={busy} onClick={() => run(startCuratorRun)}>Executar o mês atual</button>
        <p className="text-xs text-slate-600">O pedido entra na fila; o worker executa em segundo plano.</p>
        <ul className="text-sm">
          {data.execucoes.map((e) => (
            <li key={e.id}>
              {e.competencia}: {e.status.replace('_', ' ')} · {e.concluidos}/{e.lotes} lotes · US$ {(e.custo_centavos / 100).toFixed(2)}
              {e.erro && <span className="text-red-800"> · {e.erro}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="curator-cities" className="space-y-2">
        <h2 id="curator-cities" className="text-lg font-bold">Cidades atendidas</h2>
        <ul className="text-sm">
          {data.cidades.map((c) => (
            <li key={c.codigo_ibge} className="flex items-center gap-2 py-1">
              {c.nome}/{c.uf} · IBGE {c.codigo_ibge} · raio {c.raio_km} km {c.ativa ? '' : '(inativa)'}
              <button type="button" className={button} disabled={busy} onClick={() => run(() => saveCuratorCity({
                codigoIbge: c.codigo_ibge, nome: c.nome, uf: c.uf, ativa: !c.ativa, raioKm: c.raio_km, vizinhas: c.vizinhas,
              }))}>{c.ativa ? 'Desativar' : 'Ativar'}</button>
            </li>
          ))}
        </ul>
        <form onSubmit={addCity} className="grid gap-2 sm:grid-cols-3">
          <input className={input} name="codigo" aria-label="Código IBGE" placeholder="Código IBGE (7 dígitos)" pattern="\d{7}" required />
          <input className={input} name="nome" aria-label="Nome da cidade" placeholder="Nome da cidade" required />
          <input className={input} name="uf" aria-label="UF" placeholder="UF" maxLength={2} required />
          <input className={input} name="raio" aria-label="Raio em km" type="number" min={0} defaultValue={30} />
          <input className={input} name="vizinhas" aria-label="Cidades vizinhas" placeholder="Vizinhas (códigos IBGE)" />
          <button type="submit" className={button} disabled={busy}>Salvar cidade</button>
        </form>
      </section>

      <section aria-labelledby="curator-categories" className="space-y-2">
        <h2 id="curator-categories" className="text-lg font-bold">Categorias</h2>
        <ul className="text-sm">
          {data.categorias.map((c) => (
            <li key={c.nome}>{c.grupo} · <strong>{c.nome}</strong> ({c.tipo}) · CNAE {c.cnaes.join(', ') || '—'}</li>
          ))}
        </ul>
        <form onSubmit={addCategory} className="grid gap-2 sm:grid-cols-3">
          <input className={input} name="categoria" aria-label="Nome da categoria" placeholder="Nome da categoria" list="catalog-categories" required />
          <datalist id="catalog-categories">
            {data.categoriasCatalogo.map((c) => <option key={c.nome} value={c.nome} />)}
          </datalist>
          <input className={input} name="grupo" aria-label="Grupo" placeholder="Grupo" required />
          <select className={input} name="tipo" aria-label="Tipo">
            <option value="material">Material</option>
            <option value="servico">Serviço</option>
            <option value="profissional">Profissional</option>
            <option value="comercio">Comércio local</option>
          </select>
          <input className={input} name="termos" aria-label="Termos de busca" placeholder="Termos de busca" />
          <input className={input} name="sinonimos" aria-label="Sinônimos" placeholder="Sinônimos" />
          <input className={input} name="cnaes" aria-label="CNAEs" placeholder="CNAEs (7 dígitos)" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="registro" /> Exige registro profissional</label>
          <button type="submit" className={button} disabled={busy}>Salvar categoria</button>
        </form>
      </section>
    </div>
  );
}
