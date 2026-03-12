
-- 1. Classrooms table
CREATE TABLE public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can view classrooms" ON public.classrooms FOR SELECT TO authenticated USING (true);

-- Seed classrooms
INSERT INTO public.classrooms (name) VALUES ('BCA I'), ('BCA II'), ('MCA II');

-- 2. Add classroom_id to messages
ALTER TABLE public.messages ADD COLUMN classroom_id uuid REFERENCES public.classrooms(id);

-- Set default classroom for existing messages
UPDATE public.messages SET classroom_id = (SELECT id FROM public.classrooms WHERE name = 'BCA I' LIMIT 1) WHERE classroom_id IS NULL;

-- 3. Add classroom_id to archives
ALTER TABLE public.archives ADD COLUMN classroom_id uuid REFERENCES public.classrooms(id);
ALTER TABLE public.archives DROP CONSTRAINT IF EXISTS archives_archive_date_key;
ALTER TABLE public.archives ADD CONSTRAINT archives_date_classroom_unique UNIQUE (archive_date, classroom_id);

-- 4. Add classroom_id to archive_files
ALTER TABLE public.archive_files ADD COLUMN classroom_id uuid REFERENCES public.classrooms(id);

-- 5. Announcements table
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid REFERENCES public.classrooms(id),
  user_id uuid NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  type text NOT NULL DEFAULT 'notice',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can view announcements" ON public.announcements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Teachers can insert announcements" ON public.announcements FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'teacher'));
CREATE POLICY "Teachers can update announcements" ON public.announcements FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'teacher'));
CREATE POLICY "Teachers can delete announcements" ON public.announcements FOR DELETE TO authenticated USING (has_role(auth.uid(), 'teacher'));

-- 6. Notifications table
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL,
  message text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own notifications" ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Anyone can insert notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (true);

-- 7. Add last_login to profiles
ALTER TABLE public.profiles ADD COLUMN last_login timestamptz DEFAULT now();

-- 8. Enable realtime for new tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
