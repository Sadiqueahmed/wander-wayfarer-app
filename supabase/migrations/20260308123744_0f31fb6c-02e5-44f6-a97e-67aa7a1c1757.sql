
-- SOS requests table
CREATE TABLE public.sos_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  sos_type TEXT NOT NULL DEFAULT 'breakdown',
  message TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  responder_id UUID,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.sos_requests ENABLE ROW LEVEL SECURITY;

-- Everyone can see active SOS requests
CREATE POLICY "Active SOS requests are viewable by everyone"
  ON public.sos_requests FOR SELECT
  USING (is_active = true);

-- Users can see their own (even resolved)
CREATE POLICY "Users can view their own SOS requests"
  ON public.sos_requests FOR SELECT
  USING (auth.uid() = user_id);

-- Authenticated users can create SOS
CREATE POLICY "Users can create SOS requests"
  ON public.sos_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own OR respond to others
CREATE POLICY "Users can update SOS requests"
  ON public.sos_requests FOR UPDATE
  USING (auth.uid() = user_id OR is_active = true);

-- Users can delete their own
CREATE POLICY "Users can delete their own SOS requests"
  ON public.sos_requests FOR DELETE
  USING (auth.uid() = user_id);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.sos_requests;
