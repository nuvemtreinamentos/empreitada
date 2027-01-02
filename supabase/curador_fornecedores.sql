-- Agente curador-fornecedores. Idempotente: pode ser executado mais de uma vez no SQL Editor do Supabase.
-- Aplique depois de bootstrap_api.sql. Não apaga dados.
BEGIN;

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'curador_agente') THEN
    CREATE ROLE curador_agente NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'curador_aprovacao') THEN
    CREATE ROLE curador_aprovacao NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END $roles$;
-- Sem login nem senha: o sistema conecta com o usuário de sempre e assume o papel (SET ROLE).
ALTER ROLE curador_agente NOLOGIN;
ALTER ROLE curador_aprovacao NOLOGIN;
GRANT curador_agente, curador_aprovacao TO CURRENT_USER;

CREATE SCHEMA IF NOT EXISTS curador_fornecedores;

CREATE TABLE IF NOT EXISTS curador_fornecedores.cidades (
  codigo_ibge text PRIMARY KEY CHECK (codigo_ibge ~ '^[0-9]{7}$'),
  nome text NOT NULL,
  uf text NOT NULL CHECK (uf ~ '^[A-Z]{2}$'),
  ativa boolean NOT NULL DEFAULT true,
  raio_km integer NOT NULL DEFAULT 30 CHECK (raio_km >= 0),
  vizinhas text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.categorias (
  nome text PRIMARY KEY,
  grupo text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('material', 'servico', 'profissional', 'comercio')),
  termos text[] NOT NULL DEFAULT '{}',
  sinonimos text[] NOT NULL DEFAULT '{}',
  cnaes text[] NOT NULL DEFAULT '{}',
  exige_registro boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.cnaes (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[0-9]{7}$'),
  descricao text NOT NULL
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.estabelecimentos (
  cnpj text PRIMARY KEY,
  razao_social text NOT NULL DEFAULT '',
  nome_fantasia text NOT NULL DEFAULT '',
  codigo_ibge text NOT NULL,
  cnae_principal text NOT NULL,
  cnaes_secundarios text[] NOT NULL DEFAULT '{}',
  mei boolean NOT NULL DEFAULT false,
  telefone text,
  email text,
  endereco text,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS estabelecimentos_cidade ON curador_fornecedores.estabelecimentos (codigo_ibge, cnae_principal);

CREATE TABLE IF NOT EXISTS curador_fornecedores.execucoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competencia text NOT NULL UNIQUE CHECK (competencia ~ '^[0-9]{4}-[0-9]{2}$'),
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'executando', 'concluida', 'pausada_orcamento', 'falhou')),
  erro text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.lotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execucao_id uuid NOT NULL REFERENCES curador_fornecedores.execucoes (id),
  codigo_ibge text NOT NULL,
  grupo text NOT NULL,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'executando', 'concluido', 'falhou', 'orcamento')),
  session_id text UNIQUE,
  custo_centavos integer NOT NULL DEFAULT 0,
  custo_anterior_centavos integer NOT NULL DEFAULT 0,
  tentativas integer NOT NULL DEFAULT 0,
  erro text,
  resumo jsonb,
  iniciado_em timestamptz,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (execucao_id, codigo_ibge, grupo)
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.chamadas (
  session_id text NOT NULL,
  tool_use_id text NOT NULL,
  ferramenta text NOT NULL,
  resultado text NOT NULL,
  erro boolean NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, tool_use_id)
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.rejeicoes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id text NOT NULL,
  ferramenta text NOT NULL,
  motivo text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.candidatos (
  cnpj text NOT NULL,
  codigo_ibge text NOT NULL,
  nome text NOT NULL,
  lote_id uuid NOT NULL REFERENCES curador_fornecedores.lotes (id),
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cnpj, codigo_ibge)
);

CREATE TABLE IF NOT EXISTS curador_fornecedores.propostas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave text NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('criar', 'atualizar')),
  identificador_tipo text NOT NULL CHECK (identificador_tipo IN ('cnpj', 'crea', 'cau')),
  identificador text NOT NULL,
  dados jsonb NOT NULL,
  justificativa text NOT NULL,
  confianca numeric NOT NULL CHECK (confianca BETWEEN 0 AND 1),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovada', 'rejeitada')),
  lote_id uuid REFERENCES curador_fornecedores.lotes (id),
  decidido_por uuid,
  decidido_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS propostas_pendente_unica
  ON curador_fornecedores.propostas (identificador_tipo, identificador) WHERE status = 'pendente';

