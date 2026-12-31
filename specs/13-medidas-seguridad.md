# SPEC 13 — Medidas de seguridad básicas

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 06, SPEC 12
> **Fecha:** 2026-12-31
> **Objetivo:** Endurecer la aplicación y el proyecto de Supabase con headers de seguridad, un límite de registros por IP, rutas de cuenta protegidas en el proxy, permisos revisados y contraseña mínima comprobada.

## Alcance

**Dentro:**

- Comprobar que RLS está activo en `games`, `scores` y `profiles`.
- Comprobar que la contraseña mínima es de 8 en el panel de Supabase y en el formulario.
- Limitar en el panel de Supabase los registros e inicios de sesión por IP.
- Añadir `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy` a todas las rutas.
- Quitar a `public`, `anon` y `authenticated` el permiso de ejecutar `public.rls_auto_enable()`.
- Proteger en `proxy.ts` las rutas de cuenta: `/auth` y `/auth/username`.
- Con la sesión iniciada no se muestran las pantallas de inicio de sesión ni de crear cuenta.
- Dejar `proxy.ts` preparado para exigir sesión en otras rutas más adelante.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Exigir cuenta en otras pantallas: hasta entonces los invitados siguen entrando y jugando.
- CAPTCHA en el acceso.
- `Content-Security-Policy`, HSTS y `Permissions-Policy`.
- Límite de envíos del formulario de contacto.
- Protección contra trampas en las puntuaciones.

## Modelo de datos

No hay tablas ni estructuras nuevas. Cambian un permiso, la configuración de Next.js y `proxy.ts`.

### Headers

| Header                   | Valor                             |
| ------------------------ | --------------------------------- |
| `X-Content-Type-Options` | `nosniff`                         |
| `X-Frame-Options`        | `DENY`                            |
| `Referrer-Policy`        | `strict-origin-when-cross-origin` |

Van en una entrada nueva de `headers()` en `next.config.ts`, con `source: "/:path*"`. La entrada del `Cache-Control` para `rsc` no cambia.

### Permiso de la función

Una migración en `supabase/migrations/` revoca `EXECUTE` sobre `public.rls_auto_enable()`. La función no la crea ninguna migración del repositorio, así que la sentencia solo se ejecuta si la función existe. El disparador `ensure_rls` se mantiene.

### Rutas protegidas

| Ruta             | Sin sesión | Con sesión y sin usuario | Con sesión y usuario |
| ---------------- | ---------- | ------------------------ | -------------------- |
| `/auth`          | pasa       | a `/auth/username`       | a `/games`           |
| `/auth/username` | a `/auth`  | pasa                     | a `/games`           |

`/auth` incluye las dos pestañas, también `/auth?tab=sign-up`.

`proxy.ts` declara dos listas de rutas, y la función decide con ellas:

| Lista                  | Rutas hoy        | Regla                          |
| ---------------------- | ---------------- | ------------------------------ |
| Solo sin sesión        | `/auth`          | Con sesión, redirige fuera     |
| Con sesión obligatoria | `/auth/username` | Sin sesión, redirige a `/auth` |

Exigir sesión en otra pantalla será añadir su ruta a la segunda lista.

- La comprobación se añade a la función `proxy` de `proxy.ts`, con `NextResponse.redirect`. La renovación de la sesión y el `matcher` actuales no cambian.
- Las rutas se comparan de forma exacta: `/auth/confirm`, `/auth/callback` y el resto pasan siempre.
- La sesión sale de `getClaims()`. El usuario se consulta en `profiles` solo en estas dos rutas.
- La redirección conserva las cookies y los headers que haya escrito la renovación de la sesión.
- Si la consulta a `profiles` falla, la petición pasa.
- Las redirecciones de `auth-form.tsx` y `username-form.tsx` se mantienen para los cambios de sesión con la pantalla ya abierta.
- `auth-form.tsx` no dibuja el formulario con `status` `ready` o `needs-username`, por si la pantalla llega sin pasar por el proxy.

## Plan de implementación

1. **Headers.** Añadir los tres headers en `next.config.ts`, leyendo antes la guía de `headers` en `node_modules/next/dist/docs/`.
   - **Verificación:** con `npm run build` y `npm run start`, `curl -I http://localhost:3000/` muestra los tres.
2. **Rutas protegidas.** Añadir las dos listas y las redirecciones en `proxy.ts` y ocultar el formulario en `auth-form.tsx`, leyendo antes la guía de `proxy` en `node_modules/next/dist/docs/`.
   - **Verificación:** cada casilla de la tabla «Rutas protegidas» se cumple.
3. **Permiso de la función.** Crear la migración, aplicarla y nombrar el archivo con la versión que registre Supabase.
   - **Verificación:** los avisos de seguridad ya no señalan `rls_auto_enable`.
