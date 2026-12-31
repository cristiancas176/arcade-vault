## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Variables de entorno

Crea un archivo `.env.local` en la raíz del proyecto (ya está en `.gitignore`, nunca lo subas al repositorio).

### Resend

El formulario de contacto de `/about` envía un correo con [Resend](https://resend.com):

```bash
RESEND_API_KEY=re_xxxxxxxxxxxxxxxx      # clave de la API de Resend (API Keys → Create API Key)
CONTACT_TO_EMAIL=tu-correo@ejemplo.com  # correo que recibe los mensajes
```

El remitente es `onboarding@resend.dev`, que no necesita dominio verificado pero **solo entrega al correo con el que se registró la cuenta de Resend**. Por eso `CONTACT_TO_EMAIL` tiene que ser ese mismo correo.

Si falta alguna de las dos variables, el formulario muestra un error genérico y el servidor indica en su salida cuál falta. Si `next dev` no detecta un cambio en `.env.local`, reinícialo.

### Supabase

Las cuentas, el catálogo de juegos y las puntuaciones se guardan en un proyecto de [Supabase](https://supabase.com):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co          # URL del proyecto
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx  # clave publicable
```

Los dos valores están en el panel de Supabase, en Project Settings → API Keys. Llegan al navegador y son públicos por diseño; no pongas ahí la clave secreta ni la `service_role`. Se fijan al compilar, así que después de cambiarlos reinicia `next dev` o vuelve a ejecutar `npm run build`.

El build también lee la base de datos: si falta una variable o el proyecto está pausado, `npm run build` falla.

## Base de datos

Los cambios de la base están en `supabase/migrations/` y se aplican en orden, por el nombre del archivo:

| Migración                                   | Qué crea                                                 |
| ------------------------------------------- | -------------------------------------------------------- |
| `20261222031518_games_and_scores.sql`       | Tablas `games` y `scores`, permisos, RLS y los 9 juegos  |
| `20261222031915_leaderboard_views.sql`      | Vistas `leaderboard` y `game_stats`                      |
| `20261222235317_caida_playable.sql`         | Activa CAÍDA como juego jugable                          |
| `20261223013444_bloque_buster_playable.sql` | Activa BLOQUE BUSTER como juego jugable                  |
| `20261223152747_serpentina_playable.sql`    | Activa SERPENTINA y cambia su descripción larga          |
| `20261228161700_ranaria_playable.sql`       | Activa RANARIA como juego jugable                        |
| `20261230151825_profiles.sql`               | Tabla `profiles` con el usuario de cada cuenta           |
| `20261230160247_scores_by_user.sql`         | Liga las puntuaciones a la cuenta y borra las anteriores |
| `20261231191016_revoke_rls_auto_enable.sql` | Impide ejecutar `rls_auto_enable()` desde la API         |

Para prepararlas en un proyecto nuevo, con la [CLI de Supabase](https://supabase.com/docs/guides/local-development):

```bash
npx supabase init                                # solo si no existe supabase/config.toml
npx supabase login
npx supabase link --project-ref <ref-del-proyecto>
npx supabase db push                             # aplica las migraciones pendientes
```

También puedes pegar cada archivo, en orden, en el SQL Editor del panel.

Después de cambiar el esquema, vuelve a generar los tipos en `lib/supabase/database.types.ts`:

```bash
npx supabase gen types typescript --linked > lib/supabase/database.types.ts
```

El código que usa la base está en `lib/`: `catalog.ts` y `score-queries.ts` (consultas con caché), `save-score.ts` (guardar puntuaciones), `username.ts` (regla del usuario), `or-null.ts` y `format-date.ts` (auxiliares) y `supabase/public.ts` (cliente sin cookies). La sesión se renueva en `proxy.ts`, que además redirige en las rutas de cuenta. Si no carga el catálogo, se muestra `app/error.tsx`.

## Cuentas

Se puede jugar sin cuenta; para guardar puntuaciones hay que iniciar sesión con correo y contraseña, con Google o con GitHub. Cada jugador aparece en las clasificaciones con un usuario único de 3 a 10 caracteres (`A-Z 0-9 _`). Con la sesión iniciada no se ven las pantallas de inicio de sesión ni de crear cuenta.

Esta configuración se hace una vez en el panel de Supabase, en Authentication. Ningún secreto va al repositorio.

1. **SMTP propio:** host `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña igual a una clave de la API de Resend y un remitente de un dominio verificado en Resend.
2. **Proveedor Email:** confirmación de correo activada y contraseña mínima de 8.
3. **URL Configuration:** Site URL `http://localhost:3000` y URL de redirección `http://localhost:3000/**`.
4. **Plantilla «Confirm signup»:** el enlace debe ser `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
5. **Google y GitHub:** crea una app OAuth en cada uno, usando como URL de callback la que muestra Supabase (termina en `/auth/v1/callback`), y pega su Client ID y su Secret en el proveedor.
6. **Rate Limits:** 10 peticiones cada 5 minutos por IP en «sign-ups (email/phone), sign-ins (OTP, magic link), recovery, resends and user updates». El límite de «sign-ins and token refreshes» se deja en 150, porque también cuenta las renovaciones de sesión que hace `proxy.ts`.

Para usar otra URL, como la de producción, hay que añadirla en los puntos 3 y 4. No hay recuperación de contraseña ni gestión de la cuenta.

## Juegos

### Controles táctiles

En móviles y tabletas (puntero táctil) ASTEROIDES, CAÍDA, BLOQUE BUSTER y SERPENTINA muestran sus botones bajo la pantalla (RANARIA todavía no tiene); en un PC, también en un portátil táctil con ratón o panel táctil, no aparecen. Se puede mantener pulsado y pulsar varios botones a la vez, y la partida se empieza con el botón de acción. Están pensados para el móvil en vertical (desde 375×667).

| Juego         | Direcciones                       | Acciones     |
| ------------- | --------------------------------- | ------------ |
| ASTEROIDES    | `◀` `▲` `▶`                       | DISPARO      |
| CAÍDA         | `◀` `▼` `▶` (repiten al mantener) | GIRAR y CAER |
| BLOQUE BUSTER | `◀` `▶`                           | SACAR        |
| SERPENTINA    | Cruceta `▲` `▼` `◀` `▶`           | EMPEZAR      |

### ASTEROIDES

Es el primer juego jugable (`/games/asteroides/play`). Es un port a TypeScript del clon de Asteroids de [Klerith/claude-asteroids](https://klerith.github.io/claude-asteroids/), cuya copia de partida está en `references/started-games/02-asteroids/`. Todo el juego está en `components/asteroids-game.tsx`.

Se empieza con Espacio desde el cartel de inicio. Se controla con teclado o con los botones táctiles.

Tiene tres skins, que se eligen en el HUD y solo cambian el aspecto: CLÁSICO (por defecto), NEÓN y RETRO. La elección se guarda en el navegador.

| Tecla     | Acción            |
| --------- | ----------------- |
| `←` `→`   | Rotar nave        |
| `↑`       | Propulsar         |
| `Espacio` | Disparar          |
| `P`       | Pausar y reanudar |

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |

Hay 3 vidas con invencibilidad al reaparecer, un nivel nuevo al limpiar todos los asteroides y un power-up cian `3x` de disparo triple durante 5 segundos. La partida se pausa sola si cambias de pestaña. Al terminar, quien haya iniciado sesión puede guardar su puntuación. Las clasificaciones del detalle del juego y del Salón de la Fama muestran la mejor marca de cada jugador.

### CAÍDA

Es el segundo juego jugable (`/games/caida/play`). Es un port a TypeScript del Tetris en JavaScript de `references/started-games/03-tetris/`. Todo el juego está en `components/caida-game.tsx`.

Se empieza con Espacio desde el cartel de inicio. Se controla con teclado o con los botones táctiles.

| Tecla     | Acción            |
| --------- | ----------------- |
| `←` `→`   | Mover la pieza    |
| `↑` `X`   | Girar             |
| `↓`       | Bajada suave      |
| `Espacio` | Caída instantánea |
| `P`       | Pausar y reanudar |

| Jugada            | Puntos                    |
| ----------------- | ------------------------- |
| 1 línea           | 100 × nivel               |
| 2 líneas          | 300 × nivel               |
| 3 líneas          | 500 × nivel               |
| 4 líneas          | 800 × nivel               |
| Bajada suave      | 1 por fila                |
| Caída instantánea | 2 por cada fila recorrida |

Además de las 7 piezas clásicas sale la «tuerca», un anillo de 3×3. El nivel sube cada 10 líneas y las piezas caen más rápido. La partida termina cuando una pieza nueva no cabe. La pausa al cambiar de pestaña y el guardado de la puntuación funcionan igual que en ASTEROIDES.

### BLOQUE BUSTER

Es el tercer juego jugable (`/games/bloque-buster/play`). Es un port a TypeScript del Arkanoid en JavaScript de `references/started-games/04-arkanoid/`. El spritesheet es obra de **Petraheim**. Todo el juego está en `components/bloque-buster-game.tsx`, y el spritesheet y los sonidos en `public/games/bloque-buster/`.

Tiene las mismas tres skins que ASTEROIDES (CLÁSICO, NEÓN y RETRO), con la elección compartida entre juegos.

Se empieza con Espacio desde el cartel de inicio. La pelota espera sobre la paleta hasta que se saca, al empezar, tras perder una vida y al cambiar de nivel. Se controla con teclado y ratón, o con los botones táctiles.

| Entrada          | Acción            |
| ---------------- | ----------------- |
| `←` `→` o ratón  | Mover la paleta   |
| `Espacio` o clic | Sacar la pelota   |
| `P`              | Pausar y reanudar |

Cada bloque vale 10 puntos. Hay 3 vidas y 5 niveles, cada uno con su patrón y la pelota más rápida. La partida termina al perder las 3 vidas, al romper el último bloque del nivel 5 o al pulsar FIN. La pausa al cambiar de pestaña y el guardado de la puntuación funcionan igual que en ASTEROIDES.

### SERPENTINA

Es el cuarto juego jugable (`/games/serpentina/play`). Es un Snake creado desde cero. Todo el juego está en `components/serpentina-game.tsx`.

Tiene las mismas tres skins que ASTEROIDES (CLÁSICO, NEÓN y RETRO), con la elección compartida entre juegos.

Las frutas en pixel art (`public/games/serpentina/fruits.png`) vienen del Snake de Google, obtenidas de [The Spriters Resource](https://www.spriters-resource.com/browser_games/googlesnakegame/). No consta ninguna licencia: sustitúyelas por arte propio antes de un uso público.

Se empieza con Espacio desde el cartel de inicio. Se controla con teclado o con los botones táctiles.

| Tecla           | Acción               |
| --------------- | -------------------- |
| `←` `↑` `↓` `→` | Cambiar de dirección |
| `P`             | Pausar y reanudar    |

Cada fruta vale 10 puntos y alarga la serpiente una celda. El nivel sube cada 5 frutas y la serpiente va más rápido, desde 8 hasta 18 celdas por segundo. Hay 3 vidas: se pierde una al chocar con un borde o con el cuerpo, y la serpiente reaparece en el centro y espera una flecha, conservando la puntuación y el nivel. La partida termina al perder las 3 vidas, al llenar el tablero o al pulsar FIN. La pausa al cambiar de pestaña y el guardado de la puntuación funcionan igual que en ASTEROIDES.

### RANARIA

Es el quinto juego jugable (`/games/ranaria/play`). Es un juego original de cruzar una carretera y un río: el personaje, el arte, los carriles y los niveles son propios. Tila, una rana mensajera, reparte cartas en cuatro nenúfares. Todo el juego está en `components/ranaria-game.tsx`, dibujado con el canvas y sin imágenes.

Se empieza con Espacio desde el cartel de inicio. Por ahora solo se controla con teclado: no tiene botones táctiles ni sonido.

| Tecla           | Acción             |
| --------------- | ------------------ |
| `←` `↑` `↓` `→` | Saltar una casilla |
| `P`             | Pausar y reanudar  |

| Acción                    | Puntos                                |
| ------------------------- | ------------------------------------- |
| Avanzar a una fila nueva  | 10                                    |
| Entregar en un nenúfar    | 100 + 10 × segundos enteros restantes |
| Completar los 4 nenúfares | 500                                   |

Hay 3 vidas y 30 segundos por intento. Se pierde una vida al ser atropellada, caer al agua, salir de la pantalla sobre una plataforma, fallar un nenúfar o quedarse sin tiempo. Cada nivel completado acelera los carriles, hasta el doble. La partida termina al perder las 3 vidas o al pulsar FIN. La pausa al cambiar de pestaña y el guardado de la puntuación funcionan igual que en ASTEROIDES.

Todavía no hay protección contra trampas: una cuenta puede enviar cualquier puntuación propia.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```
