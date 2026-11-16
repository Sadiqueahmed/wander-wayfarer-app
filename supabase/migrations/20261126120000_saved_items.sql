-- Saved stays and places (P5.8 follow-up): a person's own shortlist, shown in
-- /me → Saved. One table for both kinds; item_id is text so it fits stay uuids
-- and place ids alike. Only the owner can see or change their saves.

CREATE TABLE IF NOT EXISTS public.saved_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('stay', 'place')),
  item_id text NOT NULL CHECK (length(item_id) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, item_id)
);

CREATE INDEX IF NOT EXISTS saved_items_user_created_idx ON public.saved_items (user_id, created_at DESC);

ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.saved_items FROM anon, authenticated;
GRANT SELECT, DELETE ON public.saved_items TO authenticated;
GRANT INSERT (user_id, kind, item_id) ON public.saved_items TO authenticated;

DROP POLICY IF EXISTS "saved_items: owner reads" ON public.saved_items;
CREATE POLICY "saved_items: owner reads" ON public.saved_items
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "saved_items: owner adds" ON public.saved_items;
CREATE POLICY "saved_items: owner adds" ON public.saved_items
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "saved_items: owner removes" ON public.saved_items;
CREATE POLICY "saved_items: owner removes" ON public.saved_items
  FOR DELETE TO authenticated USING (user_id = auth.uid());
