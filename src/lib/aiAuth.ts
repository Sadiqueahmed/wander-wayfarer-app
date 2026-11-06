/**
 * Calling the paid (AI) edge functions. They need a real signed-in user; the
 * public anon key is rejected. Each user has a daily limit per feature.
 */
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const AI_SIGN_IN_MESSAGE = "Sign in to use AI features. It's free.";

export class AuthRequiredError extends Error {
  constructor() {
    super(AI_SIGN_IN_MESSAGE);
    this.name = "AuthRequiredError";
  }
}

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AuthRequiredError();
  return token;
}

/** Headers for a direct `fetch` to an edge function (streaming endpoints). */
export async function userFunctionHeaders(): Promise<Record<string, string>> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${await accessToken()}`,
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
}

/**
 * `supabase.functions.invoke` for user-only functions: fails fast for guests
 * and turns the function's JSON `{ error }` into the thrown message (e.g.
 * "Daily limit reached…") instead of supabase-js's generic non-2xx text.
 */
export async function invokeUserFunction<T = unknown>(name: string, body: unknown): Promise<T> {
  await accessToken();
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const res = error.context as Response;
      if (res.status === 401) throw new AuthRequiredError();
      try {
        const j = await res.json();
        if (typeof j?.error === "string") throw new Error(j.error);
      } catch (e) {
        if (e instanceof Error && e.message && !(e instanceof SyntaxError)) throw e;
      }
    }
    throw error;
  }
  return data as T;
}
