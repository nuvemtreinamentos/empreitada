-- Rename legacy procurement schema objects so Portuguese construction
-- terminology is used consistently by the application.

-- Safe to run more than once, and on databases that never had the legacy names.

DO $$
DECLARE
    legacy record;
BEGIN
    IF to_regclass('public.bom_items') IS NOT NULL THEN
        IF to_regclass('public.material_items') IS NOT NULL THEN
            RAISE EXCEPTION 'Both public.bom_items and public.material_items exist. Reconcile them manually; nothing was changed.';
        END IF;
        ALTER TABLE public.bom_items RENAME TO material_items;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'supplier_quotes' AND column_name = 'bom_item_id') THEN
        ALTER TABLE public.supplier_quotes RENAME COLUMN bom_item_id TO material_item_id;
    END IF;

    FOR legacy IN
        SELECT conname FROM pg_constraint
        WHERE conrelid = to_regclass('public.supplier_quotes') AND conname LIKE '%bom\_item%'
    LOOP
        EXECUTE format('ALTER TABLE public.supplier_quotes RENAME CONSTRAINT %I TO %I',
            legacy.conname, replace(legacy.conname, 'bom_item', 'material_item'));
    END LOOP;

    FOR legacy IN
        SELECT indexname FROM pg_indexes
        WHERE schemaname = 'public' AND indexname LIKE '%bom\_item%'
    LOOP
        EXECUTE format('ALTER INDEX public.%I RENAME TO %I',
            legacy.indexname, replace(legacy.indexname, 'bom_item', 'material_item'));
    END LOOP;
END $$;
