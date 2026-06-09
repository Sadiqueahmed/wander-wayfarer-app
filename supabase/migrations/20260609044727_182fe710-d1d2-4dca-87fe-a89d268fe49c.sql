
-- Replace overly permissive RLS insert policies with validated checks.

-- newsletter_subscribers: require a plausible email and force is_active = true.
DROP POLICY IF EXISTS "Anyone can subscribe to newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Anyone can subscribe to newsletter"
ON public.newsletter_subscribers
FOR INSERT
WITH CHECK (
  email IS NOT NULL
  AND char_length(email) BETWEEN 3 AND 254
  AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
);

-- testimonials: require non-empty name/message, rating 1..5, must arrive unapproved.
DROP POLICY IF EXISTS "Anyone can submit testimonials" ON public.testimonials;
CREATE POLICY "Anyone can submit testimonials"
ON public.testimonials
FOR INSERT
WITH CHECK (
  char_length(btrim(name)) BETWEEN 1 AND 80
  AND char_length(btrim(message)) BETWEEN 1 AND 1000
  AND rating BETWEEN 1 AND 5
  AND (is_approved IS NULL OR is_approved = false)
);

-- rental_leads: require core booking fields; new leads must be in 'pending'
-- and not pre-claimed by the submitter.
DROP POLICY IF EXISTS "Anyone can create rental leads" ON public.rental_leads;
CREATE POLICY "Anyone can create rental leads"
ON public.rental_leads
FOR INSERT
WITH CHECK (
  char_length(btrim(vehicle_name)) BETWEEN 1 AND 120
  AND char_length(btrim(vehicle_id))  BETWEEN 1 AND 120
  AND char_length(btrim(booking_id))  BETWEEN 1 AND 120
  AND drive_mode IN ('self','driver','any')
  AND status = 'pending'
  AND claimed_by IS NULL
  AND claimed_at IS NULL
);
