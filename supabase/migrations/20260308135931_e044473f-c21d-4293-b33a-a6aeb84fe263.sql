
CREATE TABLE public.sos_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid NOT NULL REFERENCES public.sos_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sos_chat_messages ENABLE ROW LEVEL SECURITY;

-- Anyone involved in the SOS (requester or responder) or any authenticated user viewing active SOS can read
CREATE POLICY "SOS chat viewable by participants"
  ON public.sos_chat_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sos_requests sr
      WHERE sr.id = sos_chat_messages.sos_id
        AND (sr.user_id = auth.uid() OR sr.responder_id = auth.uid() OR sr.is_active = true)
    )
  );

CREATE POLICY "Authenticated users can send SOS chat"
  ON public.sos_chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.sos_requests sr
      WHERE sr.id = sos_chat_messages.sos_id
        AND sr.is_active = true
    )
  );

CREATE POLICY "Users can delete own SOS messages"
  ON public.sos_chat_messages FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.sos_chat_messages;
