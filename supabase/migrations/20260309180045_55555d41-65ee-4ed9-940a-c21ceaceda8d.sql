
DROP POLICY IF EXISTS "Teachers can insert announcements" ON public.announcements;
DROP POLICY IF EXISTS "Teachers can delete announcements" ON public.announcements;
DROP POLICY IF EXISTS "Teachers can update announcements" ON public.announcements;

CREATE POLICY "Teachers and mods can insert announcements"
ON public.announcements FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Teachers and mods can delete announcements"
ON public.announcements FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Teachers and mods can update announcements"
ON public.announcements FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));
