-- Batch 6, step 5 (supporting table): per-user rate limiting for the
-- ai-assistant Edge Function. The function always requires a logged-in
-- user already (it 401s otherwise), so this is per-user only — there is
-- no anonymous caller to also rate-limit by IP.
--
-- One row per user, a fixed-size sliding window counter. RLS is enabled
-- with NO policies, so no client role (anon or authenticated) can read or
-- write this table directly via PostgREST — all access goes through the
-- SECURITY DEFINER function below, which derives the user id from
-- auth.uid() itself rather than trusting a caller-supplied id.

create table if not exists public.ai_assistant_rate_limit (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  request_count integer not null default 0
);

alter table public.ai_assistant_rate_limit enable row level security;

comment on table public.ai_assistant_rate_limit is
  'Per-user sliding-window request counter for the ai-assistant Edge Function. No RLS policies: only accessible via check_ai_assistant_rate_limit().';

create or replace function public.check_ai_assistant_rate_limit(
  p_max_requests integer default 20,
  p_window_seconds integer default 60
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_row public.ai_assistant_rate_limit%rowtype;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.ai_assistant_rate_limit (user_id, window_start, request_count)
  values (v_user_id, now(), 0)
  on conflict (user_id) do nothing;

  select * into v_row
  from public.ai_assistant_rate_limit
  where user_id = v_user_id
  for update;

  -- Window expired: reset and allow this request.
  if now() - v_row.window_start > make_interval(secs => p_window_seconds) then
    update public.ai_assistant_rate_limit
      set window_start = now(), request_count = 1
      where user_id = v_user_id;
    return true;
  end if;

  -- Within window, already at or over the cap: reject.
  if v_row.request_count >= p_max_requests then
    return false;
  end if;

  -- Within window, under the cap: count this request and allow it.
  update public.ai_assistant_rate_limit
    set request_count = request_count + 1
    where user_id = v_user_id;
  return true;
end;
$$;

comment on function public.check_ai_assistant_rate_limit(integer, integer) is
  'Returns true if the current auth.uid() is still under p_max_requests in the last p_window_seconds, and counts this call towards that window if so. Returns false (does not raise) when the caller should be rate-limited. Called by the ai-assistant Edge Function.';

revoke execute on function public.check_ai_assistant_rate_limit(integer, integer) from public;
revoke execute on function public.check_ai_assistant_rate_limit(integer, integer) from anon;
grant execute on function public.check_ai_assistant_rate_limit(integer, integer) to authenticated;
