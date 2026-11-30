-- ====================================================================
-- BuildTrack Migration 02: Master Baseline Price Lists (SINAPI / CUB)
-- ====================================================================

-- Master Baseline Price Lists
-- Supports regional reference indices (SINAPI, CUB) and custom builder standards.
-- When organization_id IS NULL, this represents an official, global public catalog.
CREATE TABLE IF NOT EXISTS public.baseline_price_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    index_type VARCHAR(20) NOT NULL CHECK (index_type IN ('sinapi', 'cub', 'custom')),
    region VARCHAR(10) NOT NULL, -- e.g. 'SP', 'RJ', 'MG', 'BR'
    reference_month VARCHAR(10) NOT NULL, -- e.g. '2026-10'
    is_official BOOLEAN NOT NULL DEFAULT false,
    version VARCHAR(50) NOT NULL DEFAULT '1.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Master Baseline Price Items
-- Contains unit costs, labor productivity rates, and default waste factors.
CREATE TABLE IF NOT EXISTS public.baseline_price_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    price_list_id UUID NOT NULL REFERENCES public.baseline_price_lists(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL, -- SINAPI item code or CUB category code
    description TEXT NOT NULL,
    category VARCHAR(50) NOT NULL, -- 'fundacao', 'estrutura', 'alvenaria', 'cobertura', 'instalacoes', 'acabamento'
    unit VARCHAR(20) NOT NULL, -- 'm2', 'm3', 'kg', 'un', 'm', 'h'
    material_unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    labor_unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    equipment_unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_unit_cost NUMERIC(12, 2) GENERATED ALWAYS AS (material_unit_cost + labor_unit_cost + equipment_unit_cost) STORED,
    labor_productivity_hours_per_unit NUMERIC(10, 4) NOT NULL DEFAULT 0.00,
    default_waste_factor NUMERIC(5, 4) NOT NULL DEFAULT 0.0500, -- 5% default waste
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(price_list_id, code)
);

CREATE INDEX IF NOT EXISTS idx_price_lists_org ON public.baseline_price_lists(organization_id);
CREATE INDEX IF NOT EXISTS idx_price_lists_type_region ON public.baseline_price_lists(index_type, region);
CREATE INDEX IF NOT EXISTS idx_price_items_list ON public.baseline_price_items(price_list_id);
CREATE INDEX IF NOT EXISTS idx_price_items_code ON public.baseline_price_items(code);
CREATE INDEX IF NOT EXISTS idx_price_items_category ON public.baseline_price_items(category);
CREATE INDEX IF NOT EXISTS idx_price_items_search ON public.baseline_price_items USING gin(to_tsvector('portuguese', description));
