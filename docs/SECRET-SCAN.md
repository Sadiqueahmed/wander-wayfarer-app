# Secret scan

Checked 2026-12-01 with gitleaks 8.30.1 over the whole git history (1,150 commits). It found 26 hits, which are **5 distinct values**. None is in the current code, and none is a server secret: no Supabase `service_role` key, Gemini key, Firebase service account or database password.

| # | What | Where in history | Still used? | Action |
|---|---|---|---|---|
| 1 | Supabase **anon** key (`role=anon`, this project) | `.env`, old `client.ts`, an old Android build bundle | Yes | **None.** It's public by design (it ships in every page), and RLS protects the data. |
| 2 | Google Maps browser key, `VITE_GOOGLE_MAPS_API_KEY` (ends `…8oE`) | `InteractiveMap.tsx`, `Campendium.tsx`, `PlanTrip.tsx`, `Northeast.tsx`, `config/googleMaps.ts`, `.env` (2025-09 to 2026-05) | No | **Owner: delete it in Google Cloud.** |
| 3 | Google Maps browser key, `VITE_GOOGLE_MAPS_API_KEY` (ends `…Bf8`) | `config/googleMaps.ts`, `.env`, an old builder notes file (commit `f754aee`, 2026-04) | No | **Owner: delete it in Google Cloud.** |
| 4 | Google Maps browser key, `VITE_GOOGLE_MAPS_API_KEY` (ends `…VSs`) | `.env` (2026-06 to 2026-08) | No | **Owner: delete it in Google Cloud.** |
| 5 | Google Maps browser key, the old builder's Maps connector key (ends `…Ko4`) | `.env` (2026-08) | No | **Owner: delete it in Google Cloud** (it may sit under a project the old site builder made). |
| 6 | Old Mapbox public token (`pk.…9Kg`) | `InteractiveMap.tsx`, `Campendium.tsx` (2025-08/09) | No, the live token is a different one | **Owner: delete it in Mapbox → Tokens** if it's still listed. |

The app no longer uses Google Maps at all, so deleting all four Google keys breaks nothing. **Careful:** the Gemini key (a Supabase function secret, never in git) is also an `AIza…` key and may be in the same Google Cloud project. Match the last three characters above before deleting, and leave every other key alone. Rewriting git history isn't worth it: the repo has been pushed and cloned, so removing the keys from history wouldn't take them back. Deleting the keys is what makes them useless.

## In CI

The `secrets` job in `.github/workflows/ci.yml` runs gitleaks over the whole history on every PR and push to `main`. `.gitleaksignore` lists the 26 old findings by `commit:file:rule:line` (never the secret), so the job fails only on new ones.

If it fails on a PR:

1. If it's a real secret, **rotate it first** (deleting the commit doesn't help once it's pushed), then remove it from the code.
2. If it's a false positive or a public key (such as the Supabase anon key in a build file), add the fingerprint from the job log to `.gitleaksignore`, with a comment saying why.

Run it locally: `brew install gitleaks`, then `gitleaks git . --redact`.
