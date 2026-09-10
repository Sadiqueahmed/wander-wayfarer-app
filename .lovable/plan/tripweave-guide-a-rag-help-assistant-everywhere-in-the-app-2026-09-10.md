# TripWeave Guide — a RAG help assistant everywhere in the app

Yes, this is doable. A small floating helper button sits in the bottom-right corner of every page. Tap it and a chat panel slides up. It answers questions about how to use TripWeave, about destinations and guides, about permits, checkposts and road safety, and about the person's own saved trips — and it can take them straight to the right page.

## How it answers (the RAG part)

Instead of guessing, the assistant looks things up before replying:

1. A searchable knowledge library is built once and stored in the database.
2. When someone asks a question, the app finds the most relevant few passages by meaning (not just keywords).
3. Those passages are handed to the AI, which writes a short, practical answer and cites what it used.

What goes into the library:
- Written help articles covering every part of the app: planning a trip and picking start/end, the day-by-day itinerary, the AI itinerary and Co-Pilot, exporting to PDF/Word, saving and reopening trips, rentals and the Union Helper, the permit vault and ILP draft, ILP check gates, Road-Watch, SOS, community, guides, badges and profile.
- Live content from the app's own data: destinations (name, state, description, best time, tags) and published guides, plus the Arunachal and Nagaland ILP check-gate lists already in the code.
- The signed-in person's own trips are fetched at question time and passed in as context — not stored in the library.

## What the person sees

- A floating button on every page, with the app's own mark (not a generic sparkle icon).
- Suggested starter questions: "How do I plan a trip?", "Do I need an ILP for Tawang?", "How do I export my itinerary?", "Show me my saved trips".
- Answers stream in as they are written, with "Sources" chips underneath linking to the relevant page or guide.
- A "Take me there" button when the answer points at a page or section, which navigates in-app and closes the panel.
- Chat is fresh each visit — nothing stored, plus a Clear button.
- If it doesn't know, it says so and offers the closest page rather than inventing steps.

## Technical notes

- New tables `kb_documents` (title, source kind, url, content, metadata) and `kb_chunks` (document_id, content, embedding vector) using pgvector, with an IVFFlat index and a `match_kb_chunks(query_embedding, match_count, min_similarity)` security-definer RPC. Public read on chunks/documents for `anon` + `authenticated`; writes restricted to `service_role`. GRANTs written in the same migration as each table.
- Embeddings via the Lovable AI Gateway (`google/gemini-embedding-2`) inside a new edge function `kb-embed`, which chunks source text (~800 chars, 100 overlap), embeds and upserts. It is idempotent by content hash and can be re-run to refresh destinations/guides.
- New edge function `kb-ingest` seeds the static help articles (markdown kept in `supabase/functions/kb-ingest/content.ts`) and pulls destinations, guides and the ILP gate data, then calls the embed path.
- New edge function `assistant-chat`: embeds the question, calls `match_kb_chunks` (top 6), builds a grounded system prompt from the retrieved passages plus the caller's trips (read with the caller's JWT so RLS applies), and streams `openai/gpt-5.6-sol` over the gateway Responses API (`stream: true`, `store: false`, `reasoning: { effort: 'low' }`). A strict `navigate` function tool returns `{ path, label, reason }` so the UI can render the "Take me there" action. Gateway 402/403/429 surface as plain messages, no retry loops.
- Frontend: `src/lib/streamAssistant.ts` reusing the existing `sseToolStream.ts` parser, `src/components/assistant/AssistantWidget.tsx` (floating button + panel, markdown via `react-markdown`, source chips, navigate action via `useNavigate`), mounted once inside the router in `src/App.tsx` so it appears on every route. Mobile-safe sizing using the existing safe-area utilities; hidden on `/auth`.
- Verification: run the ingest function, confirm chunk counts, then drive the widget in the browser for an app-usage question, a permit question and a "my trips" question, checking sources and navigation.
