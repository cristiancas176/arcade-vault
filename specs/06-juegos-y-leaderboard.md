# SPEC 06 — Tabla de juegos y leaderboard en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 04, SPEC 05
> **Fecha:** 2026-12-21
> **Objetivo:** Guardar en Supabase el catálogo de juegos y las puntuaciones, y mostrar clasificaciones reales en el detalle del juego y en el Salón de la Fama.

## Alcance

**Dentro:**

- Tablas `games` y `scores`, con RLS, en `supabase/migrations/`.
- Carga de los 9 juegos actuales en `games` desde la migración.
- El catálogo se lee de la base en portada, biblioteca, detalle, reproductor y Salón. El array `GAMES` desaparece.
- Guardar la puntuación desde el modal de fin de partida, con una Server Action.
- Solo guarda un usuario con sesión simulada, en juegos con `playable` y con puntuación mayor que 0.
- Clasificaciones reales: top 10 en el detalle y top 12 con podio en el Salón.
- Cada nombre aparece una vez por juego, con su mejor marca.
- «Tu mejor marca» del Salón con puntuación y puesto reales.
- «Mejor puntuación», «Mejor global» y «Partidas» calculados de las puntuaciones guardadas.
- Estado vacío en las clasificaciones sin puntuaciones.
- Avisos de error cuando Supabase no responde.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Autenticación real y puntuaciones ligadas a un usuario.
- Protección contra trampas: validar la partida en el servidor, límite de envíos o captcha.
- Los bloques de puntuaciones recientes y mejores jugadores de la portada (`lib/activity.ts`).
- Panel para crear o editar juegos. Los cambios del catálogo van por migración.
- Hacer jugables los otros 8 juegos.
- Actualización en vivo de las clasificaciones (Supabase Realtime).
- `proxy.ts` y Supabase en local.
- Tests automáticos.

## Modelo de datos

### Tablas

`games`:

| Columna             | Tipo      | Reglas                                           |
| ------------------- | --------- | ------------------------------------------------ |
| `id`                | `text`    | Clave primaria. Es el segmento de la URL         |
| `position`          | `int`     | Única y obligatoria. Orden del catálogo          |
| `title`             | `text`    | Obligatorio                                      |
| `short_description` | `text`    | Obligatorio                                      |
| `long_description`  | `text`    | Obligatorio                                      |
| `category`          | `text`    | `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`         |
| `cover`             | `text`    | Clase CSS de `app/arcade-vault.css`              |
| `color`             | `text`    | `cyan`, `magenta`, `yellow` o `green`            |
| `playable`          | `boolean` | `false` por defecto. Solo `true` en `asteroides` |

`scores`:

| Columna       | Tipo          | Reglas                                                     |
| ------------- | ------------- | ---------------------------------------------------------- |
| `id`          | `bigint`      | Clave primaria, identidad                                  |
| `game_id`     | `text`        | Obligatorio, referencia a `games.id`                       |
| `player_name` | `text`        | De 1 a 10 caracteres, sin espacios al principio o al final |
| `score`       | `int`         | Entre 1 y 10000000                                         |
| `created_at`  | `timestamptz` | `now()` por defecto                                        |

Índice en `scores (game_id, score desc)`.

### Vistas

Las dos con `security_invoker = true`, para que respeten las políticas RLS.

- `leaderboard`: una fila por `game_id` y `player_name`, con su mejor puntuación, la fecha de esa marca y `rank`. A igualdad de puntos, gana la marca más antigua.
- `game_stats`: una fila por juego con puntuaciones, con `best` (máximo) y `plays` (número de puntuaciones guardadas).

### Permisos

- `games`: lectura para `anon` y `authenticated`. Sin escritura.
- `scores`: lectura para `anon` y `authenticated`. Inserción solo en las columnas `game_id`, `player_name` y `score`, y solo para juegos con `playable`. Sin actualización ni borrado.

### Código