4. **Panel de Supabase (manual, lo hace el usuario).** En Authentication: contraseña mínima de 8 y, en Rate Limits, 10 peticiones cada 5 minutos por IP en «sign-ups (email/phone), sign-ins (OTP, magic link), recovery, resends and user updates». El límite de «sign-ins and token refreshes» se queda en 150, porque también cuenta las renovaciones de sesión que hace `proxy.ts`.
   - **Verificación:** el panel muestra los dos valores.
5. **Comprobación de RLS.** Consultar que las tres tablas tienen RLS. Si alguna no lo tiene, activarlo con una migración.
   - **Verificación:** la consulta devuelve RLS activo en las tres.
6. **Documentación.** En `CLAUDE.md`: los headers, las redirecciones de `proxy.ts` (hoy dice que nunca redirige) y el permiso revocado. En `README.md`: el límite por IP en los pasos del panel.
   - **Verificación:** los dos archivos describen los cambios.

## Criterios de aceptación

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] `/`, `/games/asteroides/play` y `/auth` responden con los tres headers.
- [ ] La respuesta a una petición con el header `rsc` mantiene `Cache-Control: public, max-age=0, must-revalidate`.
- [ ] Sin sesión, pedir `/auth/username` responde con una redirección a `/auth`.
- [ ] Con sesión y usuario, `/auth` y `/auth/username` redirigen a `/games`.
- [ ] Con sesión y sin usuario, `/auth` redirige a `/auth/username`.
- [ ] Con sesión, ni `/auth` ni `/auth?tab=sign-up` muestran el formulario, tampoco un instante, al escribir la URL, seguir un enlace o usar el botón Atrás.
- [ ] Sin sesión, `/`, `/games`, `/games/asteroides/play`, `/hall-of-fame`, `/about` y `/auth` cargan sin redirección.
- [ ] El enlace del correo y el acceso con Google y GitHub siguen funcionando.
- [ ] Tras cerrar sesión, ir a `/auth` sin recargar muestra el formulario.
- [ ] Los avisos de seguridad de Supabase ya no señalan `rls_auto_enable`.
- [ ] Llamar a `/rest/v1/rpc/rls_auto_enable` con la clave publicable falla.
- [ ] Crear una tabla de prueba en `public` dentro de una transacción que se deshace la deja con RLS activo.
- [ ] `games`, `scores` y `profiles` tienen RLS activo.
- [ ] Registrarse con una contraseña de 7 caracteres falla, también llamando a la API de Auth directamente.
- [ ] Superar el límite por IP devuelve un error y el formulario muestra un aviso.
- [ ] Registro, inicio de sesión y guardar puntuación siguen funcionando.

## Decisiones

- **Sí:** proteger en el proxy solo las rutas de cuenta. Cambia la decisión de la spec 12 de que `proxy.ts` nunca redirige.
- **Sí:** quien tiene sesión no ve el inicio de sesión ni la creación de cuenta.
- **Sí:** listas de rutas en el proxy, porque más adelante habrá pantallas con sesión obligatoria.
- **No:** proteger `/about`, jugar o el Salón de la fama. Siguen abiertos a invitados.
- **No:** copiar el ejemplo de redirigir `/about/:path*` a `/home`. Sirve de referencia de la forma del proxy; `/home` no existe.
- **No:** confiar solo en el proxy para guardar puntuaciones. `saveScore` y RLS siguen comprobando el usuario.
- **Sí:** limitar por IP en Supabase. **No:** limitar en Next.js, porque el registro va del navegador a Supabase y se lo saltaría.
- **No:** CAPTCHA por ahora. Pide una cuenta externa y una dependencia.
- **Sí:** solo los tres headers del checklist. **No:** CSP, que necesita su propia spec.
- **Sí:** revocar el permiso y conservar la función, que activa RLS en las tablas nuevas. **No:** borrarla.

## Riesgos

| Riesgo                                                                    | Mitigación                                                     |
| ------------------------------------------------------------------------- | -------------------------------------------------------------- |
| El navegador reutiliza una redirección precargada tras cambiar la sesión. | El criterio de cerrar sesión lo comprueba con `npm run build`. |
| Una redirección pierde la sesión recién renovada.                         | Copiar las cookies a la respuesta de redirección.              |
| El límite de registros cuenta a toda una red compartida.                  | Subir el valor en el panel si molesta.                         |
| El panel puede no ofrecer el límite con la forma o el valor previstos.    | Ajustar al campo que exista y anotar el valor real en la spec. |
| Revocar el permiso podría afectar al disparador.                          | El criterio de la tabla de prueba lo comprueba.                |

## Lo que **no** entra en esta spec

- Exigir cuenta fuera de las rutas de cuenta.
- CAPTCHA.
- CSP, HSTS y `Permissions-Policy`.
- Límite del formulario de contacto.
- Protección contra trampas.
