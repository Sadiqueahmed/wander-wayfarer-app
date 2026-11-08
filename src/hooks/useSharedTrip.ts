import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { parseSharedTrip, type SharedTrip } from '@/lib/share/tripShare';

/** One shared trip by its slug (P4.5), or null when the link is wrong or sharing is off. */
export async function fetchSharedTrip(slug: string): Promise<SharedTrip | null> {
  const { data, error } = await supabase.rpc('get_shared_trip', { p_slug: slug });
  if (error) throw error;
  return parseSharedTrip(data);
}

export function useSharedTrip(slug: string | undefined) {
  return useQuery({
    queryKey: ['shared-trip', slug],
    queryFn: () => fetchSharedTrip(slug!),
    enabled: Boolean(slug),
    staleTime: 60_000,
    retry: 1,
  });
}
