import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { aiFetch, getAIKey, AI_KEY_MISSING_MESSAGE } from "../_shared/ai.ts";

import { guarded } from "../_shared/guard.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Translate edge function — now powered by Gemini (via the shared AI client)
 * instead of Google Cloud Translation API. This removes the dependency on
 * GOOGLE_MAPS_API_KEY entirely, allowing the Google Maps connector to be
 * fully disconnected from the project.
 *
 * Request body:
 *   { text: string, targetLang?: string }   (default targetLang = "en")
 *
 * Response:
 *   { translatedText: string, detectedSourceLanguage?: string }
 */
serve(guarded({ fn: 'translate', auth: 'user', dailyLimit: 100 }, async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const key = getAIKey();
    if (!key) {
      throw new Error(AI_KEY_MISSING_MESSAGE);
    }

    const { text, targetLang = "en" } = await req.json();
    if (!text || typeof text !== "string" || text.length > 5000) {
      return new Response(
        JSON.stringify({ error: "Invalid text (max 5000 chars)" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Language code → name map for better prompt clarity
    const langNames: Record<string, string> = {
      en: "English",
      hi: "Hindi",
      bn: "Bengali",
      as: "Assamese",
      mr: "Marathi",
      ta: "Tamil",
      te: "Telugu",
      kn: "Kannada",
      ml: "Malayalam",
      gu: "Gujarati",
      pa: "Punjabi",
      or: "Odia",
      ur: "Urdu",
      ne: "Nepali",
      bo: "Tibetan",
      mni: "Meitei / Manipuri",
      brx: "Bodo",
      sat: "Santali",
      ks: "Kashmiri",
      doi: "Dogri",
      sd: "Sindhi",
      kok: "Konkani",
      mai: "Maithili",
      fr: "French",
      de: "German",
      es: "Spanish",
      ja: "Japanese",
      ko: "Korean",
      zh: "Chinese",
    };

    // Only known codes: never put caller text into the prompt as the language.
    const targetName = typeof targetLang === "string" ? langNames[targetLang] : undefined;
    if (!targetName) {
      return new Response(
        JSON.stringify({ error: "Unsupported target language" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const res = await aiFetch({
      method: "POST",
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content: [
              "You are a precise translation engine.",
              `Translate the user's text into ${targetName} (${targetLang}).`,
              "Respond with a JSON object: { \"translatedText\": \"...\", \"detectedSourceLanguage\": \"<ISO-639 code>\" }.",
              "Return ONLY the JSON. No markdown, no explanation, no extra text.",
            ].join(" "),
          },
          { role: "user", content: text },
        ],
        temperature: 0,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("Gemini translate error:", res.status, body);
      throw new Error(`Translation model returned ${res.status}`);
    }

    const data = await res.json();
    const rawContent = data?.choices?.[0]?.message?.content ?? "";

    // Strip markdown code fences if Gemini wraps the JSON
    const jsonStr = rawContent
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsed: { translatedText?: string; detectedSourceLanguage?: string };
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      // Fallback: treat entire response as the translation
      parsed = { translatedText: rawContent.trim() };
    }

    return new Response(
      JSON.stringify({
        translatedText: parsed.translatedText ?? rawContent.trim(),
        detectedSourceLanguage: parsed.detectedSourceLanguage ?? null,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("Translate error:", msg);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
}));
