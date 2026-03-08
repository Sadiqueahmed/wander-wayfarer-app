-- Create testimonials table
CREATE TABLE public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text,
  rating integer NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
  message text NOT NULL,
  trip_name text,
  avatar_url text,
  is_approved boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view approved testimonials
CREATE POLICY "Approved testimonials are viewable by everyone"
  ON public.testimonials
  FOR SELECT
  USING (is_approved = true);

-- Policy: Anyone can submit testimonials (no auth required)
CREATE POLICY "Anyone can submit testimonials"
  ON public.testimonials
  FOR INSERT
  WITH CHECK (true);

-- Add index for sorting by recent
CREATE INDEX idx_testimonials_created_at ON public.testimonials (created_at DESC);