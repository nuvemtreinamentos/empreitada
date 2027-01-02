-- Generated from ApplicationDbContext. Do not edit by hand.
-- Paste this whole file into Supabase SQL Editor as an administrator.
-- Additive: no drops, deletes, owner backfills, or automatic reassignment.
-- Missing columns on existing tables remain nullable to preserve legacy rows.
BEGIN;
CREATE SCHEMA IF NOT EXISTS public;
CREATE TABLE IF NOT EXISTS "public"."baseline_price_items" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "category" text NOT NULL,
    "code" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "default_waste_factor" numeric NOT NULL,
    "description" text NOT NULL,
    "equipment_unit_cost" numeric NOT NULL,
    "labor_productivity_hours_per_unit" numeric NOT NULL,
    "labor_unit_cost" numeric NOT NULL,
    "material_unit_cost" numeric NOT NULL,
    "metadata" jsonb,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "price_list_id" uuid NOT NULL,
    "unit" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_baseline_price_items" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."baseline_price_lists" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "index_type" text NOT NULL,
    "is_official" boolean NOT NULL,
    "name" text NOT NULL,
    "organization_id" uuid,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "reference_month" text NOT NULL,
    "region" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "version" text NOT NULL,
    CONSTRAINT "PK_baseline_price_lists" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."catalog_material_links" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "material_key" text NOT NULL,
    "product_id" uuid NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_catalog_material_links" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."catalog_pendings" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "context" jsonb,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "dedupe_key" text NOT NULL,
    "description" text NOT NULL,
    "type" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_catalog_pendings" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."catalog_products" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "active" boolean NOT NULL,
    "category" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "description" text NOT NULL,
    "search_text" text NOT NULL,
    "sinapi_code" text,
    "unit" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_catalog_products" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."catalog_proposals" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "decided_by" uuid,
    "dedupe_key" text NOT NULL,
    "material_key" text,
    "payload" jsonb NOT NULL,
    "status" text NOT NULL,
    "type" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_catalog_proposals" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."catalog_sinapi_prices" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "classification" text NOT NULL,
    "code" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "description" text NOT NULL,
    "price_origin" text NOT NULL,
    "prices_by_uf" jsonb NOT NULL,
    "reference_month" text NOT NULL,
    "search_text" text NOT NULL,
    "unit" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_catalog_sinapi_prices" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."crew_allocations" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "allocated_date" date NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "crew_member_id" uuid NOT NULL,
    "hours_planned" numeric NOT NULL,
    "hours_worked" numeric,
    "milestone_id" uuid NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "project_id" uuid NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_crew_allocations" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."crew_members" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "active" boolean NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "document_cpf" text,
    "full_name" text NOT NULL,
    "hourly_rate" numeric NOT NULL,
    "medical_exam_valid_until" date,
    "nr18_certified" boolean NOT NULL,
    "nr35_certified" boolean NOT NULL,
    "organization_id" uuid NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "phone" text,
    "trade_id" uuid NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_crew_members" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."legacy_quarantines" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "content_hash" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "owner_user_id" uuid,
    "source_key" text NOT NULL,
    "submitter_user_id" uuid NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "value" text NOT NULL,
    CONSTRAINT "PK_legacy_quarantines" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."material_extraction_jobs" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "average_unit_milliseconds" numeric,
    "completed_at" timestamp with time zone,
    "completed_units" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "error_code" text,
    "failed_units" integer NOT NULL,
    "idempotency_hash" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "project_id" uuid,
    "prompt_version" text NOT NULL,
    "result_json" text,
    "result_pending_review" boolean NOT NULL,
    "started_at" timestamp with time zone,
    "status" text NOT NULL,
    "total_units" integer NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_material_extraction_jobs" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."material_extraction_units" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "attempts" integer NOT NULL,
    "category" text NOT NULL,
    "completed_at" timestamp with time zone,
    "content_type" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "error_code" text,
    "file_data" bytea NOT NULL,
    "file_hash" text NOT NULL,
    "file_ids_json" text,
    "file_name" text NOT NULL,
    "idempotency_hash" text NOT NULL,
    "job_id" uuid NOT NULL,
    "max_attempts" integer NOT NULL,
    "next_attempt_at" timestamp with time zone,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "result_json" text,
    "session_id" text,
    "started_at" timestamp with time zone,
    "status" text NOT NULL,
    "storage_reference" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_material_extraction_units" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."material_items" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "baseline_price_item_id" uuid,
    "category" text NOT NULL,
    "consumed_quantity" numeric NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "estimated_quantity" numeric NOT NULL,
    "milestone_id" uuid,
    "name" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "project_id" uuid NOT NULL,
    "purchased_quantity" numeric NOT NULL,
    "required_date" date,
    "specification" text,
    "status" text NOT NULL,
    "target_price_per_unit" numeric,
    "unit" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_material_items" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."message_drafts" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "approved_at" timestamp with time zone,
    "approved_by" uuid,
    "channel" text NOT NULL,
    "content" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "error_log" text,
    "external_message_id" text,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "project_id" uuid NOT NULL,
    "recipient" text NOT NULL,
    "sent_at" timestamp with time zone,
    "status" text NOT NULL,
    "subject" text,
    "supplier_id" uuid,
    "template_name" text,
    "template_params" jsonb,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_message_drafts" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."milestones" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "actual_end_date" date,
    "actual_start_date" date,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "description" text,
    "name" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "progress_percentage" numeric NOT NULL,
    "project_id" uuid NOT NULL,
    "sequence_order" integer NOT NULL,
    "status" text NOT NULL,
    "target_end_date" date,
    "target_start_date" date,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "weight_percentage" numeric NOT NULL,
    CONSTRAINT "PK_milestones" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."organization_members" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "organization_id" uuid NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "role" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "user_id" uuid NOT NULL,
    CONSTRAINT "PK_organization_members" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."organizations" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "document_cnpj" text,
    "name" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "slug" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_organizations" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."photo_analyses" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "detected_elements" jsonb NOT NULL,
    "detected_trades" jsonb NOT NULL,
    "error_message" text,
    "estimated_progress_delta" numeric NOT NULL,
    "milestone_detected" text,
    "model_confidence" numeric NOT NULL,
    "overall_milestone_progress" numeric NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "processed_at" timestamp with time zone,
    "quality_issues" jsonb NOT NULL,
    "raw_llm_response" text,
    "recommended_actions" jsonb NOT NULL,
    "safety_issues" jsonb NOT NULL,
    "site_photo_id" uuid NOT NULL,
    "status" text NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_photo_analyses" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."project_tasks" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "actual_hours" numeric NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "description" text,
    "duration_days" integer NOT NULL,
    "early_finish" date,
    "early_start" date,
    "estimated_hours" numeric NOT NULL,
    "is_critical" boolean NOT NULL,
    "late_finish" date,
    "late_start" date,
    "milestone_id" uuid NOT NULL,
    "name" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "predecessor_task_id" uuid,
    "status" text NOT NULL,
    "total_slack_days" integer NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_project_tasks" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."projects" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "address" text,
    "budget" numeric NOT NULL,
    "city" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "cub_regional_code" text,
    "currency" text NOT NULL,
    "description" text,
    "name" text NOT NULL,
    "organization_id" uuid NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "start_date" date,
    "state" text,
    "status" text NOT NULL,
    "target_completion_date" date,
    "total_area_m2" numeric,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_projects" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."site_photos" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "caption" text,
    "captured_latitude" numeric,
    "captured_longitude" numeric,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "milestone_id" uuid,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "project_id" uuid NOT NULL,
    "storage_path" text NOT NULL,
    "taken_at" timestamp with time zone NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "uploaded_by" uuid NOT NULL,
    CONSTRAINT "PK_site_photos" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."supplier_quotes" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "delivery_days" integer NOT NULL,
    "material_item_id" uuid NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "quoted_unit_price" numeric NOT NULL,
    "status" text NOT NULL,
    "supplier_id" uuid NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "valid_until" date,
    CONSTRAINT "PK_supplier_quotes" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."suppliers" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "category" text NOT NULL,
    "city" text,
    "client_key" text,
    "contact_name" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "details" jsonb,
    "document_cnpj" text,
    "email" text,
    "name" text NOT NULL,
    "notes" text,
    "organization_id" uuid,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "phone" text,
    "rating" numeric NOT NULL,
    "state" text,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_suppliers" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."trades" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "code" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "name" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "standard_hourly_rate" numeric NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "PK_trades" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "public"."user_data_documents" (
    "id" uuid DEFAULT gen_random_uuid() NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "key" text NOT NULL,
    "owner_user_id" uuid DEFAULT auth.uid(),
    "revision" uuid DEFAULT gen_random_uuid() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "value" text NOT NULL,
    CONSTRAINT "PK_user_data_documents" PRIMARY KEY ("id")
);
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "category" text;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "code" text;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "default_waste_factor" numeric;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "equipment_unit_cost" numeric;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "labor_productivity_hours_per_unit" numeric;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "labor_unit_cost" numeric;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "material_unit_cost" numeric;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "metadata" jsonb;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "price_list_id" uuid;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "unit" text;
ALTER TABLE "public"."baseline_price_items" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('category', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('default_waste_factor', ARRAY['numeric']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('equipment_unit_cost', ARRAY['numeric']::text[]),
      ('labor_productivity_hours_per_unit', ARRAY['numeric']::text[]),
      ('labor_unit_cost', ARRAY['numeric']::text[]),
      ('material_unit_cost', ARRAY['numeric']::text[]),
      ('metadata', ARRAY['jsonb']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('price_list_id', ARRAY['uuid']::text[]),
      ('unit', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'baseline_price_items'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'baseline_price_items', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."baseline_price_items"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."baseline_price_items" ADD CONSTRAINT "PK_baseline_price_items" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "index_type" text;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "is_official" boolean;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "organization_id" uuid;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "reference_month" text;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "region" text;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."baseline_price_lists" ADD COLUMN IF NOT EXISTS "version" text;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('index_type', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('is_official', ARRAY['bool']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('organization_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('reference_month', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('region', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('version', ARRAY['text', 'varchar', 'bpchar']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'baseline_price_lists'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'baseline_price_lists', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."baseline_price_lists"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."baseline_price_lists" ADD CONSTRAINT "PK_baseline_price_lists" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."catalog_material_links" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."catalog_material_links" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."catalog_material_links" ADD COLUMN IF NOT EXISTS "material_key" text;
ALTER TABLE "public"."catalog_material_links" ADD COLUMN IF NOT EXISTS "product_id" uuid;
ALTER TABLE "public"."catalog_material_links" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('material_key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('product_id', ARRAY['uuid']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'catalog_material_links'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'catalog_material_links', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."catalog_material_links"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."catalog_material_links" ADD CONSTRAINT "PK_catalog_material_links" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "context" jsonb;
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "dedupe_key" text;
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "type" text;
ALTER TABLE "public"."catalog_pendings" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('context', ARRAY['jsonb']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('dedupe_key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('type', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'catalog_pendings'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'catalog_pendings', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."catalog_pendings"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."catalog_pendings" ADD CONSTRAINT "PK_catalog_pendings" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "active" boolean;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "category" text;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "search_text" text;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "sinapi_code" text;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "unit" text;
ALTER TABLE "public"."catalog_products" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('active', ARRAY['bool']::text[]),
      ('category', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('search_text', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('sinapi_code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('unit', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'catalog_products'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'catalog_products', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."catalog_products"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."catalog_products" ADD CONSTRAINT "PK_catalog_products" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "decided_by" uuid;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "dedupe_key" text;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "material_key" text;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "payload" jsonb;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "type" text;
ALTER TABLE "public"."catalog_proposals" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('decided_by', ARRAY['uuid']::text[]),
      ('dedupe_key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('material_key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('payload', ARRAY['jsonb']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('type', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'catalog_proposals'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'catalog_proposals', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."catalog_proposals"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."catalog_proposals" ADD CONSTRAINT "PK_catalog_proposals" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "classification" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "code" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "price_origin" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "prices_by_uf" jsonb;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "reference_month" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "search_text" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "unit" text;
ALTER TABLE "public"."catalog_sinapi_prices" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('classification', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('price_origin', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('prices_by_uf', ARRAY['jsonb']::text[]),
      ('reference_month', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('search_text', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('unit', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'catalog_sinapi_prices'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'catalog_sinapi_prices', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."catalog_sinapi_prices"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."catalog_sinapi_prices" ADD CONSTRAINT "PK_catalog_sinapi_prices" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "allocated_date" date;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "crew_member_id" uuid;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "hours_planned" numeric;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "hours_worked" numeric;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "milestone_id" uuid;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "project_id" uuid;
ALTER TABLE "public"."crew_allocations" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('allocated_date', ARRAY['date']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('crew_member_id', ARRAY['uuid']::text[]),
      ('hours_planned', ARRAY['numeric']::text[]),
      ('hours_worked', ARRAY['numeric']::text[]),
      ('milestone_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('project_id', ARRAY['uuid']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'crew_allocations'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'crew_allocations', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."crew_allocations"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."crew_allocations" ADD CONSTRAINT "PK_crew_allocations" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "active" boolean;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "document_cpf" text;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "full_name" text;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "hourly_rate" numeric;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "medical_exam_valid_until" date;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "nr18_certified" boolean;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "nr35_certified" boolean;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "organization_id" uuid;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "trade_id" uuid;
ALTER TABLE "public"."crew_members" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('active', ARRAY['bool']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('document_cpf', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('full_name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('hourly_rate', ARRAY['numeric']::text[]),
      ('medical_exam_valid_until', ARRAY['date']::text[]),
      ('nr18_certified', ARRAY['bool']::text[]),
      ('nr35_certified', ARRAY['bool']::text[]),
      ('organization_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('phone', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('trade_id', ARRAY['uuid']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'crew_members'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'crew_members', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."crew_members"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."crew_members" ADD CONSTRAINT "PK_crew_members" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "content_hash" text;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "source_key" text;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "submitter_user_id" uuid;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."legacy_quarantines" ADD COLUMN IF NOT EXISTS "value" text;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('content_hash', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('source_key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('submitter_user_id', ARRAY['uuid']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('value', ARRAY['text', 'varchar', 'bpchar']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'legacy_quarantines'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'legacy_quarantines', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."legacy_quarantines"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."legacy_quarantines" ADD CONSTRAINT "PK_legacy_quarantines" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "average_unit_milliseconds" numeric;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "completed_units" integer;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "error_code" text;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "failed_units" integer;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "idempotency_hash" text;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "project_id" uuid;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "prompt_version" text;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "result_json" text;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "result_pending_review" boolean;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "started_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "total_units" integer;
ALTER TABLE "public"."material_extraction_jobs" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('average_unit_milliseconds', ARRAY['numeric']::text[]),
      ('completed_at', ARRAY['timestamptz']::text[]),
      ('completed_units', ARRAY['int4']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('error_code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('failed_units', ARRAY['int4']::text[]),
      ('idempotency_hash', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('project_id', ARRAY['uuid']::text[]),
      ('prompt_version', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('result_json', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('result_pending_review', ARRAY['bool']::text[]),
      ('started_at', ARRAY['timestamptz']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('total_units', ARRAY['int4']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'material_extraction_jobs'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'material_extraction_jobs', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."material_extraction_jobs"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."material_extraction_jobs" ADD CONSTRAINT "PK_material_extraction_jobs" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "attempts" integer;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "category" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "content_type" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "error_code" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "file_data" bytea;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "file_hash" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "file_ids_json" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "file_name" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "idempotency_hash" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "job_id" uuid;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "max_attempts" integer;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "next_attempt_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "result_json" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "session_id" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "started_at" timestamp with time zone;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "storage_reference" text;
ALTER TABLE "public"."material_extraction_units" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('attempts', ARRAY['int4']::text[]),
      ('category', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('completed_at', ARRAY['timestamptz']::text[]),
      ('content_type', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('error_code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('file_data', ARRAY['bytea']::text[]),
      ('file_hash', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('file_ids_json', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('file_name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('idempotency_hash', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('job_id', ARRAY['uuid']::text[]),
      ('max_attempts', ARRAY['int4']::text[]),
      ('next_attempt_at', ARRAY['timestamptz']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('result_json', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('session_id', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('started_at', ARRAY['timestamptz']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('storage_reference', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'material_extraction_units'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'material_extraction_units', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."material_extraction_units"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."material_extraction_units" ADD CONSTRAINT "PK_material_extraction_units" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "baseline_price_item_id" uuid;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "category" text;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "consumed_quantity" numeric;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "estimated_quantity" numeric;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "milestone_id" uuid;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "project_id" uuid;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "purchased_quantity" numeric;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "required_date" date;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "specification" text;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "target_price_per_unit" numeric;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "unit" text;
ALTER TABLE "public"."material_items" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('baseline_price_item_id', ARRAY['uuid']::text[]),
      ('category', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('consumed_quantity', ARRAY['numeric']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('estimated_quantity', ARRAY['numeric']::text[]),
      ('milestone_id', ARRAY['uuid']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('project_id', ARRAY['uuid']::text[]),
      ('purchased_quantity', ARRAY['numeric']::text[]),
      ('required_date', ARRAY['date']::text[]),
      ('specification', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('target_price_per_unit', ARRAY['numeric']::text[]),
      ('unit', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'material_items'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'material_items', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."material_items"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."material_items" ADD CONSTRAINT "PK_material_items" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "approved_by" uuid;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "channel" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "content" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "error_log" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "external_message_id" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "project_id" uuid;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "recipient" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "sent_at" timestamp with time zone;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "subject" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "supplier_id" uuid;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "template_name" text;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "template_params" jsonb;
ALTER TABLE "public"."message_drafts" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('approved_at', ARRAY['timestamptz']::text[]),
      ('approved_by', ARRAY['uuid']::text[]),
      ('channel', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('content', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('error_log', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('external_message_id', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('project_id', ARRAY['uuid']::text[]),
      ('recipient', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('sent_at', ARRAY['timestamptz']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('subject', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('supplier_id', ARRAY['uuid']::text[]),
      ('template_name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('template_params', ARRAY['jsonb']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'message_drafts'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'message_drafts', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."message_drafts"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."message_drafts" ADD CONSTRAINT "PK_message_drafts" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "actual_end_date" date;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "actual_start_date" date;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "progress_percentage" numeric;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "project_id" uuid;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "sequence_order" integer;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "target_end_date" date;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "target_start_date" date;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."milestones" ADD COLUMN IF NOT EXISTS "weight_percentage" numeric;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('actual_end_date', ARRAY['date']::text[]),
      ('actual_start_date', ARRAY['date']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('progress_percentage', ARRAY['numeric']::text[]),
      ('project_id', ARRAY['uuid']::text[]),
      ('sequence_order', ARRAY['int4']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('target_end_date', ARRAY['date']::text[]),
      ('target_start_date', ARRAY['date']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('weight_percentage', ARRAY['numeric']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'milestones'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'milestones', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."milestones"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."milestones" ADD CONSTRAINT "PK_milestones" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "organization_id" uuid;
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "role" text;
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."organization_members" ADD COLUMN IF NOT EXISTS "user_id" uuid;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('organization_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('role', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('user_id', ARRAY['uuid']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'organization_members'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'organization_members', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."organization_members"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."organization_members" ADD CONSTRAINT "PK_organization_members" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "document_cnpj" text;
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "slug" text;
ALTER TABLE "public"."organizations" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('document_cnpj', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('slug', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'organizations'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'organizations', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."organizations"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."organizations" ADD CONSTRAINT "PK_organizations" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "detected_elements" jsonb;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "detected_trades" jsonb;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "error_message" text;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "estimated_progress_delta" numeric;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "milestone_detected" text;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "model_confidence" numeric;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "overall_milestone_progress" numeric;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "processed_at" timestamp with time zone;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "quality_issues" jsonb;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "raw_llm_response" text;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "recommended_actions" jsonb;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "safety_issues" jsonb;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "site_photo_id" uuid;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."photo_analyses" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('detected_elements', ARRAY['jsonb']::text[]),
      ('detected_trades', ARRAY['jsonb']::text[]),
      ('error_message', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('estimated_progress_delta', ARRAY['numeric']::text[]),
      ('milestone_detected', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('model_confidence', ARRAY['numeric']::text[]),
      ('overall_milestone_progress', ARRAY['numeric']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('processed_at', ARRAY['timestamptz']::text[]),
      ('quality_issues', ARRAY['jsonb']::text[]),
      ('raw_llm_response', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('recommended_actions', ARRAY['jsonb']::text[]),
      ('safety_issues', ARRAY['jsonb']::text[]),
      ('site_photo_id', ARRAY['uuid']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'photo_analyses'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'photo_analyses', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."photo_analyses"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."photo_analyses" ADD CONSTRAINT "PK_photo_analyses" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "actual_hours" numeric;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "duration_days" integer;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "early_finish" date;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "early_start" date;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "estimated_hours" numeric;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "is_critical" boolean;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "late_finish" date;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "late_start" date;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "milestone_id" uuid;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "predecessor_task_id" uuid;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "total_slack_days" integer;
ALTER TABLE "public"."project_tasks" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('actual_hours', ARRAY['numeric']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('duration_days', ARRAY['int4']::text[]),
      ('early_finish', ARRAY['date']::text[]),
      ('early_start', ARRAY['date']::text[]),
      ('estimated_hours', ARRAY['numeric']::text[]),
      ('is_critical', ARRAY['bool']::text[]),
      ('late_finish', ARRAY['date']::text[]),
      ('late_start', ARRAY['date']::text[]),
      ('milestone_id', ARRAY['uuid']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('predecessor_task_id', ARRAY['uuid']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('total_slack_days', ARRAY['int4']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'project_tasks'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'project_tasks', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."project_tasks"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."project_tasks" ADD CONSTRAINT "PK_project_tasks" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "address" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "budget" numeric;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "city" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "cub_regional_code" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "currency" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "organization_id" uuid;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "start_date" date;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "state" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "target_completion_date" date;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "total_area_m2" numeric;
ALTER TABLE "public"."projects" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('address', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('budget', ARRAY['numeric']::text[]),
      ('city', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('cub_regional_code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('currency', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('description', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('organization_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('start_date', ARRAY['date']::text[]),
      ('state', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('target_completion_date', ARRAY['date']::text[]),
      ('total_area_m2', ARRAY['numeric']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'projects'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'projects', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."projects"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."projects" ADD CONSTRAINT "PK_projects" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "caption" text;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "captured_latitude" numeric;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "captured_longitude" numeric;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "milestone_id" uuid;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "project_id" uuid;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "storage_path" text;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "taken_at" timestamp with time zone;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."site_photos" ADD COLUMN IF NOT EXISTS "uploaded_by" uuid;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('caption', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('captured_latitude', ARRAY['numeric']::text[]),
      ('captured_longitude', ARRAY['numeric']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('milestone_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('project_id', ARRAY['uuid']::text[]),
      ('storage_path', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('taken_at', ARRAY['timestamptz']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('uploaded_by', ARRAY['uuid']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'site_photos'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'site_photos', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."site_photos"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."site_photos" ADD CONSTRAINT "PK_site_photos" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "delivery_days" integer;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "material_item_id" uuid;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "quoted_unit_price" numeric;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "status" text;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "supplier_id" uuid;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."supplier_quotes" ADD COLUMN IF NOT EXISTS "valid_until" date;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('delivery_days', ARRAY['int4']::text[]),
      ('material_item_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('quoted_unit_price', ARRAY['numeric']::text[]),
      ('status', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('supplier_id', ARRAY['uuid']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('valid_until', ARRAY['date']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'supplier_quotes'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'supplier_quotes', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."supplier_quotes"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."supplier_quotes" ADD CONSTRAINT "PK_supplier_quotes" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "category" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "city" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "client_key" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "contact_name" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "details" jsonb;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "document_cnpj" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "email" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "organization_id" uuid;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "phone" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "rating" numeric;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "state" text;
ALTER TABLE "public"."suppliers" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."suppliers" ALTER COLUMN organization_id DROP NOT NULL;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('category', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('city', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('client_key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('contact_name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('details', ARRAY['jsonb']::text[]),
      ('document_cnpj', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('email', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('notes', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('organization_id', ARRAY['uuid']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('phone', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('rating', ARRAY['numeric']::text[]),
      ('state', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'suppliers'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'suppliers', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."suppliers"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."suppliers" ADD CONSTRAINT "PK_suppliers" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "code" text;
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "name" text;
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "standard_hourly_rate" numeric;
ALTER TABLE "public"."trades" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('code', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('name', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('standard_hourly_rate', ARRAY['numeric']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'trades'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'trades', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."trades"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."trades" ADD CONSTRAINT "PK_trades" PRIMARY KEY ("id");
  END IF;
END $key$;
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "id" uuid DEFAULT gen_random_uuid();
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "key" text;
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "owner_user_id" uuid;
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "revision" uuid;
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
ALTER TABLE "public"."user_data_documents" ADD COLUMN IF NOT EXISTS "value" text;
DO $check$
DECLARE mismatch record;
BEGIN
  FOR mismatch IN
    SELECT actual.column_name, actual.udt_name
    FROM (VALUES
      ('id', ARRAY['uuid']::text[]),
      ('created_at', ARRAY['timestamptz']::text[]),
      ('key', ARRAY['text', 'varchar', 'bpchar']::text[]),
      ('owner_user_id', ARRAY['uuid']::text[]),
      ('revision', ARRAY['uuid']::text[]),
      ('updated_at', ARRAY['timestamptz']::text[]),
      ('value', ARRAY['text', 'varchar', 'bpchar']::text[])
    ) AS expected(column_name, allowed_types)
    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
    WHERE actual.table_schema = 'public' AND actual.table_name = 'user_data_documents'
      AND actual.udt_name <> ALL(expected.allowed_types)
  LOOP
    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
      'user_data_documents', mismatch.column_name, mismatch.udt_name;
  END LOOP;
END $check$;
DO $key$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."user_data_documents"'::regclass AND contype = 'p') THEN
    ALTER TABLE "public"."user_data_documents" ADD CONSTRAINT "PK_user_data_documents" PRIMARY KEY ("id");
  END IF;
END $key$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."baseline_price_items"'::regclass AND contype = 'f'
      AND confrelid = '"public"."baseline_price_lists"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."baseline_price_items"'::regclass AND attname = 'price_list_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."baseline_price_lists"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."baseline_price_items" ADD CONSTRAINT "FK_baseline_price_items_baseline_price_lists_price_list_id" FOREIGN KEY ("price_list_id")
      REFERENCES "public"."baseline_price_lists" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."baseline_price_items"'::regclass AND conname = 'baseline_price_items_owner_user_fk') THEN
    ALTER TABLE "public"."baseline_price_items" ADD CONSTRAINT "baseline_price_items_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_baseline_price_items_price_list_id" ON "public"."baseline_price_items" ("price_list_id");
CREATE INDEX IF NOT EXISTS "baseline_price_items_owner_idx" ON "public"."baseline_price_items" (owner_user_id);
ALTER TABLE "public"."baseline_price_items" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."baseline_price_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."baseline_price_items" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_items' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_items' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."baseline_price_items" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."baseline_price_items" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_items' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_items' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."baseline_price_items" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."baseline_price_items" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."baseline_price_items" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."baseline_price_lists"'::regclass AND contype = 'f'
      AND confrelid = '"public"."organizations"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."baseline_price_lists"'::regclass AND attname = 'organization_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."organizations"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."baseline_price_lists" ADD CONSTRAINT "FK_baseline_price_lists_organizations_organization_id" FOREIGN KEY ("organization_id")
      REFERENCES "public"."organizations" ("id") ON DELETE NO ACTION NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."baseline_price_lists"'::regclass AND conname = 'baseline_price_lists_owner_user_fk') THEN
    ALTER TABLE "public"."baseline_price_lists" ADD CONSTRAINT "baseline_price_lists_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_baseline_price_lists_organization_id" ON "public"."baseline_price_lists" ("organization_id");
CREATE INDEX IF NOT EXISTS "baseline_price_lists_owner_idx" ON "public"."baseline_price_lists" (owner_user_id);
ALTER TABLE "public"."baseline_price_lists" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."baseline_price_lists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."baseline_price_lists" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_lists' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_lists' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."baseline_price_lists" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."baseline_price_lists" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_lists' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'baseline_price_lists' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."baseline_price_lists" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."baseline_price_lists" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."baseline_price_lists" TO authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_catalog_material_links_material_key" ON "public"."catalog_material_links" ("material_key");
ALTER TABLE "public"."catalog_material_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."catalog_material_links" FORCE ROW LEVEL SECURITY;
DO $catalog$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "public"."catalog_material_links" FROM anon;
  END IF;
END $catalog$;
REVOKE ALL ON "public"."catalog_material_links" FROM public, authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_catalog_pendings_dedupe_key" ON "public"."catalog_pendings" ("dedupe_key");
ALTER TABLE "public"."catalog_pendings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."catalog_pendings" FORCE ROW LEVEL SECURITY;
DO $catalog$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "public"."catalog_pendings" FROM anon;
  END IF;
END $catalog$;
REVOKE ALL ON "public"."catalog_pendings" FROM public, authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_catalog_products_sinapi_code" ON "public"."catalog_products" ("sinapi_code");
ALTER TABLE "public"."catalog_products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."catalog_products" FORCE ROW LEVEL SECURITY;
DO $catalog$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "public"."catalog_products" FROM anon;
  END IF;
END $catalog$;
REVOKE ALL ON "public"."catalog_products" FROM public, authenticated;
DO $policy$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'catalog_products' AND policyname = 'catalog_read') THEN
    CREATE POLICY catalog_read ON "public"."catalog_products" FOR SELECT TO authenticated USING (true);
  END IF;
END $policy$;
GRANT SELECT ON "public"."catalog_products" TO authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_catalog_proposals_dedupe_key" ON "public"."catalog_proposals" ("dedupe_key");
ALTER TABLE "public"."catalog_proposals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."catalog_proposals" FORCE ROW LEVEL SECURITY;
DO $catalog$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "public"."catalog_proposals" FROM anon;
  END IF;
END $catalog$;
REVOKE ALL ON "public"."catalog_proposals" FROM public, authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_catalog_sinapi_prices_reference_month_code" ON "public"."catalog_sinapi_prices" ("reference_month", "code");
ALTER TABLE "public"."catalog_sinapi_prices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."catalog_sinapi_prices" FORCE ROW LEVEL SECURITY;
DO $catalog$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "public"."catalog_sinapi_prices" FROM anon;
  END IF;
END $catalog$;
REVOKE ALL ON "public"."catalog_sinapi_prices" FROM public, authenticated;
DO $policy$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'catalog_sinapi_prices' AND policyname = 'catalog_read') THEN
    CREATE POLICY catalog_read ON "public"."catalog_sinapi_prices" FOR SELECT TO authenticated USING (true);
  END IF;
END $policy$;
GRANT SELECT ON "public"."catalog_sinapi_prices" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."crew_allocations"'::regclass AND contype = 'f'
      AND confrelid = '"public"."crew_members"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."crew_allocations"'::regclass AND attname = 'crew_member_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."crew_members"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."crew_allocations" ADD CONSTRAINT "FK_crew_allocations_crew_members_crew_member_id" FOREIGN KEY ("crew_member_id")
      REFERENCES "public"."crew_members" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."crew_allocations"'::regclass AND contype = 'f'
      AND confrelid = '"public"."milestones"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."crew_allocations"'::regclass AND attname = 'milestone_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."milestones"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."crew_allocations" ADD CONSTRAINT "FK_crew_allocations_milestones_milestone_id" FOREIGN KEY ("milestone_id")
      REFERENCES "public"."milestones" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."crew_allocations"'::regclass AND contype = 'f'
      AND confrelid = '"public"."projects"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."crew_allocations"'::regclass AND attname = 'project_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."crew_allocations" ADD CONSTRAINT "FK_crew_allocations_projects_project_id" FOREIGN KEY ("project_id")
      REFERENCES "public"."projects" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."crew_allocations"'::regclass AND conname = 'crew_allocations_owner_user_fk') THEN
    ALTER TABLE "public"."crew_allocations" ADD CONSTRAINT "crew_allocations_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_crew_allocations_crew_member_id" ON "public"."crew_allocations" ("crew_member_id");
CREATE INDEX IF NOT EXISTS "IX_crew_allocations_milestone_id" ON "public"."crew_allocations" ("milestone_id");
CREATE INDEX IF NOT EXISTS "IX_crew_allocations_project_id" ON "public"."crew_allocations" ("project_id");
CREATE INDEX IF NOT EXISTS "crew_allocations_owner_idx" ON "public"."crew_allocations" (owner_user_id);
ALTER TABLE "public"."crew_allocations" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."crew_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."crew_allocations" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_allocations' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_allocations' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."crew_allocations" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."crew_allocations" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_allocations' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_allocations' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."crew_allocations" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."crew_allocations" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."crew_allocations" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."crew_members"'::regclass AND contype = 'f'
      AND confrelid = '"public"."organizations"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."crew_members"'::regclass AND attname = 'organization_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."organizations"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."crew_members" ADD CONSTRAINT "FK_crew_members_organizations_organization_id" FOREIGN KEY ("organization_id")
      REFERENCES "public"."organizations" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."crew_members"'::regclass AND contype = 'f'
      AND confrelid = '"public"."trades"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."crew_members"'::regclass AND attname = 'trade_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."trades"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."crew_members" ADD CONSTRAINT "FK_crew_members_trades_trade_id" FOREIGN KEY ("trade_id")
      REFERENCES "public"."trades" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."crew_members"'::regclass AND conname = 'crew_members_owner_user_fk') THEN
    ALTER TABLE "public"."crew_members" ADD CONSTRAINT "crew_members_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_crew_members_organization_id" ON "public"."crew_members" ("organization_id");
CREATE INDEX IF NOT EXISTS "IX_crew_members_trade_id" ON "public"."crew_members" ("trade_id");
CREATE INDEX IF NOT EXISTS "crew_members_owner_idx" ON "public"."crew_members" (owner_user_id);
ALTER TABLE "public"."crew_members" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."crew_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."crew_members" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_members' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_members' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."crew_members" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."crew_members" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_members' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crew_members' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."crew_members" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."crew_members" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."crew_members" TO authenticated;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."legacy_quarantines"'::regclass AND conname = 'legacy_quarantines_owner_user_fk') THEN
    ALTER TABLE "public"."legacy_quarantines" ADD CONSTRAINT "legacy_quarantines_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_legacy_quarantines_submitter_user_id_content_hash" ON "public"."legacy_quarantines" ("submitter_user_id", "content_hash");
CREATE INDEX IF NOT EXISTS "legacy_quarantines_owner_idx" ON "public"."legacy_quarantines" (owner_user_id);
ALTER TABLE "public"."legacy_quarantines" ALTER COLUMN owner_user_id SET DEFAULT NULL;
ALTER TABLE "public"."legacy_quarantines" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."legacy_quarantines" FORCE ROW LEVEL SECURITY;
DO $quarantine$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."legacy_quarantines"'::regclass AND conname = 'legacy_quarantines_ownerless') THEN
    ALTER TABLE "public"."legacy_quarantines" ADD CONSTRAINT legacy_quarantines_ownerless CHECK (owner_user_id IS NULL) NOT VALID;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'legacy_quarantines'
    AND policyname = 'quarantine_admin_only' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing quarantine policy is incompatible; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'legacy_quarantines' AND policyname = 'quarantine_admin_only') THEN
    CREATE POLICY quarantine_admin_only ON "public"."legacy_quarantines" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);
  ELSE
    ALTER POLICY quarantine_admin_only ON "public"."legacy_quarantines" TO public USING (false) WITH CHECK (false);
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "public"."legacy_quarantines" FROM anon;
  END IF;
END $quarantine$;
REVOKE ALL ON "public"."legacy_quarantines" FROM public, authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."material_extraction_jobs"'::regclass AND contype = 'f'
      AND confrelid = '"public"."projects"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_extraction_jobs"'::regclass AND attname = 'project_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."material_extraction_jobs" ADD CONSTRAINT "FK_material_extraction_jobs_projects_project_id" FOREIGN KEY ("project_id")
      REFERENCES "public"."projects" ("id") ON DELETE SET NULL NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."material_extraction_jobs"'::regclass AND conname = 'material_extraction_jobs_owner_user_fk') THEN
    ALTER TABLE "public"."material_extraction_jobs" ADD CONSTRAINT "material_extraction_jobs_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_material_extraction_jobs_owner_user_id_idempotency_hash" ON "public"."material_extraction_jobs" ("owner_user_id", "idempotency_hash");
CREATE INDEX IF NOT EXISTS "IX_material_extraction_jobs_owner_user_id_status_created_at" ON "public"."material_extraction_jobs" ("owner_user_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "IX_material_extraction_jobs_project_id" ON "public"."material_extraction_jobs" ("project_id");
CREATE INDEX IF NOT EXISTS "material_extraction_jobs_owner_idx" ON "public"."material_extraction_jobs" (owner_user_id);
ALTER TABLE "public"."material_extraction_jobs" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."material_extraction_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."material_extraction_jobs" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_jobs' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_jobs' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."material_extraction_jobs" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."material_extraction_jobs" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_jobs' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_jobs' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."material_extraction_jobs" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."material_extraction_jobs" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."material_extraction_jobs" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."material_extraction_units"'::regclass AND contype = 'f'
      AND confrelid = '"public"."material_extraction_jobs"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_extraction_units"'::regclass AND attname = 'job_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_extraction_jobs"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."material_extraction_units" ADD CONSTRAINT "FK_material_extraction_units_material_extraction_jobs_job_id" FOREIGN KEY ("job_id")
      REFERENCES "public"."material_extraction_jobs" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."material_extraction_units"'::regclass AND conname = 'material_extraction_units_owner_user_fk') THEN
    ALTER TABLE "public"."material_extraction_units" ADD CONSTRAINT "material_extraction_units_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_material_extraction_units_job_id" ON "public"."material_extraction_units" ("job_id");
CREATE UNIQUE INDEX IF NOT EXISTS "IX_material_extraction_units_owner_user_id_idempotency_hash" ON "public"."material_extraction_units" ("owner_user_id", "idempotency_hash");
CREATE INDEX IF NOT EXISTS "IX_material_extraction_units_status_next_attempt_at" ON "public"."material_extraction_units" ("status", "next_attempt_at");
CREATE INDEX IF NOT EXISTS "material_extraction_units_owner_idx" ON "public"."material_extraction_units" (owner_user_id);
ALTER TABLE "public"."material_extraction_units" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."material_extraction_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."material_extraction_units" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_units' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_units' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."material_extraction_units" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."material_extraction_units" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_units' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_extraction_units' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."material_extraction_units" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."material_extraction_units" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."material_extraction_units" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."material_items"'::regclass AND contype = 'f'
      AND confrelid = '"public"."baseline_price_items"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_items"'::regclass AND attname = 'baseline_price_item_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."baseline_price_items"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."material_items" ADD CONSTRAINT "FK_material_items_baseline_price_items_baseline_price_item_id" FOREIGN KEY ("baseline_price_item_id")
      REFERENCES "public"."baseline_price_items" ("id") ON DELETE NO ACTION NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."material_items"'::regclass AND contype = 'f'
      AND confrelid = '"public"."milestones"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_items"'::regclass AND attname = 'milestone_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."milestones"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."material_items" ADD CONSTRAINT "FK_material_items_milestones_milestone_id" FOREIGN KEY ("milestone_id")
      REFERENCES "public"."milestones" ("id") ON DELETE NO ACTION NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."material_items"'::regclass AND contype = 'f'
      AND confrelid = '"public"."projects"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_items"'::regclass AND attname = 'project_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."material_items" ADD CONSTRAINT "FK_material_items_projects_project_id" FOREIGN KEY ("project_id")
      REFERENCES "public"."projects" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."material_items"'::regclass AND conname = 'material_items_owner_user_fk') THEN
    ALTER TABLE "public"."material_items" ADD CONSTRAINT "material_items_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_material_items_baseline_price_item_id" ON "public"."material_items" ("baseline_price_item_id");
CREATE INDEX IF NOT EXISTS "IX_material_items_milestone_id" ON "public"."material_items" ("milestone_id");
CREATE INDEX IF NOT EXISTS "IX_material_items_project_id" ON "public"."material_items" ("project_id");
CREATE INDEX IF NOT EXISTS "material_items_owner_idx" ON "public"."material_items" (owner_user_id);
ALTER TABLE "public"."material_items" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."material_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."material_items" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_items' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_items' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."material_items" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."material_items" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_items' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'material_items' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."material_items" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."material_items" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."material_items" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."message_drafts"'::regclass AND contype = 'f'
      AND confrelid = '"public"."projects"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."message_drafts"'::regclass AND attname = 'project_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."message_drafts" ADD CONSTRAINT "FK_message_drafts_projects_project_id" FOREIGN KEY ("project_id")
      REFERENCES "public"."projects" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."message_drafts"'::regclass AND contype = 'f'
      AND confrelid = '"public"."suppliers"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."message_drafts"'::regclass AND attname = 'supplier_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."suppliers"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."message_drafts" ADD CONSTRAINT "FK_message_drafts_suppliers_supplier_id" FOREIGN KEY ("supplier_id")
      REFERENCES "public"."suppliers" ("id") ON DELETE NO ACTION NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."message_drafts"'::regclass AND conname = 'message_drafts_owner_user_fk') THEN
    ALTER TABLE "public"."message_drafts" ADD CONSTRAINT "message_drafts_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_message_drafts_project_id" ON "public"."message_drafts" ("project_id");
CREATE INDEX IF NOT EXISTS "IX_message_drafts_supplier_id" ON "public"."message_drafts" ("supplier_id");
CREATE INDEX IF NOT EXISTS "message_drafts_owner_idx" ON "public"."message_drafts" (owner_user_id);
ALTER TABLE "public"."message_drafts" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."message_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."message_drafts" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'message_drafts' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'message_drafts' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."message_drafts" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."message_drafts" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'message_drafts' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'message_drafts' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."message_drafts" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."message_drafts" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."message_drafts" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."milestones"'::regclass AND contype = 'f'
      AND confrelid = '"public"."projects"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."milestones"'::regclass AND attname = 'project_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."milestones" ADD CONSTRAINT "FK_milestones_projects_project_id" FOREIGN KEY ("project_id")
      REFERENCES "public"."projects" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."milestones"'::regclass AND conname = 'milestones_owner_user_fk') THEN
    ALTER TABLE "public"."milestones" ADD CONSTRAINT "milestones_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_milestones_project_id" ON "public"."milestones" ("project_id");
CREATE INDEX IF NOT EXISTS "milestones_owner_idx" ON "public"."milestones" (owner_user_id);
ALTER TABLE "public"."milestones" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."milestones" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."milestones" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."milestones" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."milestones" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'milestones' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."milestones" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."milestones" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."milestones" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."organization_members"'::regclass AND contype = 'f'
      AND confrelid = '"public"."organizations"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."organization_members"'::regclass AND attname = 'organization_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."organizations"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."organization_members" ADD CONSTRAINT "FK_organization_members_organizations_organization_id" FOREIGN KEY ("organization_id")
      REFERENCES "public"."organizations" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."organization_members"'::regclass AND conname = 'organization_members_owner_user_fk') THEN
    ALTER TABLE "public"."organization_members" ADD CONSTRAINT "organization_members_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_organization_members_organization_id" ON "public"."organization_members" ("organization_id");
CREATE INDEX IF NOT EXISTS "organization_members_owner_idx" ON "public"."organization_members" (owner_user_id);
ALTER TABLE "public"."organization_members" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."organization_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."organization_members" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organization_members' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organization_members' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."organization_members" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."organization_members" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organization_members' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organization_members' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."organization_members" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."organization_members" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."organization_members" TO authenticated;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."organizations"'::regclass AND conname = 'organizations_owner_user_fk') THEN
    ALTER TABLE "public"."organizations" ADD CONSTRAINT "organizations_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "organizations_owner_idx" ON "public"."organizations" (owner_user_id);
ALTER TABLE "public"."organizations" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."organizations" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."organizations" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."organizations" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."organizations" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."organizations" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."organizations" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."photo_analyses"'::regclass AND contype = 'f'
      AND confrelid = '"public"."site_photos"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."photo_analyses"'::regclass AND attname = 'site_photo_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."site_photos"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."photo_analyses" ADD CONSTRAINT "FK_photo_analyses_site_photos_site_photo_id" FOREIGN KEY ("site_photo_id")
      REFERENCES "public"."site_photos" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."photo_analyses"'::regclass AND conname = 'photo_analyses_owner_user_fk') THEN
    ALTER TABLE "public"."photo_analyses" ADD CONSTRAINT "photo_analyses_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_photo_analyses_site_photo_id" ON "public"."photo_analyses" ("site_photo_id");
CREATE INDEX IF NOT EXISTS "photo_analyses_owner_idx" ON "public"."photo_analyses" (owner_user_id);
ALTER TABLE "public"."photo_analyses" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."photo_analyses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."photo_analyses" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'photo_analyses' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'photo_analyses' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."photo_analyses" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."photo_analyses" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'photo_analyses' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'photo_analyses' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."photo_analyses" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."photo_analyses" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."photo_analyses" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."project_tasks"'::regclass AND contype = 'f'
      AND confrelid = '"public"."milestones"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."project_tasks"'::regclass AND attname = 'milestone_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."milestones"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."project_tasks" ADD CONSTRAINT "FK_project_tasks_milestones_milestone_id" FOREIGN KEY ("milestone_id")
      REFERENCES "public"."milestones" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."project_tasks"'::regclass AND conname = 'project_tasks_owner_user_fk') THEN
    ALTER TABLE "public"."project_tasks" ADD CONSTRAINT "project_tasks_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_project_tasks_milestone_id" ON "public"."project_tasks" ("milestone_id");
CREATE INDEX IF NOT EXISTS "project_tasks_owner_idx" ON "public"."project_tasks" (owner_user_id);
ALTER TABLE "public"."project_tasks" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."project_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."project_tasks" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'project_tasks' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'project_tasks' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."project_tasks" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."project_tasks" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'project_tasks' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'project_tasks' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."project_tasks" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."project_tasks" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."project_tasks" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."projects"'::regclass AND contype = 'f'
      AND confrelid = '"public"."organizations"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'organization_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."organizations"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."projects" ADD CONSTRAINT "FK_projects_organizations_organization_id" FOREIGN KEY ("organization_id")
      REFERENCES "public"."organizations" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."projects"'::regclass AND conname = 'projects_owner_user_fk') THEN
    ALTER TABLE "public"."projects" ADD CONSTRAINT "projects_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_projects_organization_id" ON "public"."projects" ("organization_id");
CREATE INDEX IF NOT EXISTS "projects_owner_idx" ON "public"."projects" (owner_user_id);
ALTER TABLE "public"."projects" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."projects" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."projects" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."projects" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'projects' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."projects" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."projects" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."projects" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."site_photos"'::regclass AND contype = 'f'
      AND confrelid = '"public"."milestones"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."site_photos"'::regclass AND attname = 'milestone_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."milestones"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."site_photos" ADD CONSTRAINT "FK_site_photos_milestones_milestone_id" FOREIGN KEY ("milestone_id")
      REFERENCES "public"."milestones" ("id") ON DELETE NO ACTION NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."site_photos"'::regclass AND contype = 'f'
      AND confrelid = '"public"."projects"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."site_photos"'::regclass AND attname = 'project_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."projects"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."site_photos" ADD CONSTRAINT "FK_site_photos_projects_project_id" FOREIGN KEY ("project_id")
      REFERENCES "public"."projects" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."site_photos"'::regclass AND conname = 'site_photos_owner_user_fk') THEN
    ALTER TABLE "public"."site_photos" ADD CONSTRAINT "site_photos_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_site_photos_milestone_id" ON "public"."site_photos" ("milestone_id");
CREATE INDEX IF NOT EXISTS "IX_site_photos_project_id" ON "public"."site_photos" ("project_id");
CREATE INDEX IF NOT EXISTS "site_photos_owner_idx" ON "public"."site_photos" (owner_user_id);
ALTER TABLE "public"."site_photos" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."site_photos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."site_photos" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_photos' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_photos' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."site_photos" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."site_photos" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_photos' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'site_photos' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."site_photos" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."site_photos" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."site_photos" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."supplier_quotes"'::regclass AND contype = 'f'
      AND confrelid = '"public"."material_items"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."supplier_quotes"'::regclass AND attname = 'material_item_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."material_items"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."supplier_quotes" ADD CONSTRAINT "FK_supplier_quotes_material_items_material_item_id" FOREIGN KEY ("material_item_id")
      REFERENCES "public"."material_items" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."supplier_quotes"'::regclass AND contype = 'f'
      AND confrelid = '"public"."suppliers"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."supplier_quotes"'::regclass AND attname = 'supplier_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."suppliers"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."supplier_quotes" ADD CONSTRAINT "FK_supplier_quotes_suppliers_supplier_id" FOREIGN KEY ("supplier_id")
      REFERENCES "public"."suppliers" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."supplier_quotes"'::regclass AND conname = 'supplier_quotes_owner_user_fk') THEN
    ALTER TABLE "public"."supplier_quotes" ADD CONSTRAINT "supplier_quotes_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_supplier_quotes_material_item_id" ON "public"."supplier_quotes" ("material_item_id");
CREATE INDEX IF NOT EXISTS "IX_supplier_quotes_supplier_id" ON "public"."supplier_quotes" ("supplier_id");
CREATE INDEX IF NOT EXISTS "supplier_quotes_owner_idx" ON "public"."supplier_quotes" (owner_user_id);
ALTER TABLE "public"."supplier_quotes" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."supplier_quotes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."supplier_quotes" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'supplier_quotes' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'supplier_quotes' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."supplier_quotes" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."supplier_quotes" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'supplier_quotes' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'supplier_quotes' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."supplier_quotes" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."supplier_quotes" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."supplier_quotes" TO authenticated;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"public"."suppliers"'::regclass AND contype = 'f'
      AND confrelid = '"public"."organizations"'::regclass
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."suppliers"'::regclass AND attname = 'organization_id')]::smallint[]
      AND confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = '"public"."organizations"'::regclass AND attname = 'id')]::smallint[]
  ) THEN
    ALTER TABLE "public"."suppliers" ADD CONSTRAINT "FK_suppliers_organizations_organization_id" FOREIGN KEY ("organization_id")
      REFERENCES "public"."organizations" ("id") ON DELETE CASCADE NOT VALID;
  END IF;
END $fk$;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."suppliers"'::regclass AND conname = 'suppliers_owner_user_fk') THEN
    ALTER TABLE "public"."suppliers" ADD CONSTRAINT "suppliers_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "IX_suppliers_organization_id" ON "public"."suppliers" ("organization_id");
CREATE UNIQUE INDEX IF NOT EXISTS "IX_suppliers_owner_user_id_client_key" ON "public"."suppliers" ("owner_user_id", "client_key");
CREATE INDEX IF NOT EXISTS "suppliers_owner_idx" ON "public"."suppliers" (owner_user_id);
ALTER TABLE "public"."suppliers" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."suppliers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."suppliers" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."suppliers" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."suppliers" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."suppliers" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."suppliers" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."suppliers" TO authenticated;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."trades"'::regclass AND conname = 'trades_owner_user_fk') THEN
    ALTER TABLE "public"."trades" ADD CONSTRAINT "trades_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE INDEX IF NOT EXISTS "trades_owner_idx" ON "public"."trades" (owner_user_id);
ALTER TABLE "public"."trades" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."trades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."trades" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trades' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trades' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."trades" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."trades" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trades' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'trades' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."trades" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."trades" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."trades" TO authenticated;
DO $owner$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"public"."user_data_documents"'::regclass AND conname = 'user_data_documents_owner_user_fk') THEN
    ALTER TABLE "public"."user_data_documents" ADD CONSTRAINT "user_data_documents_owner_user_fk"
      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
  END IF;
END $owner$;
CREATE UNIQUE INDEX IF NOT EXISTS "IX_user_data_documents_owner_user_id_key" ON "public"."user_data_documents" ("owner_user_id", "key");
CREATE INDEX IF NOT EXISTS "user_data_documents_owner_idx" ON "public"."user_data_documents" (owner_user_id);
ALTER TABLE "public"."user_data_documents" ALTER COLUMN owner_user_id SET DEFAULT auth.uid();
ALTER TABLE "public"."user_data_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."user_data_documents" FORCE ROW LEVEL SECURITY;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_data_documents' AND policyname = 'owner_only_restrictive' AND permissive <> 'RESTRICTIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_data_documents' AND policyname = 'owner_only_restrictive') THEN
    CREATE POLICY "owner_only_restrictive" ON "public"."user_data_documents" AS RESTRICTIVE FOR ALL TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_only_restrictive" ON "public"."user_data_documents" TO public
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
DO $policy$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_data_documents' AND policyname = 'owner_access' AND permissive <> 'PERMISSIVE') THEN
    RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_data_documents' AND policyname = 'owner_access') THEN
    CREATE POLICY "owner_access" ON "public"."user_data_documents" AS PERMISSIVE FOR ALL TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  ELSE
    ALTER POLICY "owner_access" ON "public"."user_data_documents" TO authenticated
      USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
  END IF;
END $policy$;
GRANT SELECT, INSERT, UPDATE, DELETE ON "public"."user_data_documents" TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
-- Supabase owns storage.*. Plain PostgreSQL test clusters may omit Storage.
DO $storage$
BEGIN
  IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
    RAISE NOTICE 'Supabase Storage schema absent: private files require real Supabase Storage.';
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'buildtrack-private' AND public IS TRUE) THEN
    RAISE EXCEPTION 'buildtrack-private already exists as public; administrator must review it. No bucket privacy was changed.';
  END IF;
  INSERT INTO storage.buckets(id, name, public)
    VALUES ('buildtrack-private', 'buildtrack-private', false) ON CONFLICT (id) DO NOTHING;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
    AND ((policyname = 'buildtrack_private_owner_guard' AND permissive <> 'RESTRICTIVE')
      OR (policyname = 'buildtrack_private_owner_access' AND permissive <> 'PERMISSIVE'))) THEN
    RAISE EXCEPTION 'Existing private Storage policy has incompatible mode; administrator must review it.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'buildtrack_private_owner_guard') THEN
    CREATE POLICY buildtrack_private_owner_guard ON storage.objects AS RESTRICTIVE FOR ALL TO public
      USING (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text)
      WITH CHECK (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text);
  ELSE
    ALTER POLICY buildtrack_private_owner_guard ON storage.objects TO public
      USING (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text)
      WITH CHECK (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'buildtrack_private_owner_access') THEN
    CREATE POLICY buildtrack_private_owner_access ON storage.objects AS PERMISSIVE FOR ALL TO authenticated
      USING (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text)
      WITH CHECK (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text);
  ELSE
    ALTER POLICY buildtrack_private_owner_access ON storage.objects TO authenticated
      USING (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text)
      WITH CHECK (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text);
  END IF;
END $storage$;
COMMIT;
