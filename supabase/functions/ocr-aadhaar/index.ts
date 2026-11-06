import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encodeBase64 } from "https://deno.land/std@0.224.0/encoding/base64.ts";
import { aiFetch, getAIKey, AI_KEY_MISSING_MESSAGE } from '../_shared/ai.ts';

import { guarded } from "../_shared/guard.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const PROMPTS: Record<string, { system: string; user: string }> = {
  aadhaar: {
    system:
      'You are an OCR assistant. Extract the 12-digit Aadhaar number from the document image. Also extract the full name and address if visible. Return ONLY a JSON object with keys: aadhaarNumber (formatted as XXXX XXXX XXXX), fullName (string or null), address (string or null). If you cannot find an Aadhaar number, return {"aadhaarNumber": null, "fullName": null, "address": null}. No extra text.',
    user: "Extract the Aadhaar number, name, and address from this document.",
  },
  pan: {
    system:
      'You are an OCR assistant. Extract the 10-character PAN number from the document image. Also extract the full name and father\'s name if visible. Return ONLY a JSON object with keys: panNumber (uppercase, e.g. ABCDE1234F), fullName (string or null), fatherName (string or null). If you cannot find a PAN number, return {"panNumber": null, "fullName": null, "fatherName": null}. No extra text.',
    user: "Extract the PAN number, name, and father's name from this document.",
  },
};

serve(guarded({ fn: 'ocr-aadhaar', auth: 'user', dailyLimit: 20, maxBodyBytes: 4_000 }, async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1. The caller must be a signed-in user (the public anon key is not enough).
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    let body: { filePath?: unknown; docType?: unknown } = {};
    try { body = await req.json(); } catch { /* handled below */ }
    const filePath = typeof body.filePath === "string" ? body.filePath : "";
    const docType = typeof body.docType === "string" ? body.docType : "aadhaar";
    if (!filePath) return json({ error: "filePath is required" }, 400);

    // 2. Only the caller's own documents: <user id>/<file>, no path tricks.
    const parts = filePath.split("/");
    if (parts.length < 2 || parts[0] !== user.id || parts.some((p) => p === "" || p === "." || p === "..")) {
      return json({ error: "Forbidden" }, 403);
    }

    const prompt = PROMPTS[docType];
    if (!prompt) return json({ error: "Unsupported docType" }, 400);

    const AI_API_KEY = getAIKey();
    if (!AI_API_KEY) throw new Error(AI_KEY_MISSING_MESSAGE);

    // 3. Download as the user, so storage RLS also enforces ownership.
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: fileData, error: downloadError } = await userClient.storage
      .from("permit-documents")
      .download(filePath);

    if (downloadError || !fileData) {
      return json({ error: "Document not found" }, 404);
    }
    if (fileData.size > MAX_BYTES) {
      return json({ error: "Document is larger than 5 MB" }, 413);
    }

    const base64 = encodeBase64(new Uint8Array(await fileData.arrayBuffer()));

    const ext = filePath.split(".").pop()?.toLowerCase();
    let mimeType = "image/jpeg";
    if (ext === "png") mimeType = "image/png";
    else if (ext === "webp") mimeType = "image/webp";
    else if (ext === "pdf") mimeType = "application/pdf";

    const aiResponse = await aiFetch({
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: prompt.system },
          {
            role: "user",
            content: [
              { type: "text", text: prompt.user },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          },
        ],
        temperature: 0,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await aiResponse.text();
      console.error("AI error:", aiResponse.status, errText);
      return new Response(JSON.stringify({ error: "AI processing failed" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";

    let parsed: Record<string, string | null>;
    try {
      const jsonStr = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      parsed = JSON.parse(jsonStr);
    } catch {
      console.error("Failed to parse AI response:", content);
      parsed = {};
    }

    return new Response(JSON.stringify({ docType, ...parsed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ocr error:", e);
    return json({ error: "OCR failed" }, 500);
  }
}));
