-- SPEC 13: nadie llama a rls_auto_enable() desde la API
-- La función la crea Supabase, no una migración: puede no existir
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable()
      from public, anon, authenticated;
  end if;
end
$$;
