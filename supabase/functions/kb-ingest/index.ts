// Rebuilds the Ridgeloom help knowledge base: collects app-help articles,
// destinations, verified stays and other listings, published guides and ILP permit data, chunks them, embeds each
// chunk through the AI embeddings endpoint and upserts them into kb_documents /
// kb_chunks. Idempotent — unchanged documents are skipped.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { aiEmbed, embeddingModel, getAIKey, AI_KEY_MISSING_MESSAGE } from '../_shared/ai.ts';
import { HELP_ARTICLES } from "./content.ts";
import { ARUNACHAL_GATES_TEXT, NAGALAND_GATES_TEXT } from "./ilpGates.ts";

import { guarded } from "../_shared/guard.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

// Same labels and URL as src/types/stay.ts and listingPath() in src/lib/listings/stays.ts
// (Deno can't import src/). Keep them in step.
const LISTING_LABELS: Record<string, string> = {
  homestay: 'Homestay',
  camp: 'Campsite',
  guesthouse: 'Guesthouse',
  vehicle_rental: 'Bike & car rental',
  guide: 'Local guide',
  experience: 'Experience',
};
const STAY_LABELS: Record<string, string> = {
  homestay: 'family homestay',
  bamboo_hut: 'bamboo hut',
  treehouse: 'treehouse',
  cottage: 'cottage',
  floating_hut: 'floating hut',
  eco_camp: 'eco camp',
  farmstay: 'farmstay',
};
function listingPath(id: string, name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return `/stays/${slug ? `${slug}-` : ''}${id}`;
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

async function embedBatch(inputs: string[]): Promise<number[][]> {
  return aiEmbed(inputs);
}

serve(guarded({ fn: 'kb-ingest', auth: 'public' }, async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const aiKey = getAIKey();
    if (!aiKey) {
      return new Response(JSON.stringify({ error: AI_KEY_MISSING_MESSAGE }), {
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
    // Only the service key or an admin may (re)build: every run pays for embeddings.
    if (!authorized) {
      return new Response(JSON.stringify({ error: 'Not authorized to rebuild the knowledge base.' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
      url: '/permits#ilp-gates',
      content: ARUNACHAL_GATES_TEXT,
      metadata: { state: 'Arunachal Pradesh' },
    });
    docs.push({
      source_kind: 'permit',
      source_id: 'ilp-gates-nagaland',
      title: 'Nagaland ILP entry checkposts',
      url: '/permits#ilp-gates',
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
        url: `/explore/${d.id}`,
        content: parts.join('\n'),
        metadata: { state: d.state, category: d.category },
      });
    }

    // Verified listings only (stays, rentals, guides). No phone numbers: riders
    // reach hosts through the listing page.
    const { data: listings, error: listingsError } = await admin
      .from('stays')
      .select('id, name, village, state, listing_type, stay_type, description, price_min, price_max, has_bike_parking, has_hot_water, has_fireplace, network_reliability')
      .eq('status', 'verified')
      .limit(2000);
    if (listingsError) console.error('stays fetch failed:', listingsError.message);

    for (const l of listings ?? []) {
      const kind = LISTING_LABELS[l.listing_type] ?? 'Listing';
      const style = l.stay_type && STAY_LABELS[l.stay_type] ? ` (${STAY_LABELS[l.stay_type]})` : '';
      const price =
        l.price_min && l.price_max && l.price_max !== l.price_min
          ? `Price: ₹${l.price_min}–₹${l.price_max}.`
          : l.price_min || l.price_max
          ? `Price: from ₹${l.price_min || l.price_max}.`
          : '';
      const facts = [
        l.has_bike_parking ? 'bike parking' : '',
        l.has_hot_water ? 'hot water' : '',
        l.has_fireplace ? 'fireplace' : '',
      ].filter(Boolean);
      const parts = [
        `${l.name}: ${kind}${style} in ${l.village}, ${l.state}. Verified on Ridgeloom.`,
        l.description || '',
        price,
        facts.length ? `Has ${facts.join(', ')}.` : '',
        l.network_reliability && l.network_reliability !== 'unknown' ? `Phone network: ${l.network_reliability}.` : '',
      ].filter(Boolean);

      docs.push({
        source_kind: 'stay',
        source_id: l.id,
        title: l.name,
        url: listingPath(l.id, l.name),
        content: parts.join('\n'),
        metadata: { state: l.state, village: l.village, listing_type: l.listing_type },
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
        url: `/stories/${g.slug}`,
        content: `${header}\n\n${(g.content || '').replace(/[#*_>`]/g, '').slice(0, 12000)}`,
        metadata: { state: g.state, category: g.category },
      });
    }

    const { data: existing } = await admin.from('kb_documents').select('id, source_kind, source_id, content_hash');
    const existingMap = new Map(
      (existing ?? []).map((row: any) => [`${row.source_kind}:${row.source_id}`, row]),
    );


    let updated = 0;
    let skipped = 0;
    let chunksWritten = 0;
    let pending = 0;

    for (const doc of docs) {
      if (updated >= maxDocs) { pending++; continue; }
      // The model is part of the hash, so switching models re-embeds everything.
      const hash = await sha256(`${embeddingModel()}\n${doc.content}`);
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
        );
        const rows = batch.map((content, idx) => ({
          document_id: upserted.id,
          chunk_index: i + idx,
          content,
          embedding: JSON.stringify(vectors[idx]),
          model_version: embeddingModel(),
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
}));
