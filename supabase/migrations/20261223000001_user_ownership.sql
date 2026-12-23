-- Additive migration: legacy rows remain unowned and inaccessible to end users.
-- Review and apply with an authorized database administrator; never auto-assign owners.
BEGIN;
DO $$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'organizations', 'organization_members', 'projects', 'milestones',
        'project_tasks', 'baseline_price_lists', 'baseline_price_items', 'site_photos',
        'photo_analyses', 'bom_items', 'suppliers', 'supplier_quotes', 'trades',
        'crew_members', 'crew_allocations', 'message_drafts'
    ]
    LOOP
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id)', table_name);
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN owner_user_id SET DEFAULT auth.uid()', table_name);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(owner_user_id)', table_name || '_owner_idx', table_name);
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', table_name);
        -- Restrictive policies intersect existing organization policies; no legacy policy can widen access.
        EXECUTE format('CREATE POLICY owner_only_restrictive ON public.%I AS RESTRICTIVE FOR ALL TO public USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid())', table_name);
        EXECUTE format('CREATE POLICY owner_access ON public.%I FOR ALL TO authenticated USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid())', table_name);
    END LOOP;
END $$;
COMMIT;