CREATE TABLE IF NOT EXISTS curador_fornecedores.pendencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave text NOT NULL UNIQUE,
  motivo text NOT NULL,
  descricao text NOT NULL,
  referencia jsonb,
  fontes jsonb,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'resolvida')),
  lote_id uuid REFERENCES curador_fornecedores.lotes (id),
  criado_em timestamptz NOT NULL DEFAULT now()
);

-- Tabela oficial de fornecedores da plataforma: somente a aprovação grava.
CREATE TABLE IF NOT EXISTS public.platform_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_type text NOT NULL CHECK (identifier_type IN ('cnpj', 'crea', 'cau')),
  identifier text NOT NULL,
  name text NOT NULL,
  headquarters_ibge text,
  headquarters_city text,
  state text,
  phone text,
  email text,
  site text,
  address text,
  categories text[] NOT NULL DEFAULT '{}',
  served_cities jsonb NOT NULL DEFAULT '[]',
  sources jsonb NOT NULL DEFAULT '[]',
  confidence numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (identifier_type, identifier)
);
ALTER TABLE public.platform_suppliers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_suppliers FROM public;
DO $access$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.platform_suppliers FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public.platform_suppliers FROM authenticated;
    GRANT SELECT ON public.platform_suppliers TO authenticated;
    DROP POLICY IF EXISTS platform_suppliers_read ON public.platform_suppliers;
    CREATE POLICY platform_suppliers_read ON public.platform_suppliers FOR SELECT TO authenticated USING (true);
  END IF;
END $access$;
DROP POLICY IF EXISTS platform_suppliers_agent ON public.platform_suppliers;
CREATE POLICY platform_suppliers_agent ON public.platform_suppliers FOR SELECT TO curador_agente USING (true);
DROP POLICY IF EXISTS platform_suppliers_approval ON public.platform_suppliers;
CREATE POLICY platform_suppliers_approval ON public.platform_suppliers FOR ALL TO curador_aprovacao
  USING (true) WITH CHECK (true);

-- Categorias do catálogo: somente leitura, sem acesso à tabela.
DO $view$
BEGIN
  IF to_regclass('public.catalog_products') IS NOT NULL THEN
    CREATE OR REPLACE VIEW curador_fornecedores.categorias_catalogo AS
      SELECT DISTINCT category AS nome FROM public.catalog_products WHERE category IS NOT NULL AND category <> '';
    GRANT SELECT ON curador_fornecedores.categorias_catalogo TO curador_agente, curador_aprovacao;
  END IF;
END $view$;

GRANT USAGE ON SCHEMA curador_fornecedores TO curador_agente, curador_aprovacao;
GRANT USAGE ON SCHEMA public TO curador_agente, curador_aprovacao;

GRANT SELECT ON curador_fornecedores.cidades, curador_fornecedores.categorias, curador_fornecedores.cnaes,
  curador_fornecedores.estabelecimentos, public.platform_suppliers TO curador_agente;
GRANT SELECT, INSERT, UPDATE ON curador_fornecedores.execucoes, curador_fornecedores.lotes,
  curador_fornecedores.propostas, curador_fornecedores.pendencias, curador_fornecedores.candidatos TO curador_agente;
GRANT SELECT, INSERT ON curador_fornecedores.chamadas, curador_fornecedores.rejeicoes TO curador_agente;

GRANT SELECT, INSERT, UPDATE ON curador_fornecedores.cidades, curador_fornecedores.categorias,
  curador_fornecedores.cnaes, curador_fornecedores.estabelecimentos, curador_fornecedores.execucoes,
  curador_fornecedores.propostas, curador_fornecedores.pendencias, public.platform_suppliers TO curador_aprovacao;
GRANT SELECT ON curador_fornecedores.lotes, curador_fornecedores.rejeicoes TO curador_aprovacao;

COMMIT;
