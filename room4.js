drop function if exists public.get_leaderboard();

create or replace function public.get_leaderboard()
returns table (
  id           bigint,
  subject_code text,
  tag          text,
  feeds        integer,
  wait_sec     integer,
  shrank       boolean,
  attempts     integer,
  created_at   timestamptz
)
language plpgsql
security definer
set search_path = public
as $fn$
begin
  delete from public.pending_runs where expires_at < now();

  return query
  select
    p.id,
    p.tag as subject_code,
    p.tag,
    p.best_feeds as feeds,
    p.best_wait_sec as wait_sec,
    p.best_shrank as shrank,
    p.attempts,
    p.created_at
  from public.player_profiles p
  order by p.best_wait_sec desc, p.best_feeds desc, p.created_at asc
  limit 100;
end;
$fn$;

create or replace function public.get_profile_history(
  p_profile_id bigint
)
returns table (
  run_id     bigint,
  feeds      integer,
  wait_sec   integer,
  shrank     boolean,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $fn$
  select id as run_id, feeds, wait_sec, shrank, created_at
  from public.player_runs
  where profile_id = p_profile_id
  order by created_at desc
  limit 50;
$fn$;

grant execute on function public.submit_pending_run(integer, integer, boolean) to anon, authenticated;
grant execute on function public.claim_pending_run(bigint, text, text) to anon, authenticated;
grant execute on function public.submit_profile_run(bigint, text, integer, integer, boolean) to anon, authenticated;
grant execute on function public.get_leaderboard() to anon, authenticated;
grant execute on function public.get_profile_history(bigint) to anon, authenticated;
