-- ====================================================================
-- BuildTrack Migration 03: Site Photos & AI Vision Analyses
-- ====================================================================

-- Site Photos captured in the field
CREATE TABLE IF NOT EXISTS public.site_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
    uploaded_by UUID NOT NULL REFERENCES auth.users(id),
    storage_path TEXT NOT NULL,
    caption TEXT,
    taken_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    captured_latitude NUMERIC(10, 7),
    captured_longitude NUMERIC(10, 7),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- AI Vision Analyses (YOLO object detections + Qwen3-VL Multimodal evaluation)
CREATE TABLE IF NOT EXISTS public.photo_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_photo_id UUID NOT NULL REFERENCES public.site_photos(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    milestone_detected TEXT,
    estimated_progress_delta NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    overall_milestone_progress NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    detected_elements JSONB NOT NULL DEFAULT '[]'::jsonb, -- YOLO bounding boxes, classes, confidence
    detected_trades JSONB NOT NULL DEFAULT '[]'::jsonb,   -- Recognized trades active on site
    safety_issues JSONB NOT NULL DEFAULT '[]'::jsonb,     -- Missing PPE, scaffolding issues, fall hazards
    quality_issues JSONB NOT NULL DEFAULT '[]'::jsonb,    -- Structural defects, misalignment, honeycomb concrete
    recommended_actions JSONB NOT NULL DEFAULT '[]'::jsonb, -- Actionable next steps for site engineer
    model_confidence NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    raw_llm_response TEXT,
    error_message TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_site_photos_project ON public.site_photos(project_id);
CREATE INDEX IF NOT EXISTS idx_site_photos_milestone ON public.site_photos(milestone_id);
CREATE INDEX IF NOT EXISTS idx_site_photos_taken_at ON public.site_photos(taken_at DESC);
CREATE INDEX IF NOT EXISTS idx_photo_analyses_photo ON public.photo_analyses(site_photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_analyses_status ON public.photo_analyses(status);
