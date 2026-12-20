-- P0.5: the help-assistant knowledge base (kb_documents, kb_chunks,
-- match_kb_chunks). These were created on production by the old site builder but never
-- committed, so a fresh database build had no knowledge base and
-- assistant-chat answered without any retrieved context.
--
-- Mirrors the production schema exactly, so on production this is a no-op
-- apart from the hardening at the end. Only the service role (kb-ingest,
-- assistant-chat) touches these objects; nothing in the client reads them.

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;

-- ─── Tables ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.kb_documents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_kind  text NOT NULL,
  source_id    text,
  title        text NOT NULL,
  url          text,
  content      text NOT NULL,
  content_hash text NOT NULL,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kb_documents_source_kind_source_id_key UNIQUE (source_kind, source_id)
);

CREATE TABLE IF NOT EXISTS public.kb_chunks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   uuid NOT NULL REFERENCES public.kb_documents(id) ON DELETE CASCADE,
  chunk_index   integer NOT NULL DEFAULT 0,
  content       text NOT NULL,
  embedding     vector(3072) NOT NULL,
  model_version text NOT NULL DEFAULT 'google/gemini-embedding-2',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kb_chunks_document_id_idx ON public.kb_chunks (document_id);
-- HNSW caps plain vectors at 2000 dims, so index a halfvec(3072) cast.
CREATE INDEX IF NOT EXISTS kb_chunks_embedding_idx
  ON public.kb_chunks USING hnsw ((embedding::halfvec(3072)) halfvec_cosine_ops);

-- ─── Retrieval ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.match_kb_chunks(
  query_embedding vector,
  match_count integer DEFAULT 6,
  min_similarity double precision DEFAULT 0.2
)
RETURNS TABLE(chunk_id uuid, document_id uuid, title text, url text, source_kind text, content text, similarity double precision)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  select
    c.id,
    d.id,
    d.title,
    d.url,
    d.source_kind,
    c.content,
    1 - (c.embedding::halfvec(3072) <=> query_embedding::halfvec(3072)) as similarity
  from public.kb_chunks c
  join public.kb_documents d on d.id = c.document_id
  where 1 - (c.embedding::halfvec(3072) <=> query_embedding::halfvec(3072)) >= min_similarity
  order by c.embedding::halfvec(3072) <=> query_embedding::halfvec(3072)
  limit greatest(1, least(match_count, 20));
$$;

-- ─── Hardening: service role only ────────────────────────────────────────────
-- Production granted anon/authenticated full table privileges (RLS blocked
-- writes) and let anyone run vector searches through the RPC.
ALTER TABLE public.kb_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_chunks    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kb_documents readable by everyone" ON public.kb_documents;
DROP POLICY IF EXISTS "kb_chunks readable by everyone"    ON public.kb_chunks;

REVOKE ALL ON public.kb_documents FROM anon, authenticated;
REVOKE ALL ON public.kb_chunks    FROM anon, authenticated;
GRANT ALL ON public.kb_documents TO service_role;
GRANT ALL ON public.kb_chunks    TO service_role;

REVOKE EXECUTE ON FUNCTION public.match_kb_chunks(vector, integer, double precision) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.match_kb_chunks(vector, integer, double precision) TO service_role;
