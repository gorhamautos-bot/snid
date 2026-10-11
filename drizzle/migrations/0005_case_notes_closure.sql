ALTER TABLE public.case_status_history ADD COLUMN IF NOT EXISTS entry_type text NOT NULL DEFAULT 'status' CHECK (entry_type IN ('status','note','closure'));
ALTER TABLE public.criminal_records ADD COLUMN IF NOT EXISTS closed_at date;
ALTER TABLE public.criminal_records ADD COLUMN IF NOT EXISTS closure_reason text;