/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID?: string;
  readonly VITE_MAPBOX_TOKEN?: string;
  readonly VITE_MAP_TILES_URL?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_UMAMI_WEBSITE_ID?: string;
  readonly VITE_UMAMI_SRC?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Build id for crash reports: the git commit (set in vite.config.ts). */
declare const __APP_RELEASE__: string;
/** Netlify's build context (production, deploy-preview, branch-deploy) or "local". */
declare const __BUILD_CONTEXT__: string;
