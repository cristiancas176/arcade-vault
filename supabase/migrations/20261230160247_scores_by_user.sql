-- SPEC 12: puntuaciones ligadas a la cuenta

-- Las puntuaciones anónimas no tienen dueño: se borran
delete from public.scores;

-- La vista usa player_name, así que se quita antes que la columna
drop view public.leaderboard;

alter table public.scores
  drop column player_name,
  add column user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade;

create index scores_user_id_idx on public.scores (user_id);

-- Permisos: solo una cuenta inserta, y nadie actualiza ni borra

revoke all on table public.scores from anon, authenticated;

grant select on table public.scores to anon, authenticated;
-- Sin user_id: lo pone el valor por defecto
grant insert (game_id, score) on table public.scores to authenticated;

-- RLS

drop policy "Cualquiera puede guardar en juegos jugables" on public.scores;

create policy "Cada usuario guarda sus puntuaciones en juegos jugables"
  on public.scores for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.games
      where games.id = scores.game_id and games.playable
    )
  );

-- Mejor marca de cada cuenta en cada juego. A igualdad de puntos gana la más antigua.
create view public.leaderboard with (security_invoker = true) as
with best_marks as (
  select distinct on (game_id, user_id)
    id, game_id, user_id, score, created_at
  from public.scores
  order by game_id, user_id, score desc, created_at, id
)
select
  best_marks.game_id,
  best_marks.user_id,
  profiles.username as player_name,
  best_marks.score,
  best_marks.created_at,
  (row_number() over (
    partition by best_marks.game_id
    order by best_marks.score desc, best_marks.created_at, best_marks.id
  ))::int as rank
from best_marks
join public.profiles on profiles.id = best_marks.user_id;

revoke all on table public.leaderboard from anon, authenticated;
grant select on table public.leaderboard to anon, authenticated;
