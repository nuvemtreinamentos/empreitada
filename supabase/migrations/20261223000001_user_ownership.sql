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
        'photo_analyses', 'material_items', 'suppliers', 'supplier_quotes', 'trades',
        'crew_members', 'crew_allocations', 'message_drafts'
    ]
    LOOP
        IF to_regclass(format('public.%I', table_name)) IS NULL THEN
            RAISE EXCEPTION 'Base schema missing. Run the complete supabase/bootstrap_api.sql in SQL Editor instead.';
        END IF;
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id)', table_name);
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN owner_user_id SET DEFAULT auth.uid()', table_name);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I(owner_user_id)', table_name || '_owner_idx', table_name);
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', table_name);
        -- Restrictive policies intersect existing organization policies; no legacy policy can widen access.
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = table_name AND policyname = 'owner_only_restrictive') THEN
            EXECUTE format('CREATE POLICY owner_only_restrictive ON public.%I AS RESTRICTIVE FOR ALL TO public USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid())', table_name);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = table_name AND policyname = 'owner_access') THEN
            EXECUTE format('CREATE POLICY owner_access ON public.%I FOR ALL TO authenticated USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid())', table_name);
        END IF;
    END LOOP;
END $$;
COMMIT;
