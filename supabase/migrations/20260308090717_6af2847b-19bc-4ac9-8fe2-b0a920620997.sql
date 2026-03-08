-- Allow reading trip metadata when a published diary entry references it
CREATE POLICY "Trips with published diary entries are viewable"
  ON public.trips FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.trip_diary_entries
      WHERE trip_diary_entries.trip_id = trips.id
      AND trip_diary_entries.is_published = true
    )
  );