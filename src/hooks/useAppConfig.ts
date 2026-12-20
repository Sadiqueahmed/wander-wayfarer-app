/**
 * RR1: the app config, read once when the app opens and again when it comes
 * back to the screen (at most every 5 minutes). The last one is kept on the
 * phone so paused features stay paused offline; the update screen only acts
 * on a copy fetched this session, so a rider with no signal is never locked out.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { OPEN_CONFIG, parseAppConfig, type AppConfig, type Feature } from "@/lib/appConfig";

const CACHE_KEY = "tw-app-config";

interface Loaded {
  config: AppConfig;
  /** Fetched from the server this session (not the phone's copy). */
  fresh: boolean;
}

function cached(): Loaded | undefined {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? { config: parseAppConfig(JSON.parse(raw)), fresh: false } : undefined;
  } catch {
    return undefined;
  }
}

export function useAppConfig(): Loaded {
  const q = useQuery({
    queryKey: ["app-config"],
    queryFn: async (): Promise<Loaded> => {
      const { data, error } = await (supabase as any).from("app_config").select("min_android_build, update_note, flags").eq("id", 1).maybeSingle();
      if (error) throw error;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data ?? {}));
      } catch {
        // Storage full or blocked: the config still applies this session.
      }
      return { config: parseAppConfig(data), fresh: true };
    },
    initialData: cached,
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: true,
  });
  return q.data ?? { config: OPEN_CONFIG, fresh: false };
}

/** False only when the owner has paused this feature. */
export function useFeature(feature: Feature): boolean {
  return !useAppConfig().config.paused.includes(feature);
}
