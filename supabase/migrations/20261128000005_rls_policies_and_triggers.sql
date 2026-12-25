-- ====================================================================
-- BuildTrack Migration 05: Multi-tenant RLS Policies, Functions & Triggers
-- ====================================================================

-- 1. Helper function to get current user's organization IDs
CREATE OR REPLACE FUNCTION public.current_user_org_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT organization_id
    FROM public.organization_members
    WHERE user_id = auth.uid();
$$;

-- 2. Helper function to check if current user is an organization member
CREATE OR REPLACE FUNCTION public.is_org_member(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.organization_members
        WHERE organization_id = org_id
          AND user_id = auth.uid()
    );
$$;

-- 3. Automatic Profile Creation on auth.users insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, avatar_url, phone, locale)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', 'Usuário'),
        new.raw_user_meta_data->>'avatar_url',
        new.raw_user_meta_data->>'phone',
        COALESCE(new.raw_user_meta_data->>'locale', 'pt-BR')
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Timestamp updater trigger
CREATE OR REPLACE FUNCTION public.update_timestamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    new.updated_at = timezone('utc'::text, now());
    RETURN new;
END;
$$;

-- Apply updated_at triggers
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN (
            'profiles', 'organizations', 'projects', 'milestones',
            'project_tasks', 'baseline_price_lists', 'baseline_price_items',
            'material_items', 'suppliers', 'supplier_quotes', 'crew_members',
            'crew_allocations', 'message_drafts'
          )
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_update_timestamp ON public.%I', t);
        EXECUTE format('CREATE TRIGGER trg_update_timestamp BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_timestamp()', t);
    END LOOP;
END;
$$;

-- ====================================================================
-- Enable Row Level Security (RLS) on all tables
-- ====================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baseline_price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baseline_price_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crew_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crew_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_drafts ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- Profiles Policies
-- --------------------------------------------------------------------
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- --------------------------------------------------------------------
-- Organizations & Members Policies
-- --------------------------------------------------------------------
CREATE POLICY "Members can view their organizations"
    ON public.organizations FOR SELECT
    USING (id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Organization owners and admins can update their organizations"
    ON public.organizations FOR UPDATE
    USING (
        id IN (
            SELECT organization_id FROM public.organization_members
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
        )
    );

CREATE POLICY "Members can view membership roster"
    ON public.organization_members FOR SELECT
    USING (organization_id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Admins can manage organization members"
    ON public.organization_members FOR ALL
    USING (
        organization_id IN (
            SELECT organization_id FROM public.organization_members
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
        )
    );

-- --------------------------------------------------------------------
-- Projects, Milestones, and Tasks Policies
-- --------------------------------------------------------------------
CREATE POLICY "Members can view projects in their organization"
    ON public.projects FOR SELECT
    USING (organization_id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Members can insert projects in their organization"
    ON public.projects FOR INSERT
    WITH CHECK (organization_id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Members can update projects in their organization"
    ON public.projects FOR UPDATE
    USING (organization_id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Members can access milestones of their projects"
    ON public.milestones FOR ALL
    USING (
        project_id IN (
            SELECT id FROM public.projects WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Members can access tasks of their milestones"
    ON public.project_tasks FOR ALL
    USING (
        milestone_id IN (
            SELECT m.id FROM public.milestones m
            JOIN public.projects p ON p.id = m.project_id
            WHERE p.organization_id IN (SELECT public.current_user_org_ids())
        )
    );

-- --------------------------------------------------------------------
-- Baseline Price Lists & Items Policies (SINAPI / CUB)
-- --------------------------------------------------------------------
-- Official catalogs (organization_id IS NULL) are readable by any authenticated user.
-- Custom catalogs belong to specific organizations.
CREATE POLICY "Users can view official and organization baseline price lists"
    ON public.baseline_price_lists FOR SELECT
    USING (
        organization_id IS NULL
        OR organization_id IN (SELECT public.current_user_org_ids())
    );

CREATE POLICY "Organization admins can manage custom baseline price lists"
    ON public.baseline_price_lists FOR ALL
    USING (
        organization_id IN (
            SELECT organization_id FROM public.organization_members
            WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
        )
    );

CREATE POLICY "Users can view baseline price items"
    ON public.baseline_price_items FOR SELECT
    USING (
        price_list_id IN (
            SELECT id FROM public.baseline_price_lists
            WHERE organization_id IS NULL
               OR organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Admins can manage baseline price items for custom price lists"
    ON public.baseline_price_items FOR ALL
    USING (
        price_list_id IN (
            SELECT id FROM public.baseline_price_lists
            WHERE organization_id IN (
                SELECT organization_id FROM public.organization_members
                WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
            )
        )
    );

-- --------------------------------------------------------------------
-- Site Photos & AI Analyses Policies
-- --------------------------------------------------------------------
CREATE POLICY "Members can view site photos in their projects"
    ON public.site_photos FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM public.projects WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Members can insert site photos in their projects"
    ON public.site_photos FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM public.projects WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Members can view photo analyses"
    ON public.photo_analyses FOR SELECT
    USING (
        site_photo_id IN (
            SELECT sp.id FROM public.site_photos sp
            JOIN public.projects p ON p.id = sp.project_id
            WHERE p.organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Service and members can insert/update photo analyses"
    ON public.photo_analyses FOR ALL
    USING (
        site_photo_id IN (
            SELECT sp.id FROM public.site_photos sp
            JOIN public.projects p ON p.id = sp.project_id
            WHERE p.organization_id IN (SELECT public.current_user_org_ids())
        )
    );

-- --------------------------------------------------------------------
-- Lista de Materiais, Suppliers, Quotes, Trades, Crews & Messages Policies
-- --------------------------------------------------------------------
CREATE POLICY "Members can manage material items of their projects"
    ON public.material_items FOR ALL
    USING (
        project_id IN (
            SELECT id FROM public.projects WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Members can manage suppliers of their organization"
    ON public.suppliers FOR ALL
    USING (organization_id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Members can manage supplier quotes"
    ON public.supplier_quotes FOR ALL
    USING (
        supplier_id IN (
            SELECT id FROM public.suppliers WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Anyone authenticated can view trades"
    ON public.trades FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Members can manage crew members"
    ON public.crew_members FOR ALL
    USING (organization_id IN (SELECT public.current_user_org_ids()));

CREATE POLICY "Members can manage crew allocations"
    ON public.crew_allocations FOR ALL
    USING (
        project_id IN (
            SELECT id FROM public.projects WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );

CREATE POLICY "Members can manage message drafts"
    ON public.message_drafts FOR ALL
    USING (
        project_id IN (
            SELECT id FROM public.projects WHERE organization_id IN (SELECT public.current_user_org_ids())
        )
    );
