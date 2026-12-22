-- SPEC 06: vistas de clasificación y cifras por juego
-- security_invoker hace que respeten las políticas RLS de scores

-- Mejor marca de cada nombre en cada juego. A igualdad de puntos gana la más antigua.
create view public.leaderboard with (security_invoker = true) as
with best_marks as (
  select distinct on (game_id, player_name)
    id, game_id, player_name, score, created_at
  from public.scores
  order by game_id, player_name, score desc, created_at, id
)
select
  game_id,
  player_name,
  score,
  created_at,
  (row_number() over (partition by game_id order by score desc, created_at, id))::int as rank
from best_marks;

-- Una fila por juego con puntuaciones. plays cuenta todas las puntuaciones guardadas.
create view public.game_stats with (security_invoker = true) as
select
  game_id,
  max(score) as best,
  count(*)::int as plays
from public.scores
group by game_id;

revoke all on table public.leaderboard, public.game_stats from anon, authenticated;
grant select on table public.leaderboard, public.game_stats to anon, authenticated;
