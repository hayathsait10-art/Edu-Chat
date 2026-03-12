
-- Add reply support to messages
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS parent_message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL;

-- Add pinned messages support
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false;

-- Add file_size to messages
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS file_size bigint;

-- Add file_size and download_count to archive_files
ALTER TABLE public.archive_files ADD COLUMN IF NOT EXISTS file_size bigint;
ALTER TABLE public.archive_files ADD COLUMN IF NOT EXISTS download_count integer NOT NULL DEFAULT 0;

-- Allow authenticated users to update download_count on archive_files
CREATE POLICY "Authenticated can update download count"
ON public.archive_files
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Allow teachers/mods to update messages (for pinning)
CREATE POLICY "Teachers and mods can update messages"
ON public.messages
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));