```ts
// lib/games.ts — solo tipos y constantes, se puede importar desde el cliente
export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string;
  color: GameColor;
  playable: boolean;
};
// CATEGORIES se queda aquí. GAMES, getGame, best y plays desaparecen.

// lib/scores.ts — solo tipos
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
};
export type GameStats = { best: number; plays: number };

// lib/catalog.ts — servidor
export async function getGames(): Promise<Game[]>; // ordenados por position
export async function getGame(id: string): Promise<Game | undefined>;

// lib/score-queries.ts — servidor
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]>;
export async function getGameStats(): Promise<Record<string, GameStats>>;

// lib/save-score.ts — "use server"
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ ok: boolean }>;

// lib/supabase/public.ts — cliente sin cookies, para las lecturas cacheadas
export function createClient();
```

Convenciones:

- Las consultas usan `use cache`. El catálogo lleva la etiqueta `games` con `cacheLife("hours")`. Las puntuaciones llevan la etiqueta `scores` con `cacheLife("minutes")`.
- `saveScore` valida juego, nombre y puntuación, inserta y llama a `updateTag("scores")`.
- Las funciones cacheadas lanzan el error y quien las llama lo captura. Así no se guarda un fallo en la caché.
- El cliente de `lib/supabase/server.ts` lee `cookies()` y no se puede usar dentro de `use cache`.
- La fecha se muestra como `DD/MM/AAAA` en UTC.
- Sin puntuaciones, «mejor» es `—` y «partidas» es `0`.
- El estado vacío de las clasificaciones, en el detalle y en el Salón, dice «Sé el primero en entrar al salón de la fama».

### Qué muestra el modal

| Caso                                 | Bajo la puntuación final                                 |
| ------------------------------------ | -------------------------------------------------------- |
| Juego sin `playable`, o puntuación 0 | Nada                                                     |
| Invitado                             | Enlace «INICIA SESIÓN PARA GUARDAR» a `/auth`            |
| Con sesión                           | El nombre de sesión (no editable) y `GUARDAR PUNTUACIÓN` |
| Guardando                            | El botón deshabilitado                                   |
| Guardada                             | `▸ PUNTUACIÓN GUARDADA_`                                 |
| Error                                | `NO SE PUDO GUARDAR` y el botón para reintentar          |

## Plan de implementación

Reglas comunes:

