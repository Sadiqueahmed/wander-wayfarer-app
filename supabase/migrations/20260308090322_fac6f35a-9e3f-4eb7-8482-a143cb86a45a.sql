-- Trip diary entries (reflections per day)
CREATE TABLE public.trip_diary_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  day_number INTEGER NOT NULL DEFAULT 1,
  entry_date DATE,
  reflection TEXT,
  mood TEXT DEFAULT 'neutral',
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(trip_id, day_number)
);

-- Trip diary photos
CREATE TABLE public.trip_diary_photos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  diary_entry_id UUID NOT NULL REFERENCES public.trip_diary_entries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  image_url TEXT NOT NULL,
  caption TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.trip_diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_diary_photos ENABLE ROW LEVEL SECURITY;

-- RLS for diary entries
CREATE POLICY "Users can view their own diary entries"
  ON public.trip_diary_entries FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Published diary entries are viewable by everyone"
  ON public.trip_diary_entries FOR SELECT
  USING (is_published = true);

CREATE POLICY "Users can create their own diary entries"
  ON public.trip_diary_entries FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own diary entries"
  ON public.trip_diary_entries FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own diary entries"
  ON public.trip_diary_entries FOR DELETE
  USING (auth.uid() = user_id);

-- RLS for diary photos
CREATE POLICY "Users can view their own diary photos"
  ON public.trip_diary_photos FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Published diary photos are viewable"
  ON public.trip_diary_photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.trip_diary_entries
      WHERE trip_diary_entries.id = trip_diary_photos.diary_entry_id
      AND trip_diary_entries.is_published = true
    )
  );

CREATE POLICY "Users can upload diary photos"
  ON public.trip_diary_photos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their diary photos"
  ON public.trip_diary_photos FOR DELETE
  USING (auth.uid() = user_id);

-- Storage bucket for diary photos
INSERT INTO storage.buckets (id, name, public) VALUES ('trip-diary', 'trip-diary', true);

-- Storage policies for diary photos
CREATE POLICY "Users can upload diary images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'trip-diary' AND auth.uid() IS NOT NULL);

CREATE POLICY "Anyone can view diary images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'trip-diary');

CREATE POLICY "Users can delete own diary images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'trip-diary' AND auth.uid() IS NOT NULL);

-- Trigger for updated_at
CREATE TRIGGER update_trip_diary_entries_updated_at
  BEFORE UPDATE ON public.trip_diary_entries
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();