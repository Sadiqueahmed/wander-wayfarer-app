# Database backups

Checked 2026-11-23: **Supabase keeps no restorable backups for this project** (`supabase backups list` returns an empty list, and point-in-time recovery is off). If the database were lost or wrongly deleted, there was nothing to restore from.

So we take our own copy: `.github/workflows/backup.yml` runs **every night at 03:00 India time**. It dumps the roles, schema and all data (including sign-in accounts), encrypts it with a passphrase, and keeps it as a GitHub Actions artifact for **14 days**.

## What's covered

- **Covered:** every table, including riders' accounts (`auth.users`), trips, community posts, stays, festivals, and the list of stored files (`storage.objects`).
- **Not covered:** the files themselves (photos in Supabase Storage buckets), edge function secrets, and dashboard settings (Auth URLs, providers). The secrets are listed in `docs/SERVICES.md`. Photos you added are also on your own computer or Wikimedia Commons.

## One-time setup (you)

1. **Get the connection string.** Supabase dashboard → **Connect** (top bar) → **Session pooler** → copy the URI. It looks like `postgresql://postgres.kdzydvomvwttkegnpyhb:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`. Put the database password in place of `[YOUR-PASSWORD]`.
   - If you don't know the password: Project Settings → Database → **Reset database password**. This doesn't affect the website or the app; they use API keys, not this password.
2. **Pick a passphrase** (a long one). Save it in your password manager. **Without it the backups can't be opened**, and GitHub can't show it to you again.
3. **Add both as secrets:** GitHub → the repo → Settings → Secrets and variables → Actions → **New repository secret**:
   - `SUPABASE_DB_URL`: the connection string from step 1
   - `BACKUP_PASSPHRASE`: the passphrase from step 2
4. **Run it once now:** GitHub → Actions → **Database backup** → **Run workflow**. It should go green in a few minutes, and the log should show "Includes sign-in accounts (auth.users): 1".

If a nightly run fails, GitHub emails you.

## Restoring (rare; do it with help)

1. Download the newest artifact: GitHub → Actions → Database backup → the latest green run → Artifacts. Unzip it to get `ridgeloom-db-YYYY-MM-DD.tar.gz.gpg`.
2. Decrypt and unpack (it asks for the passphrase):
   ```
   gpg -d ridgeloom-db-YYYY-MM-DD.tar.gz.gpg | tar -xz
   ```
   This gives `dump/roles.sql`, `dump/schema.sql` and `dump/data.sql`.
3. Restore into a **new** Supabase project first, never straight over production. Use its Session pooler URI:
   ```
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file dump/roles.sql --file dump/schema.sql \
     --command 'SET session_replication_role = replica' \
     --file dump/data.sql \
     --dbname "<new project's connection string>"
   ```
   (Supabase's guide: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
4. Check the data, then point the website and app at the new project (`VITE_SUPABASE_URL` and keys in Netlify and `.env`, edge function secrets, Auth settings), or copy back only the rows that were lost.

## Later

When Ridgeloom has real traffic (around M2), switch to the **Supabase Pro plan** ($25 a month). It includes daily backups kept for 7 days and one-click restore. Keep this nightly copy as a second backup anyway: it lives outside Supabase.
