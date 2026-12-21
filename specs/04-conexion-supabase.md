# SPEC 04 — Conexión de la aplicación con Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-21
> **Objetivo:** Dejar la aplicación conectada al proyecto remoto de Supabase, con un cliente para el navegador y otro para el servidor listos para las siguientes specs.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno con la URL del proyecto y la clave publicable.
- Cliente de Supabase para Client Components.
- Cliente de Supabase para el servidor, que lee las cookies de la petición.
- Error claro cuando falta una variable de entorno.
- Comprobación temporal de la conexión, que se borra antes de terminar.
- Documentación en `README.md` y `CLAUDE.md`.

**Fuera de alcance (para futuras specs):**

- Autenticación real. `/auth` y la sesión simulada no cambian.
- `proxy.ts` para refrescar la sesión. Va con la autenticación.
- Tablas, migraciones, políticas RLS y tipos generados de la base de datos.
- Puntuaciones, Salón de la Fama y catálogo de juegos desde la base de datos.
- Guardar los mensajes de contacto.
- Clave secreta (`service_role`) y cliente de administración.
- Supabase en local con Docker.
- Tests automáticos.

La aplicación no cambia de aspecto ni de comportamiento.

## Modelo de datos

Esta spec no introduce datos ni tablas. El proyecto de Supabase sigue vacío.

Variables de entorno, en `.env.local` (ya ignorado por `.gitignore`):

| Variable                               | Contenido                               |
| -------------------------------------- | --------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | URL del proyecto                        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (`sb_publishable_...`) |

Las dos llegan al navegador y son públicas por diseño. La protección de los datos la darán las políticas RLS cuando haya tablas.

Funciones nuevas:

```ts
// lib/supabase/env.ts
export function supabaseEnv(): { url: string; publishableKey: string };
// Lanza un Error con el nombre de la variable que falta.

// lib/supabase/client.ts
export function createClient(); // createBrowserClient de @supabase/ssr

// lib/supabase/server.ts
export async function createClient(); // createServerClient + cookies() de next/headers
```

Convenciones:

- `env.ts` lee cada variable con su nombre literal (`process.env.NEXT_PUBLIC_...`). Con un nombre dinámico, Next.js no la incluye en el código del navegador.
- Las variables se leen al crear el cliente, no al importar el módulo.
- Se crea un cliente nuevo en cada llamada. En el servidor no se guarda en una variable de módulo, para no compartir cookies entre peticiones.
- El cliente de servidor ignora el error al escribir cookies desde un Server Component, como indica la guía de Supabase.

## Plan de implementación

1. **Dependencias.** Instalar `@supabase/supabase-js` y `@supabase/ssr`.
2. **Variables de entorno.** Añadir las dos variables a `.env.local`, con los valores del proyecto remoto (MCP de Supabase o panel → Project Settings → API Keys). Crear `lib/supabase/env.ts`.
3. **Cliente de navegador.** Crear `lib/supabase/client.ts`. Verificar con `npx tsc --noEmit`.
4. **Cliente de servidor.** Crear `lib/supabase/server.ts`. Leer antes la guía de `cookies()` en `node_modules/next/dist/docs/`. Verificar con `npx tsc --noEmit`.
5. **Comprobar la conexión.** Crear la ruta temporal `app/supabase-check/page.tsx`. Con cada cliente consulta una tabla que no existe, `_connection_check`, y muestra el código y el mensaje del error. Si la respuesta es `PGRST205` (tabla no encontrada), la URL y la clave son correctas. El componente que usa `cookies()` va dentro de `<Suspense>`.
6. **Retirar la comprobación.** Borrar `app/supabase-check/`.
7. **Documentación.** Añadir las dos variables a `README.md`. En `CLAUDE.md`, describir `lib/supabase/`, las variables y que la conexión aún no se usa en ninguna pantalla.

## Criterios de aceptación

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] `package.json` suma solo `@supabase/supabase-js` y `@supabase/ssr`.
- [ ] Durante el paso 5, el cliente de navegador y el de servidor muestran `PGRST205`.
- [ ] Con una clave publicable inventada, la comprobación muestra un error de clave no válida en lugar de `PGRST205`.
- [ ] Sin `NEXT_PUBLIC_SUPABASE_URL`, el error nombra esa variable.
- [ ] Al terminar no existe `app/supabase-check/` y `/supabase-check` muestra la pantalla 404.
- [ ] `/`, `/games`, `/auth`, `/hall-of-fame` y `/about` cargan como antes, sin errores en la consola.
- [ ] Ningún archivo versionado contiene la clave del proyecto ni una clave secreta.

## Decisiones

- **Sí:** solo la conexión. La autenticación y los datos van en sus propias specs.
- **Sí:** proyecto remoto, sin Docker. Cuando haya tablas, cada cambio de SQL se guardará en `supabase/migrations/`.
- **Sí:** `@supabase/ssr` desde el principio. La autenticación necesitará la sesión en cookies.
- **Sí:** clave publicable. **No:** la clave `anon` antigua ni la `service_role`.
- **Sí:** los clientes en `lib/supabase/`, porque `lib/` es el código sin interfaz.
- **No:** `proxy.ts` ahora. Sin autenticación no hay sesión que refrescar.
- **Sí:** comprobación temporal con una tabla inexistente. Prueba los dos clientes sin crear tablas.
- **No:** dejar una ruta de diagnóstico. No aporta nada al usuario y habría que protegerla.

## Riesgos

| Riesgo                                                                                     | Mitigación                                                                                                                       |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, leer `cookies()` fuera de `<Suspense>` puede hacer fallar el build. | El paso 5 lo usa dentro de `<Suspense>`. Las specs que usen el cliente de servidor deben hacer lo mismo, y `CLAUDE.md` lo anota. |
| Las variables `NEXT_PUBLIC_` se fijan al compilar.                                         | Tras cambiarlas hay que reiniciar `next dev` o volver a compilar.                                                                |
| Los clientes quedan sin uso hasta la siguiente spec.                                       | El paso 5 los prueba antes de darlos por terminados.                                                                             |

## Lo que **no** entra en esta spec

- Autenticación y refresco de sesión.
- Tablas, migraciones y RLS.
- Puntuaciones, Salón y catálogo desde la base de datos.
- Mensajes de contacto en la base de datos.
- Clave secreta.
- Supabase en local.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
