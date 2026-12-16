-- Schedules the opportunities + courses ingest pipelines now that they run
-- as Supabase Edge Functions (supabase/functions/ingest-opportunities,
-- supabase/functions/ingest-courses) instead of the Next.js
-- /api/cron/ingest-opportunities and /api/cron/ingest-courses routes that
-- vercel.json used to trigger. The static-export migration deleted those
-- Next.js routes (and will delete vercel.json), which silently stopped
-- both daily ingests — nothing was left calling either Edge Function on a
-- schedule. This migration restores that schedule by calling them directly
-- over HTTP via pg_net, the same way trigger_send_push_notification()
-- already calls the send-push Edge Function (see
-- 20261111133000_harden_push_notification_delivery.sql) — Vault-stored
-- secrets, no service-role key over the wire.
--
-- Required one-time setup (run in the SQL editor or via
-- Supabase:apply_migration's companion secret-setting step — these are
-- secrets, so they are NOT in this file or git history):
--
--   select vault.create_secret('https://<project-ref>.supabase.co', 'push_supabase_url');
--     -- skip this line if push_supabase_url already exists (it does, per
--     -- the push-notification migration above — both features share it).
--   select vault.create_secret('<the same value set for INGEST_SECRET on
--     the ingest-opportunities/ingest-courses Edge Functions>', 'ingest_trigger_secret');
--
-- pg_cron and pg_net are already enabled on this project (used by the
-- existing skill-streak / getting-started / push-notification jobs).
--
-- Times: 05:00 UTC (opportunities) and 05:15 UTC (courses) — the same
-- times vercel.json used, kept for continuity. Clear of the 07:00/07:15
-- opportunity-match digest jobs and the 22:30 streak-risk job.

create or replace function public.trigger_ingest_opportunities()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  supabase_url text;
  trigger_secret text;
begin
  select decrypted_secret into supabase_url
  from vault.decrypted_secrets
  where name = 'push_supabase_url'
  limit 1;

  select decrypted_secret into trigger_secret
  from vault.decrypted_secrets
  where name = 'ingest_trigger_secret'
  limit 1;

  if supabase_url is null or trigger_secret is null then
    -- secrets not configured yet; skip silently rather than erroring the
    -- cron run, same convention as trigger_send_push_notification().
    return;
  end if;

  perform net.http_post(
    url := supabase_url || '/functions/v1/ingest-opportunities',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ingest-secret', trigger_secret
    ),
    body := '{}'::jsonb
  );
end;
$$;

revoke all on function public.trigger_ingest_opportunities() from public;

create or replace function public.trigger_ingest_courses()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  supabase_url text;
  trigger_secret text;
begin
  select decrypted_secret into supabase_url
  from vault.decrypted_secrets
  where name = 'push_supabase_url'
  limit 1;

  select decrypted_secret into trigger_secret
  from vault.decrypted_secrets
  where name = 'ingest_trigger_secret'
  limit 1;

  if supabase_url is null or trigger_secret is null then
    return;
  end if;

  -- No ?phase= query param — same as the old
  -- /api/cron/ingest-courses route, this runs the metadata phase
  -- followed by one extraction batch (see ingest-courses/index.ts).
  perform net.http_post(
    url := supabase_url || '/functions/v1/ingest-courses',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ingest-secret', trigger_secret
    ),
    body := '{}'::jsonb
  );
end;
$$;

revoke all on function public.trigger_ingest_courses() from public;

select
  cron.schedule(
    'ingest-opportunities',
    '0 5 * * *',
    $$ select public.trigger_ingest_opportunities(); $$
  );

select
  cron.schedule(
    'ingest-courses',
    '15 5 * * *',
    $$ select public.trigger_ingest_courses(); $$
  );
