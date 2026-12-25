-- ====================================================================
-- BuildTrack Migration 04: Procurement (Lista de Materiais), Crews, and Messages
-- ====================================================================

-- Itens da Lista de Materiais
CREATE TABLE IF NOT EXISTS public.material_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
    baseline_price_item_id UUID REFERENCES public.baseline_price_items(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    specification TEXT,
    category VARCHAR(50) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    estimated_quantity NUMERIC(12, 3) NOT NULL,
    purchased_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
    consumed_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0.000,
    target_price_per_unit NUMERIC(12, 2),
    required_date DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'needed' CHECK (status IN ('needed', 'quoting', 'ordered', 'received', 'depleted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    document_cnpj VARCHAR(20),
    contact_name TEXT,
    email TEXT,
    phone TEXT,
    category VARCHAR(50) NOT NULL, -- 'concreto', 'aco', 'madeira', 'alvenaria', 'hidraulica', 'eletrica'
    city VARCHAR(100),
    state VARCHAR(50),
    rating NUMERIC(3, 2) DEFAULT 5.00,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Supplier Quotes
CREATE TABLE IF NOT EXISTS public.supplier_quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    material_item_id UUID NOT NULL REFERENCES public.material_items(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
    quoted_unit_price NUMERIC(12, 2) NOT NULL,
    delivery_days INT NOT NULL DEFAULT 1,
    valid_until DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'selected', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Trades (Profissões da Construção Civil)
CREATE TABLE IF NOT EXISTS public.trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL, -- e.g. 'Pedreiro', 'Servente', 'Carpinteiro', 'Armador', 'Eletricista'
    code VARCHAR(30) NOT NULL UNIQUE,
    standard_hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Crew Members (Operários / Efetivo de Canteiro)
CREATE TABLE IF NOT EXISTS public.crew_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    trade_id UUID NOT NULL REFERENCES public.trades(id) ON DELETE RESTRICT,
    full_name TEXT NOT NULL,
    document_cpf VARCHAR(20),
    phone VARCHAR(30),
    hourly_rate NUMERIC(10, 2) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Crew Allocations (Escala e Alocação de Equipes)
CREATE TABLE IF NOT EXISTS public.crew_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    milestone_id UUID NOT NULL REFERENCES public.milestones(id) ON DELETE CASCADE,
    crew_member_id UUID NOT NULL REFERENCES public.crew_members(id) ON DELETE CASCADE,
    allocated_date DATE NOT NULL,
    hours_planned NUMERIC(6, 2) NOT NULL DEFAULT 8.00,
    hours_worked NUMERIC(6, 2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(project_id, milestone_id, crew_member_id, allocated_date)
);

-- Communication & Negotiation Messages (Email / WhatsApp)
CREATE TABLE IF NOT EXISTS public.message_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('email', 'whatsapp')),
    recipient TEXT NOT NULL,
    subject TEXT,
    content TEXT NOT NULL,
    template_name VARCHAR(100),
    template_params JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'sent', 'delivered', 'failed', 'rejected')),
    approved_by UUID REFERENCES auth.users(id),
    approved_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    external_message_id TEXT,
    error_log TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_material_items_project ON public.material_items(project_id);
CREATE INDEX IF NOT EXISTS idx_material_items_milestone ON public.material_items(milestone_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_org ON public.suppliers(organization_id);
CREATE INDEX IF NOT EXISTS idx_crew_members_org ON public.crew_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_crew_allocations_project ON public.crew_allocations(project_id);
CREATE INDEX IF NOT EXISTS idx_crew_allocations_date ON public.crew_allocations(allocated_date);
CREATE INDEX IF NOT EXISTS idx_message_drafts_project ON public.message_drafts(project_id);
CREATE INDEX IF NOT EXISTS idx_message_drafts_status ON public.message_drafts(status);
