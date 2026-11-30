-- Midnight Transit Pinball persistent leaderboard
-- Seeded with current high score belonging to karoly38.
-- Usernames are set once per player; score updates only when a player beats their own record.

create table if not exists public.pinball_leaderboard (
  player_id text primary key,
  username text not null check (char_length(trim(username)) between 2 and 24),
  score bigint not null check (score >= 0),
  updated_at timestamptz not null default now()
);

alter table public.pinball_leaderboard enable row level security;
revoke all on table public.pinball_leaderboard from public, anon, authenticated;

create or replace function public.pinball_scores(action text, payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  visitor uuid := auth.uid();
  pid text;
  req_name text := trim(coalesce(payload->>'username', ''));
  req_score bigint := greatest(0, coalesce((payload->>'score')::bigint, 0));
  existing public.pinball_leaderboard%rowtype;
  did_update boolean := false;
  board jsonb;
  self_row jsonb;
begin
  if visitor is null then
    raise exception 'Session required';
  end if;
  pid := visitor::text;

  if action = 'submit' then
    select * into existing from public.pinball_leaderboard where player_id = pid;
    if not found then
      if char_length(req_name) < 2 or char_length(req_name) > 24 then
        raise exception 'Username must be 2 to 24 characters';
      end if;
      insert into public.pinball_leaderboard (player_id, username, score)
      values (pid, req_name, req_score)
      returning * into existing;
      did_update := true;
    elsif req_score > existing.score then
      update public.pinball_leaderboard
      set score = req_score, updated_at = now()
      where player_id = pid
      returning * into existing;
      did_update := true;
    end if;
  elsif action <> 'list' then
    raise exception 'Unknown pinball leaderboard action';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'username', t.username,
        'score', t.score,
        'is_self', (t.player_id = pid)
      )
      order by t.score desc, t.updated_at asc
    ),
    '[]'::jsonb
  )
  into board
  from (
    select player_id, username, score, updated_at
    from public.pinball_leaderboard
    order by score desc, updated_at asc
    limit 10
  ) t;

  select case
    when exists(select 1 from public.pinball_leaderboard where player_id = pid) then
      (select jsonb_build_object('username', username, 'score', score)
       from public.pinball_leaderboard where player_id = pid)
    else null
  end into self_row;

  return jsonb_build_object(
    'leaderboard', board,
    'my_profile', self_row,
    'updated', did_update
  );
end;
$$;

revoke all on function public.pinball_scores(text, jsonb) from public, anon;
grant execute on function public.pinball_scores(text, jsonb) to authenticated;
