-- SPEC 06: catálogo de juegos y puntuaciones

create table public.games (
  id text primary key, -- también es el segmento de la URL: /games/[id]
  position int not null unique, -- orden del catálogo
  title text not null,
  short_description text not null,
  long_description text not null,
  category text not null check (category in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover text not null, -- clase CSS de app/arcade-vault.css
  color text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  playable boolean not null default false
);

create table public.scores (
  id bigint generated always as identity primary key,
  game_id text not null references public.games (id),
  player_name text not null check (
    char_length(player_name) between 1 and 10
    and player_name = btrim(player_name)
  ),
  score int not null check (score between 1 and 10000000),
  created_at timestamptz not null default now()
);

create index scores_game_id_score_idx on public.scores (game_id, score desc);

-- Permisos: se quitan los que Supabase da por defecto y se conceden solo los necesarios

revoke all on table public.games, public.scores from anon, authenticated;
revoke all on sequence public.scores_id_seq from anon, authenticated;

grant select on table public.games, public.scores to anon, authenticated;
grant insert (game_id, player_name, score) on table public.scores to anon, authenticated;

-- RLS

alter table public.games enable row level security;
alter table public.scores enable row level security;

create policy "Cualquiera puede leer los juegos"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "Cualquiera puede leer las puntuaciones"
  on public.scores for select
  to anon, authenticated
  using (true);

create policy "Cualquiera puede guardar en juegos jugables"
  on public.scores for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.games
      where games.id = scores.game_id and games.playable
    )
  );

-- Catálogo

insert into public.games
  (id, position, title, short_description, long_description, category, cover, color, playable)
values
  (
    'asteroides', 1, 'ASTEROIDES',
    'Parte asteroides y sobrevive a cada oleada.',
    'Tu nave triangular flota en un espacio sin bordes. Gira, propulsa y dispara para partir rocas gigantes en fragmentos cada vez más pequeños. Recoge el power-up de disparo triple y aguanta nivel tras nivel.',
    'SHOOTER', 'cover-rocas', 'cyan', true
  ),
  (
    'bloque-buster', 2, 'BLOQUE BUSTER',
    'Rebota la pelota y destruye muros de neón.',
    'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
    'ARCADE', 'cover-bricks', 'cyan', false
  ),
  (
    'caida', 3, 'CAÍDA',
    'Encaja las piezas antes de que el techo te aplaste.',
    'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
    'PUZZLE', 'cover-tetro', 'magenta', false
  ),
  (
    'serpentina', 4, 'SERPENTINA',
    'Crece sin morder tu propia cola.',
    'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
    'ARCADE', 'cover-snake', 'green', false
  ),
  (
    'gloton', 5, 'GLOTÓN',
    'Devora puntos y escapa de los fantasmas.',
    'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.',
    'ARCADE', 'cover-glot', 'yellow', false
  ),
  (
    'invasores', 6, 'INVASORES',
    'Defiende el planeta de filas alienígenas.',
    'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.',
    'SHOOTER', 'cover-invaders', 'green', false
  ),
  (
    'rocas', 7, 'ROCAS',
    'Pulveriza asteroides en gravedad cero.',
    'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.',
    'SHOOTER', 'cover-rocas', 'yellow', false
  ),
  (
    'ranaria', 8, 'RANARIA',
    'Cruza la autopista de pixeles.',
    'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.',
    'ARCADE', 'cover-rana', 'green', false
  ),
  (
    'duelo-pixel', 9, 'DUELO PIXEL',
    'Dos paletas. Una pelota. Reflejos máximos.',
    'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.',
    'VERSUS', 'cover-duelo', 'cyan', false
  );
