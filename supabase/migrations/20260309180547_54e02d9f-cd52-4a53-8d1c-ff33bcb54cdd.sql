
CREATE TABLE public.private_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  file_url text NOT NULL,
  file_name text NOT NULL,
  file_type text NOT NULL,
  file_size bigint,
  source_file_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.private_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own private files"
ON public.private_files FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own private files"
ON public.private_files FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own private files"
ON public.private_files FOR DELETE TO authenticated
USING (auth.uid() = user_id);
