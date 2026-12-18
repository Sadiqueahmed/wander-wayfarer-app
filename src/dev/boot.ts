/**
 * Imported first in main.tsx, so it runs before the Supabase client is made
 * (the client keeps the fetch it finds). In a production build DEV is false,
 * this is dead code and the sample module is dropped (checked on build).
 */
import { installSampleCafes } from "./sampleCafes";

if (import.meta.env.DEV) installSampleCafes(import.meta.env.VITE_SUPABASE_URL);
