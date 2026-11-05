-- ============ SOS push send log ============
-- Used only by the send-sos-push edge function (service role) to make sure
-- each SOS request triggers at most one push broadcast, and each user at most
-- one broadcast per 10 minutes. RLS is on with no policies, so regular users
-- can neither read nor write it.

CREATE TABLE public.sos_push_log (
  sos_id uuid PRIMARY KEY REFERENCES public.sos_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sos_push_log_user_sent_idx ON public.sos_push_log (user_id, sent_at DESC);

ALTER TABLE public.sos_push_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sos_push_log FROM anon, authenticated;
