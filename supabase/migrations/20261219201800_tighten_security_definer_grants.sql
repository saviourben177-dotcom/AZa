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
-- The six functions below were still left on the Postgres default
-- (EXECUTE granted to PUBLIC, i.e. callable by anon and authenticated
-- with no restriction at all) and are fixed here.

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
revoke execute on function public.bump_core_streak(uuid, text) from public;
revoke execute on function public.bump_core_streak(uuid, text) from anon;
revoke execute on function public.bump_core_streak(uuid, text) from authenticated;

-- 2) complete_skill_checkpoint(...) — derives the user from auth.uid()
--    internally (safe against a spoofed id) and is meant to be called
--    directly by the logged-in app user, so it needs `authenticated` —
--    just not the default PUBLIC/anon grant.
revoke execute on function public.complete_skill_checkpoint(uuid, text, text, text, text, text[], boolean) from public;
revoke execute on function public.complete_skill_checkpoint(uuid, text, text, text, text, text[], boolean) from anon;
grant execute on function public.complete_skill_checkpoint(uuid, text, text, text, text, text[], boolean) to authenticated;

-- 3) enroll_in_skill_path(uuid, text) — same shape: derives v_user_id
--    from auth.uid() and raises if not authenticated. Minimum needed is
--    `authenticated` only.
revoke execute on function public.enroll_in_skill_path(uuid, text) from public;
revoke execute on function public.enroll_in_skill_path(uuid, text) from anon;
grant execute on function public.enroll_in_skill_path(uuid, text) to authenticated;

-- 4) record_growth_hub_visit() — uses auth.uid() internally (silent
--    no-op if null) and is called directly by the app for a logged-in
--    user. Minimum needed is `authenticated` only.
revoke execute on function public.record_growth_hub_visit() from public;
revoke execute on function public.record_growth_hub_visit() from anon;
grant execute on function public.record_growth_hub_visit() to authenticated;

-- 5) send_getting_started_reminders() — cron-only (same
--    pg_try_advisory_xact_lock-guarded, no-per-caller-auth shape as its
--    siblings below), meant to run only from the scheduled job in
--    20261031120300_schedule_getting_started_reminders.sql, never from a
--    client. Its three siblings — send_come_back_reminders,
--    send_opportunity_match_notifications,
--    send_skill_streak_risk_notifications — already got this same
--    revoke in their own migrations; this one was missed. No role needs
--    EXECUTE on it at all (the scheduler runs as the function owner).
revoke execute on function public.send_getting_started_reminders() from public;
revoke execute on function public.send_getting_started_reminders() from anon;
revoke execute on function public.send_getting_started_reminders() from authenticated;

-- 6) send_skill_streak_risk_notifications() — same cron-only shape as
--    (5), also missed when its siblings were locked down.
revoke execute on function public.send_skill_streak_risk_notifications() from public;
revoke execute on function public.send_skill_streak_risk_notifications() from anon;
revoke execute on function public.send_skill_streak_risk_notifications() from authenticated;
