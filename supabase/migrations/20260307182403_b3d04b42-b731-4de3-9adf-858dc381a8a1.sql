DROP POLICY IF EXISTS "Teachers can manage roles" ON public.user_roles;

CREATE POLICY "Teachers and mods can manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role)
)
WITH CHECK (
  has_role(auth.uid(), 'teacher'::app_role) OR has_role(auth.uid(), 'moderator'::app_role)
);