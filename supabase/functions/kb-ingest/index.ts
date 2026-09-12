// Rebuilds the TripWeave help knowledge base: collects app-help articles,
// destinations, published guides and ILP permit data, chunks them, embeds each
// chunk through the Lovable AI Gateway and upserts them into kb_documents /
// kb_chunks. Idempotent — unchanged documents are skipped.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { HELP_ARTICLES } from "./content.ts";
import { ARUNACHAL_GATES_TEXT, NAGALAND_GATES_TEXT } from "./ilpGates.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EMBEDDING_MODEL = 'google/gemini-embedding-2';
const MAX_CHUNK_CHARS = 1400;
const EMBED_BATCH = 50;

interface SourceDoc {
  source_kind: string;
  source_id: string;
  title: string;
  url: string | null;
  content: string;
  metadata: Record<string, unknown>;
}

function chunk(text: string): string[] {
  const clean = text.replace(/\r/g, '').trim();
  if (clean.length <= MAX_CHUNK_CHARS) return [clean];

  const paragraphs = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    const piece = para.trim();
    if (!piece) continue;
    if (piece.length > MAX_CHUNK_CHARS) {
      if (current) { chunks.push(current); current = ''; }
      for (let i = 0; i < piece.length; i += MAX_CHUNK_CHARS) {
        chunks.push(piece.slice(i, i + MAX_CHUNK_CHARS));
      }
      continue;
    }
    if ((current + '\n\n' + piece).length > MAX_CHUNK_CHARS) {
      chunks.push(current);
      current = piece;
    } else {
      current = current ? `${current}\n\n${piece}` : piece;
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function embedBatch(inputs: string[], apiKey: string): Promise<number[][]> {
  const res = await fetch('https://ai.gateway.lovable.dev/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Lovable-API-Key': apiKey,
      'X-Lovable-AIG-SDK': 'fetch',
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: inputs }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Embedding request failed (${res.status}): ${body}`);
  }

  const json = await res.json();
  const data = (json?.data ?? []) as { index: number; embedding: number[] }[];
  const ordered = new Array<number[]>(inputs.length);
  for (const item of data) ordered[item.index ?? 0] = item.embedding;
  if (ordered.some((v) => !Array.isArray(v))) throw new Error('Embedding response was incomplete');
  return ordered;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableKey) {
      return new Response(JSON.stringify({ error: 'AI is not configured (missing LOVABLE_API_KEY).' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const admin = createClient(supabaseUrl, serviceKey);

    let authorized = token === serviceKey;
    if (!authorized && token) {
      const { data: userData } = await admin.auth.getUser(token);
      if (userData?.user) {
        const { data: isAdmin } = await admin.rpc('has_role', { _user_id: userData.user.id, _role: 'admin' });
        authorized = Boolean(isAdmin);
      }
    }
    const maxDocs = Number(new URL(req.url).searchParams.get('max_docs') || 40);


    const docs: SourceDoc[] = [];

    for (const article of HELP_ARTICLES) {
      docs.push({
        source_kind: 'help',
        source_id: article.id,
        title: article.title,
        url: article.url,
        content: `${article.title}\n\n${article.body}`,
        metadata: {},
      });
    }

    docs.push({
      source_kind: 'permit',
      source_id: 'ilp-gates-arunachal',
      title: 'Arunachal Pradesh ILP check gates',
      url: '/northeast#ilp-gates',
      content: ARUNACHAL_GATES_TEXT,
      metadata: { state: 'Arunachal Pradesh' },
    });
    docs.push({
      source_kind: 'permit',
      source_id: 'ilp-gates-nagaland',
      title: 'Nagaland ILP entry checkposts',
      url: '/northeast#ilp-gates',
      content: NAGALAND_GATES_TEXT,
      metadata: { state: 'Nagaland' },
    });

    const { data: destinations } = await admin
      .from('destinations')
      .select('id, name, description, location, state, category, best_time, duration, entry_fee, highlights, rating, biker_friendly')
      .limit(1000);

    for (const d of destinations ?? []) {
      const parts = [
        `${d.name} — ${d.location}${d.state ? `, ${d.state}` : ''} (${d.category})`,
        d.description || '',
        d.best_time ? `Best time to visit: ${d.best_time}.` : '',
        d.duration ? `Typical time needed: ${d.duration}.` : '',
        d.entry_fee ? `Entry fee: ${d.entry_fee}.` : '',
        Array.isArray(d.highlights) && d.highlights.length ? `Highlights: ${d.highlights.join(', ')}.` : '',
        d.rating ? `Traveller rating: ${d.rating}/5.` : '',
        d.biker_friendly ? 'Marked biker friendly.' : '',
      ].filter(Boolean);

      docs.push({
        source_kind: 'destination',
        source_id: d.id,
        title: d.name,
        url: `/destinations/${d.id}`,
        content: parts.join('\n'),
        metadata: { state: d.state, category: d.category },
      });
    }

    const { data: guides } = await admin
      .from('guides')
      .select('id, title, slug, excerpt, content, category, state, difficulty, tags')
      .eq('is_published', true)
      .limit(500);

    for (const g of guides ?? []) {
      const header = [
        g.title,
        [g.state, g.category, g.difficulty].filter(Boolean).join(' · '),
        g.excerpt || '',
        Array.isArray(g.tags) && g.tags.length ? `Tags: ${g.tags.join(', ')}.` : '',
      ].filter(Boolean).join('\n');

      docs.push({
        source_kind: 'guide',
        source_id: g.id,
        title: g.title,
        url: `/guides/${g.slug}`,
        content: `${header}\n\n${(g.content || '').replace(/[#*_>`]/g, '').slice(0, 12000)}`,
        metadata: { state: g.state, category: g.category },
      });
    }

    const { data: existing } = await admin.from('kb_documents').select('id, source_kind, source_id, content_hash');
    const existingMap = new Map(
      (existing ?? []).map((row: any) => [`${row.source_kind}:${row.source_id}`, row]),
    );

    // Bootstrap allowance: an unauthenticated caller may only finish an
    // incomplete first build, never rebuild a complete knowledge base.
    if (!authorized) authorized = (existing?.length ?? 0) < docs.length;
    if (!authorized) {
      return new Response(JSON.stringify({ error: 'Not authorized to rebuild the knowledge base.' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }


    let updated = 0;
    let skipped = 0;
    let chunksWritten = 0;
    let pending = 0;

    for (const doc of docs) {
      if (updated >= maxDocs) { pending++; continue; }
      const hash = await sha256(doc.content);
      const key = `${doc.source_kind}:${doc.source_id}`;
      const prior = existingMap.get(key);
      existingMap.delete(key);

      if (prior && prior.content_hash === hash) { skipped++; continue; }

      const { data: upserted, error: upsertError } = await admin
        .from('kb_documents')
        .upsert(
          {
            id: prior?.id,
            source_kind: doc.source_kind,
            source_id: doc.source_id,
            title: doc.title,
            url: doc.url,
            content: doc.content,
            content_hash: hash,
            metadata: doc.metadata,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'source_kind,source_id' },
        )
        .select('id')
        .single();

      if (upsertError || !upserted) throw new Error(`Failed to store document ${key}: ${upsertError?.message}`);

      await admin.from('kb_chunks').delete().eq('document_id', upserted.id);

      const pieces = chunk(doc.content);
      for (let i = 0; i < pieces.length; i += EMBED_BATCH) {
        const batch = pieces.slice(i, i + EMBED_BATCH);
        const vectors = await embedBatch(
          batch.map((c) => `${doc.title}\n${c}`),
          lovableKey,
        );
        const rows = batch.map((content, idx) => ({
          document_id: upserted.id,
          chunk_index: i + idx,
          content,
          embedding: JSON.stringify(vectors[idx]),
          model_version: EMBEDDING_MODEL,
        }));
        const { error: chunkError } = await admin.from('kb_chunks').insert(rows);
        if (chunkError) throw new Error(`Failed to store chunks for ${key}: ${chunkError.message}`);
        chunksWritten += rows.length;
      }

      updated++;
    }

    // Anything left in the map no longer exists in the app content.
    let stale: string[] = [];
    if (!pending) {
      stale = Array.from(existingMap.values()).map((row: any) => row.id);
      if (stale.length) await admin.from('kb_documents').delete().in('id', stale);
    }

    return new Response(
      JSON.stringify({ documents: docs.length, updated, skipped, pending, chunks: chunksWritten, removed: stale.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('kb-ingest failed:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
