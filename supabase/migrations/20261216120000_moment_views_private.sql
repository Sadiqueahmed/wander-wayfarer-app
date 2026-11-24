-- Moment views are private (R1.11).
-- Before: "Story views viewable by everyone" (USING (true)), so anyone could
-- read who watched whose moment. Now a view row is visible only to the person
-- who watched (for the grey ring) and to the moment's author (for "Seen by").

DROP POLICY IF EXISTS "Story views viewable by everyone" ON public.story_views;
DROP POLICY IF EXISTS "Viewers and authors can see story views" ON public.story_views;

CREATE POLICY "Viewers and authors can see story views"
  ON public.story_views FOR SELECT
  USING (
    auth.uid() = viewer_id
    OR EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.id = story_views.story_id AND s.user_id = auth.uid()
    )
  );