- Antes de escribir código de Next.js, leer la guía correspondiente de `node_modules/next/dist/docs/` (`use-cache`, `cacheTag`, `cacheLife`, `updateTag`, `generate-static-params`, `error`).
- Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`.

1. **Tablas y juegos.** Crear en `supabase/migrations/` la primera migración: tablas, índice, permisos, políticas RLS y los 9 juegos, con los textos y el orden actuales de `lib/games.ts`. Aplicarla al proyecto remoto.
   - **Verificación:** `games` tiene 9 filas, las dos tablas tienen RLS y con la clave publicable no se puede escribir en `games`.
2. **Vistas.** Crear una segunda migración con `leaderboard` y `game_stats`, y aplicarla.
   - **Verificación:** con dos puntuaciones de prueba del mismo nombre, `leaderboard` da una fila y `game_stats` cuenta 2. Borrar las filas de prueba. Los avisos de seguridad de Supabase no señalan nada de lo nuevo.
3. **Tipos y cliente público.** Generar `lib/supabase/database.types.ts`, usarlo en los tres clientes y crear `lib/supabase/public.ts`.
   - **Verificación:** `npx tsc --noEmit` termina sin errores.
4. **Consultas.** Crear `lib/catalog.ts` y `lib/score-queries.ts`, y los tipos de `lib/scores.ts`. Todavía no las usa ninguna pantalla.
   - **Verificación:** `npx tsc --noEmit` y `npm run lint` terminan sin errores.
5. **Mejor y partidas reales.** Las tarjetas y el detalle usan `getGameStats`. Quitar `best` y `plays` del tipo `Game` y de `GAMES`.
   - **Verificación:** `/`, `/games` y `/games/asteroides` muestran `—` como mejor, y el detalle `0` partidas.
6. **Catálogo en portada y biblioteca.** `home-games` y la página de la biblioteca leen de `getGames`. `library.tsx` recibe los juegos por props.
   - **Verificación:** la portada muestra los mismos 6 juegos y la biblioteca los 9, con búsqueda y filtro funcionando.
7. **Catálogo en detalle y reproductor.** Las dos rutas y sus `generateStaticParams` leen de `lib/catalog.ts`.
   - **Verificación:** `/games/asteroides/play` se puede jugar, `/games/rocas/play` muestra la maqueta y `/games/no-existe` da 404.
8. **Catálogo en el Salón.** La página pasa los juegos a `hall-of-fame.tsx`. Quitar `GAMES` y `getGame` de `lib/games.ts`, y hacer `playable` obligatorio. Las puntuaciones siguen siendo de ejemplo.
   - **Verificación:** `/hall-of-fame` muestra las 9 pestañas, `npm run build` termina sin errores y no queda ninguna referencia a `GAMES`.
9. **Guardar puntuaciones.** Crear `lib/save-score.ts` y adaptar `game-over-modal.tsx` y `game-player.tsx` a la tabla «Qué muestra el modal». En `session-provider.tsx`, `signIn` recorta los espacios del nombre.
   - **Verificación:** con sesión, guardar tras una partida crea una fila en `scores`. Como invitado solo se ve el enlace a `/auth`.
10. **Clasificación del detalle.** `leaderboard.tsx` recibe las filas de `getLeaderboard(id, 10)` y muestra el estado vacío cuando no hay ninguna.
    - **Verificación:** la marca guardada aparece en `/games/asteroides` y `/games/rocas` muestra el estado vacío.
11. **Salón de la Fama.** La página carga el top 12 de cada juego y lo pasa a `hall-of-fame.tsx`. El podio muestra `---` en los puestos libres y la tabla, el estado vacío si no hay puntuaciones. «Tu mejor marca» se consulta en la vista `leaderboard` desde el navegador, y la fila no aparece si no hay marca. Borrar `seededScores`.
    - **Verificación:** la pestaña ASTEROIDES muestra las marcas reales y las demás, el estado vacío.
12. **Errores.** Crear `app/error.tsx` con un botón para reintentar, para cuando no carga el catálogo. Si fallan las puntuaciones, la clasificación muestra un aviso y las cifras de mejor y partidas muestran `—`.
    - **Verificación:** con la URL de Supabase inválida en `npm run dev` aparece la pantalla de error. Restaurar la URL al terminar.
13. **Documentación.** En `CLAUDE.md`: tablas, vistas, caché, archivos nuevos de `lib/` y que el build necesita Supabase. En `README.md`: cómo aplicar las migraciones.
    - **Verificación:** los dos archivos nombran las variables, las migraciones y los archivos nuevos.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añade ninguna dependencia a `package.json`.
- [ ] Sin errores en la consola, tampoco de hidratación, en `/`, `/games`, `/games/asteroides`, `/games/asteroides/play` y `/hall-of-fame`.
- [ ] No queda ninguna referencia a `GAMES` ni a `seededScores`.

**Base de datos**

- [ ] `games` tiene 9 filas y solo `asteroides` es `playable`.
- [ ] Las dos tablas tienen RLS activado y los avisos de seguridad de Supabase no señalan ninguna de las tablas o vistas nuevas.
- [ ] Con la clave publicable, fallan: escribir en `games`, actualizar o borrar en `scores`, e insertar en `scores` un juego no jugable, un nombre vacío o de 11 caracteres, o una puntuación 0.
- [ ] Con la clave publicable, falla insertar en `scores` indicando `created_at`.

**Catálogo**

- [ ] La biblioteca muestra los mismos 9 juegos, en el mismo orden y con los mismos textos que antes.
- [ ] La búsqueda y el filtro por categoría funcionan como antes.
- [ ] La portada muestra los mismos 6 juegos.
- [ ] `/games/no-existe` muestra la pantalla 404.

**Guardado**

- [ ] Un invitado ve el enlace a `/auth` y no puede guardar.
- [ ] Con sesión, guardar inserta una fila con el nombre de sesión y la puntuación del modal.
- [ ] Tras guardar no se puede volver a guardar la misma partida.
- [ ] Los juegos sin `playable` no muestran el formulario de guardado.
- [ ] Sin conexión, el modal muestra `NO SE PUDO GUARDAR` y al reintentar con conexión guarda una sola fila.

**Clasificaciones**

- [ ] Sin puntuaciones, el detalle y el Salón muestran «Sé el primero en entrar al salón de la fama», sin nombres de ejemplo.
- [ ] Tras guardar, la marca aparece en `/games/asteroides` y en `/hall-of-fame` sin recargar la página.
- [ ] Dos partidas del mismo nombre dan una sola fila, con la puntuación más alta.
- [ ] «Partidas» de ASTEROIDES sube en 1 con cada guardado y «Mejor global» muestra el máximo.
- [ ] Con 1 o 2 puntuaciones, el podio se ve completo, con `---` en los puestos libres.
- [ ] «Tu mejor marca» muestra el puesto y la puntuación correctos, también fuera del top 12.
- [ ] Con un nombre sin puntuaciones, o como invitado, no aparece la fila «Tu mejor marca».

**Errores**

- [ ] Con la URL de Supabase inválida en `npm run dev`, las pantallas del catálogo muestran el error con botón de reintentar.
- [ ] Si falla solo la consulta de puntuaciones, el detalle sigue mostrando el juego y un aviso en la clasificación.

## Decisiones

- **Sí:** una sola spec para juegos y puntuaciones. Decisión del usuario, frente a dividirla en dos.
- **Sí:** `games` es la fuente del catálogo. **No:** tabla solo como referencia de `scores`, porque habría dos listas que sincronizar.
- **Sí:** solo guarda quien tiene sesión simulada, con el nombre de sesión fijo. Decisión del usuario. La base no puede comprobar esa sesión: el límite es solo de interfaz.
- **No:** autenticación real antes. Va en su propia spec.
- **Sí:** Server Action para guardar. Valida en el servidor y refresca la clasificación. **No:** insertar desde el navegador.
- **Sí:** guardar todas las partidas y mostrar la mejor de cada nombre. «Partidas» se calcula de ahí.
- **Sí:** «partidas» significa puntuaciones guardadas. Las partidas de invitados o sin guardar no cuentan.
- **Sí:** estado vacío. **No:** puntuaciones de ejemplo, ni sembradas en la base ni generadas.
- **Sí:** vistas en SQL para la mejor marca, el puesto y las cifras. Evita traer todas las puntuaciones para calcularlo en la app.
- **Sí:** consultas cacheadas con `use cache` y `updateTag`, el modelo de `cacheComponents`.
- **Sí:** error en cada zona. **No:** catálogo de reserva en local.
- **No:** la portada con actividad real. Sus datos de ejemplo se quedan.
- **Sí:** tipos generados de la base. La SPEC 04 los dejó para cuando hubiera tablas.

## Riesgos

| Riesgo                                                                                  | Mitigación                                                                                                       |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Con la clave publicable, que es pública, cualquiera puede insertar puntuaciones falsas. | Se acepta hasta tener autenticación. Las restricciones limitan los valores y las filas se borran desde el panel. |
| Dos personas con el mismo nombre comparten marca.                                       | Se acepta hasta tener autenticación.                                                                             |
| El build y la app dependen de Supabase. Un proyecto pausado rompe el build.             | Documentarlo en `CLAUDE.md`. Reactivar el proyecto antes de compilar.                                            |
| Con `cacheComponents`, `generateStaticParams` vacío hace fallar el build.               | La migración carga los juegos antes de que la app los lea.                                                       |
| Un cambio del catálogo en la base tarda en verse por la caché.                          | Se acepta. Se actualiza al revalidar o al desplegar.                                                             |
| La portada muestra puntuaciones de ejemplo que no coinciden con las reales.             | Se acepta por decisión del usuario. Queda para otra spec.                                                        |

## Lo que **no** entra en esta spec

- Autenticación real.
- Protección contra trampas.
- Actividad real en la portada.
- Panel de administración de juegos.
- Hacer jugables los otros 8 juegos.
- Actualización en vivo.
- `proxy.ts` y Supabase en local.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
