
-- Create permit_documents storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('permit-documents', 'permit-documents', false);

-- RLS for permit-documents bucket
CREATE POLICY "Users can upload their own permit documents"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'permit-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can view their own permit documents"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'permit-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete their own permit documents"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'permit-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Create permit_status table
CREATE TABLE public.permit_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  state TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_applied',
  applied_date DATE,
  received_date DATE,
  expiry_date DATE,
  trip_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.permit_status ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own permit status"
ON public.permit_status FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own permit status"
ON public.permit_status FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own permit status"
ON public.permit_status FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own permit status"
ON public.permit_status FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Create permit_documents table to track uploaded files
CREATE TABLE public.permit_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  document_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.permit_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own documents"
ON public.permit_documents FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own documents"
ON public.permit_documents FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own documents"
ON public.permit_documents FOR DELETE TO authenticated
USING (auth.uid() = user_id);
