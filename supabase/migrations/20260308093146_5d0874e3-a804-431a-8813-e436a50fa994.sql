
-- Make the insert policy more restrictive - only allow inserting notifications for oneself
-- The trigger runs as SECURITY DEFINER so it bypasses RLS
DROP POLICY "System can insert notifications" ON public.notifications;

CREATE POLICY "Users can insert own notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
