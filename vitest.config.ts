import { defineConfig } from "vitest/config";
import path from "path";

// Separate from vite.config.ts so tests don't load the PWA/React plugins.
export default defineConfig({
  define: { __APP_RELEASE__: '"test"', __BUILD_CONTEXT__: '"test"' },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "node",
    // CI has no .env: placeholders so modules that import the Supabase client load.
    // Tests never call Supabase.
    env: {
      VITE_SUPABASE_URL: "http://localhost:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: "test-anon-key",
    },
  },
});
