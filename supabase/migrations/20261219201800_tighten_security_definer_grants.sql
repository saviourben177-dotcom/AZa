-- Batch 6, step 1: tighten SECURITY DEFINER function grants to the
-- minimum actually needed.
--
-- Reviewed every SECURITY DEFINER function defined anywhere in this
-- repo's migration history, plus the public_profiles view. Functions
-- whose return type is `trigger` are excluded from this review: Postgres
-- will not let you call a trigger function directly via SQL/RPC ("trigger
-- functions can only be called as triggers"), so their default PUBLIC
-- execute grant carries no exploitable risk and is left untouched.
--
-- Of the remaining, directly RPC-callable SECURITY DEFINER functions,
-- these already have correct, minimal grants from earlier migrations and
-- need no change here: bump_skill_path_streak, claim_push_token,
-- is_profile_public, log_admin_action, release_push_token,
-- notify_followers_of_post, send_come_back_reminders,
-- send_opportunity_match_notifications, trigger_ingest_courses,
-- trigger_ingest_opportunities.
--
-- public_profiles (the view) already grants select to authenticated/anon
-- by design — its own comment says so, it exposes only id/full_name/
-- avatar_url, and that's already the minimum needed for its purpose
-- (showing idea authors etc. app-wide). Reviewed, no change needed.
--
-- VERIFIED AGAINST THE LIVE DATABASE BEFORE APPLYING (2026-12-20): of the
-- six functions originally targeted by this migration, three —
-- complete_skill_checkpoint, enroll_in_skill_path, and
-- send_skill_streak_risk_notifications — do not exist in the live
-- `public` schema at all, despite the migration that was supposed to
-- create the first two (20261025182828_skills_paths_feature) being
-- recorded as applied in supabase_migrations.schema_migrations. That is
-- a separate, pre-existing ledger/reality mismatch (the whole "Skills
-- Paths" feature was never actually deployed to this database, migration
-- history notwithstanding) and is tracked as its own issue, not fixed
-- here. Running REVOKE/GRANT against functions that don't exist would
-- abort this migration outright, so those three blocks are removed below.
-- The remaining three functions were confirmed live, with the default
-- PUBLIC/anon/authenticated EXECUTE grant this migration assumes, and
-- their only real callers were confirmed to be internal (trigger
-- functions or pg_cron, both of which run as the function owner
-- regardless of grants on the function itself — not via PostgREST), so
-- revoking public access to them is safe.

-- 1) bump_core_streak(uuid, text) — takes p_user_id directly from the
--    caller with NO auth.uid() check in the function body (confirmed by
--    reading the source in 20261031120400_core_loop_streak.sql). It is
--    meant to be called only internally, from the four
--    notify_core_streak_* trigger functions in that same file — never
--    directly by a client. This is the exact same bug class already
--    fixed for bump_skill_path_streak in
--    20261025222340_lock_down_bump_skill_path_streak_execute.sql: as
--    shipped, any authenticated (or anon) caller could invoke
--    /rest/v1/rpc/bump_core_streak with an arbitrary p_user_id and
--    overwrite another user's streak counters. Revoking EXECUTE removes
--    the direct RPC path; the trigger functions can still call it
--    because a SECURITY DEFINER function runs as its owner regardless of
--    the grants on the function itself.
--    Confirmed live with exactly this default-everyone grant, and its
--    only callers are the 4 notify_core_streak_* triggers (internal,
--    not via PostgREST) — safe to revoke.
revoke execute on function public.bump_core_streak(uuid, text) from public;
revoke execute on function public.bump_core_streak(uuid, text) from anon;
revoke execute on function public.bump_core_streak(uuid, text) from authenticated;

-- 2) record_growth_hub_visit() — uses auth.uid() internally (silent
--    no-op if null) and is called directly by the app for a logged-in
--    user. Minimum needed is `authenticated` only.
--    Confirmed live with the default-everyone grant; revoking anon/public
--    and keeping authenticated matches how the app calls it.
revoke execute on function public.record_growth_hub_visit() from public;
revoke execute on function public.record_growth_hub_visit() from anon;
grant execute on function public.record_growth_hub_visit() to authenticated;

-- 3) send_getting_started_reminders() — cron-only (same
--    pg_try_advisory_xact_lock-guarded, no-per-caller-auth shape as its
--    siblings below), meant to run only from the scheduled job in
--    20261031120300_schedule_getting_started_reminders.sql, never from a
--    client. Its three siblings — send_come_back_reminders,
--    send_opportunity_match_notifications,
--    send_skill_streak_risk_notifications — already got this same
--    revoke in their own migrations; this one was missed. No role needs
--    EXECUTE on it at all (the scheduler runs as the function owner).
--    Confirmed live with the default-everyone grant, and confirmed its
--    only caller is the pg_cron job "send-getting-started-reminders"
--    (0 8 * * *), which runs as the function owner, not via PostgREST —
--    safe to revoke from every role including authenticated.
revoke execute on function public.send_getting_started_reminders() from public;
revoke execute on function public.send_getting_started_reminders() from anon;
revoke execute on function public.send_getting_started_reminders() from authenticated;

-- NOTE: the following were in the original draft of this migration but
-- are NOT applied here because the functions do not exist on the live
-- database (see the verification note above). If/when the Skills Paths
-- feature is actually deployed, these grants should be re-added as part
-- of that work, not assumed already handled by this migration:
--
--   complete_skill_checkpoint(uuid, text, text, text, text, text[], boolean)
--     -> revoke from public, anon; grant to authenticated
--   enroll_in_skill_path(uuid, text)
--     -> revoke from public, anon; grant to authenticated
--   send_skill_streak_risk_notifications()
--     -> revoke from public, anon, authenticated
