
-- Create chat_records table to store daily chat text files
CREATE TABLE public.chat_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_date date NOT NULL,
  classroom_id uuid REFERENCES public.classrooms(id),
  file_url text NOT NULL,
  file_name text NOT NULL,
  message_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(record_date, classroom_id)
);

-- Enable RLS
ALTER TABLE public.chat_records ENABLE ROW LEVEL SECURITY;

-- Only moderators and teachers can view chat records
CREATE POLICY "Mods and teachers can view chat records"
ON public.chat_records FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- Service role inserts (from edge function)
CREATE POLICY "Service can insert chat records"
ON public.chat_records FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

-- Create storage bucket for chat record text files
INSERT INTO storage.buckets (id, name, public) VALUES ('chat-records', 'chat-records', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read on chat-records bucket
CREATE POLICY "Public read chat records files"
ON storage.objects FOR SELECT
USING (bucket_id = 'chat-records');

-- Allow authenticated to upload chat records
CREATE POLICY "Authenticated can upload chat records"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-records');
