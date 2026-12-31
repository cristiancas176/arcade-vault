## Checklist de seguridad básico

Última revisión: 31/12/2026.

- [x] RLS: Row Level Security habilitado en las tres tablas: `games`, `profiles` y `scores`
- [ ] Minimum password length: mínimo 8 caracteres (se configura en el panel; sin verificar)
- [ ] Leaked password protection: desactivada (ver aviso pendiente)
- [ ] Max signup rate: limitar signups por IP, anti-bot (se configura en el panel; sin verificar)
- [x] Headers de seguridad en Next.js (`next.config.ts`)
- [x] `public.rls_auto_enable()` sin permiso de ejecución para `anon` ni `authenticated` (migración `20261231191016_revoke_rls_auto_enable.sql`)

## Mejoras antes de publicar en producción

- [ ] Cabecera `Content-Security-Policy`
- [ ] Cabecera `Strict-Transport-Security`

## Avisos de Supabase pendientes

| name                            | title                               | level | description                                                  | remediation                                                                                              |
| ------------------------------- | ----------------------------------- | ----- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| auth_leaked_password_protection | Leaked Password Protection Disabled | WARN  | Supabase Auth no comprueba las contraseñas en HaveIBeenPwned | https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection |
