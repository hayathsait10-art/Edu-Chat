
-- Drop and recreate the archive_files update policy to be more specific
DROP POLICY IF EXISTS "Authenticated can update download count" ON public.archive_files;

-- Create an RPC function to increment download count safely
CREATE OR REPLACE FUNCTION public.increment_download_count(file_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.archive_files SET download_count = download_count + 1 WHERE id = file_id;
$$;
