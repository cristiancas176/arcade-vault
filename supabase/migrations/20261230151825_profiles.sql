-- SPEC 12: perfiles de las cuentas

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Solo mayúsculas: así unique tampoco distingue mayúsculas de minúsculas
  username text not null unique check (username ~ '^[A-Z0-9_]{3,10}$'),
  created_at timestamptz not null default now()
);

-- Permisos: se quitan los que Supabase da por defecto y se conceden solo los necesarios

revoke all on table public.profiles from anon, authenticated;

grant select (id, username) on table public.profiles to anon, authenticated;
grant insert (id, username) on table public.profiles to authenticated;

-- RLS

alter table public.profiles enable row level security;

create policy "Cualquiera puede leer los perfiles"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Cada usuario crea su perfil"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);
