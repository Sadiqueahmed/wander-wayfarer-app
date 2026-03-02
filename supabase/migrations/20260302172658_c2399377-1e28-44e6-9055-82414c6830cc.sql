-- Create road_reports table for community-sourced road conditions
CREATE TABLE public.road_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  report_type TEXT NOT NULL CHECK (report_type IN ('landslide', 'road_closure', 'heavy_fog', 'construction', 'clear', 'caution')),
  route_name TEXT NOT NULL,
  location TEXT NOT NULL,
  description TEXT,
  severity TEXT NOT NULL DEFAULT 'moderate' CHECK (severity IN ('low', 'moderate', 'high', 'critical')),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  is_active BOOLEAN NOT NULL DEFAULT true,
  upvotes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '24 hours')
);

-- Enable RLS
ALTER TABLE public.road_reports ENABLE ROW LEVEL SECURITY;

-- Everyone can view active reports
CREATE POLICY "Active road reports are viewable by everyone"
  ON public.road_reports FOR SELECT
  USING (is_active = true);

-- Authenticated users can create reports
CREATE POLICY "Users can create road reports"
  ON public.road_reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own reports
CREATE POLICY "Users can update their own reports"
  ON public.road_reports FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can delete their own reports
CREATE POLICY "Users can delete their own reports"
  ON public.road_reports FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Add trigger for updated_at
CREATE TRIGGER update_road_reports_updated_at
  BEFORE UPDATE ON public.road_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Index for efficient querying
CREATE INDEX idx_road_reports_active ON public.road_reports (is_active, created_at DESC);
CREATE INDEX idx_road_reports_route ON public.road_reports (route_name, is_active);