-- ============ Admin moderation for community contributions ============
-- Admins (public.has_role(uid, 'admin')) can review and clean up what users
-- submit. Stays already have an admin policy (20261104120000_stays_hub.sql);
-- this adds the same for community pins and road reports.
-- Regular users' permissions are unchanged.

-- Community pins (waterfalls, chai stalls, …): visible to everyone already.
CREATE POLICY "Admins update pit stops" ON public.pit_stops
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete pit stops" ON public.pit_stops
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Road reports: public only sees active ones; admins see all and can hide
-- (is_active = false) or delete them.
CREATE POLICY "Admins view all road reports" ON public.road_reports
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update road reports" ON public.road_reports
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete road reports" ON public.road_reports
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
