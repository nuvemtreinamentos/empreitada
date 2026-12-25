-- Rename legacy procurement schema objects so Portuguese construction
-- terminology is used consistently by the application.

ALTER TABLE IF EXISTS public.material_items RENAME TO material_items;
ALTER TABLE IF EXISTS public.supplier_quotes
    RENAME COLUMN material_item_id TO material_item_id;

ALTER INDEX IF EXISTS idx_material_items_project RENAME TO idx_material_items_project;
ALTER INDEX IF EXISTS idx_material_items_milestone RENAME TO idx_material_items_milestone;
ALTER INDEX IF EXISTS IX_supplier_quotes_material_item_id RENAME TO IX_supplier_quotes_material_item_id;
ALTER TABLE IF EXISTS public.supplier_quotes
    RENAME CONSTRAINT supplier_quotes_material_item_id_fkey TO supplier_quotes_material_item_id_fkey;
ALTER TABLE IF EXISTS public.supplier_quotes
    RENAME CONSTRAINT FK_supplier_quotes_material_items_material_item_id TO FK_supplier_quotes_material_items_material_item_id;
