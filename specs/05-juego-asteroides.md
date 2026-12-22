# SPEC 05 — Primer juego jugable: ASTEROIDES

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-21
> **Objetivo:** Añadir al catálogo el juego ASTEROIDES (`/games/asteroides`) y hacerlo jugable en el reproductor, portando a TypeScript el juego de `references/started-games/02-asteroids/`.

## Alcance

**Dentro:**

- Entrada nueva `asteroides` en el catálogo, **distinta de `rocas`**, que no se toca. Va la primera de `GAMES`.
- Portada: reutiliza `cover-rocas`, sin CSS nuevo.
- Un único componente `components/asteroids-game.tsx` con todo el juego (clases, bucle y canvas), portado de `game.js` con la misma jugabilidad: nave con inercia, disparo, asteroides de 3 tamaños que se parten, partículas, vidas con invencibilidad al reaparecer, niveles y power-up de disparo triple.
- Canvas dentro del marco CRT de `/games/asteroides/play`, en blanco sobre negro como el original, a 800×600 lógicos y escalado al marco 4:3.
- HUD de React con datos reales (puntuación, vidas y nivel), y el HUD del canvas se conserva. Los dos muestran lo mismo.
- Fases de la partida: cartel de inicio, jugando, pausa y fin.
- Botones PAUSA / REANUDAR y FIN con efecto real. Atajo `P` para pausar. Pausa automática si la pestaña deja de verse.
- Fin de partida (sin vidas o con FIN): se abre el modal de React con la puntuación real. JUGAR DE NUEVO empieza otra partida al instante.
- Al salir de la ruta, la partida se descarta (la próxima visita empieza en el cartel de inicio).
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Guardar la puntuación (`GUARDAR PUNTUACIÓN` sigue siendo solo una confirmación visual), `localStorage` o Supabase.
- Marcadores reales: las puntuaciones del detalle y del Salón de la Fama siguen siendo de ejemplo, sin relación con lo que se juega.
- Controles táctiles. En móvil el juego se ve, pero no se controla.
- Aspecto neón de la plataforma. El juego conserva los colores del original.
- OVNIs, sonido, música o mejoras de jugabilidad. Se porta lo que hace el original.
- Los otros 7 juegos del catálogo, incluido `rocas`: siguen con la maqueta estática actual.
- Mando o gamepad, teclas configurables.
- Tests automáticos (el proyecto no tiene corredor de tests) y pruebas con Playwright: ni se escriben ni se ejecutan como parte de esta spec.

## Modelo de datos

No hay datos persistentes. Hay una entrada de catálogo, un campo nuevo en `Game` y las props del componente del juego.

**Catálogo** (`lib/games.ts`):

```ts
export type Game = {
  // ...campos actuales
  /** true = tiene juego real en el reproductor; si no, se muestra la maqueta */
  playable?: boolean;
};

// Primera posición de GAMES:
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Parte asteroides y sobrevive a cada oleada.",
  long: "Tu nave triangular flota en un espacio sin bordes. Gira, propulsa y dispara para partir rocas gigantes en fragmentos cada vez más pequeños. Recoge el power-up de disparo triple y aguanta nivel tras nivel.",
  cat: "SHOOTER",
  cover: "cover-rocas", // la misma portada que ROCAS
  color: "cyan",
  best: 12850,   // dato de ejemplo
  plays: "8.7K", // dato de ejemplo
  playable: true,
}
```

Efectos de ponerlo el primero: la portada muestra `GAMES.slice(0, 6)`, así que ASTEROIDES entra y **ROCAS sale**: la portada pasa a mostrar ASTEROIDES, BLOQUE BUSTER, CAÍDA, SERPENTINA, GLOTÓN e INVASORES. También pasa a ser la pestaña inicial del Salón de la Fama. La semilla de las puntuaciones de ejemplo depende de `id.length`, no del índice, así que las demás no cambian.

**Componente** (`components/asteroids-game.tsx`, Client Component). Contiene todo el juego en un solo archivo: las clases, el estado, la entrada de teclado, `update`, `draw`, el bucle y el `<canvas>`. No hay carpeta `lib/asteroids/` ni archivos auxiliares.

```ts
export type AsteroidsPhase = "idle" | "playing" | "gameover";

export type AsteroidsStats = { score: number; lives: number; level: number };

/** Control imperativo, expuesto con la prop `ref` */
export type AsteroidsControls = {
  start(): void; // idle → playing
  restart(): void; // partida nueva, directa a playing
  end(): void; // playing → gameover (botón FIN)
};

export type AsteroidsGameProps = {
  ref: React.Ref<AsteroidsControls>;
  paused: boolean;
  onStats: (stats: AsteroidsStats) => void; // cuando cambia algún valor
  onPhase: (phase: AsteroidsPhase) => void; // cuando cambia la fase
  onGameOver: (finalScore: number) => void; // una vez por partida
};
```

Estructura del archivo:

| Parte                                             | Contenido                                                                                 |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Constantes y utilidades (nivel de módulo, puras)  | `W = 800`, `H = 600`, `RADII`, `SPEEDS`, `POINTS`, power-up, `wrap`, `dist`, `rand`, `randInt` |
| Clases (nivel de módulo, sin estado global)       | `Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`; reciben el contexto o las teclas que necesitan |
| Componente `AsteroidsGame`                        | `<canvas>`, y un `useEffect` que crea el estado de la partida, los listeners y el bucle, y los limpia al salir |

Reglas del port:

- Sin `canvas` ni estado de partida global: todo el estado vive dentro del `useEffect`. Dos montajes no comparten nada.
- Las props de callbacks y `paused` se leen mediante refs actualizadas en un efecto, para que el bucle no se reinicie cuando cambian.
- Mismos números del original (velocidades, tiempos, puntos 20 / 50 / 100, 3 vidas, 3 s de invencibilidad, `dt` máximo de 50 ms, ajuste `0.82` en colisión nave-asteroide).
- Resolución: el canvas usa `width = 800 * devicePixelRatio` y `ctx.setTransform` para dibujar siempre en coordenadas 800×600 (líneas nítidas al escalar).
- Se quita `drawOverlay('GAME OVER')` del canvas: el fin lo muestra el modal. Se añade un cartel de inicio (`ASTEROIDES` / `PULSA ESPACIO PARA EMPEZAR` / `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR`) en la fase `idle`, con asteroides a la deriva y sin nave.
- El HUD del canvas (SCORE, NIVEL, vidas, contador `3x`) se mantiene.
- En `gameover` la escena sigue viva (partículas se disipan) pero ya no se reinicia con Espacio.

Entrada de teclado (`window`):

- Teclas del juego: `ArrowLeft`, `ArrowRight`, `ArrowUp`, `Space`.
- Solo se hace `preventDefault` de esas teclas en fases `idle` y `playing`, y nunca si el foco está en un `input`, `textarea` o `select`. Así el modal puede escribir iniciales y pulsar botones con Espacio.
- Con la partida en pausa se ignoran. `blur` de la ventana y la limpieza del efecto vacían las teclas pulsadas.

**Otros componentes:**

- `components/game-player.tsx`: si `game.playable`, usa `<AsteroidsGame>` en lugar de `.game-arena`; si no, deja la maqueta como está. Guarda `stats`, `phase`, `paused` y `over`.
- `components/game-over-modal.tsx`: recibe `score: number` y lo muestra en `.final` en lugar del `0` fijo. Las maquetas pasan `0`.

## Plan de implementación

Reglas comunes:

- Antes de escribir código de Next.js, leer la guía correspondiente de `node_modules/next/dist/docs/` (la de `preserving-ui-state.md` para los efectos y el estado al navegar).
- Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`.
- Las clases del juego no dependen de React: solo el componente y sus efectos lo usan.
- `references/started-games/02-asteroids/` no se modifica: es la fuente.

1. **Catálogo.** Añadir `playable?: boolean` a `Game` y la entrada `asteroides` al principio de `GAMES`, con `cover: "cover-rocas"`. Comprobar que `/`, `/games`, `/games/asteroides`, `/games/asteroides/play` y `/hall-of-fame` cargan. El reproductor aún muestra la maqueta.
2. **Piezas del juego.** Crear `components/asteroids-game.tsx` con las constantes, las utilidades y las clases `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle` portadas de `game.js`, y un componente mínimo que dibuja el canvas. Verificar con `npx tsc --noEmit`.
3. **Bucle y fases.** En el mismo archivo, añadir dentro del `useEffect` el estado de la partida, las fases `idle`, `playing` y `gameover`, el teclado, `update`, `draw`, el cartel de inicio, el bucle con `requestAnimationFrame` y la limpieza. Verificar con `npx tsc --noEmit` y `npm run lint`.
4. **Canvas en el reproductor.** Usar `<AsteroidsGame>` en `game-player.tsx` cuando `game.playable`. Dentro de `.crt-screen` el canvas llena el área (`absolute inset-0 h-full w-full`). Se ve el cartel de inicio y se puede jugar con teclado. El HUD de React todavía no cambia.
5. **HUD y fases.** Conectar `onStats` y `onPhase` (y `onGameOver`): puntuación, vidas (`♥` por vida) y nivel con dos dígitos (`01`). PAUSA / REANUDAR y FIN solo se activan en la fase `playing`. Con `onGameOver` o con FIN se abre `GameOverModal` con la puntuación real (`score`). JUGAR DE NUEVO llama a `restart()`. Quitar el foco del botón tras pulsar PAUSA / REANUDAR, para que Espacio no lo reactive.
6. **Pausa completa.** La prop `paused` detiene `update` y deja el último fotograma. Añadir la tecla `P` (solo en fase `playing`, y no con foco en un campo de texto) y `visibilitychange`, que pausa si `document.hidden`. Al reanudar, el primer `dt` se descarta para que no haya salto.
7. **Salir y volver.** Con `<Activity>`, la limpieza del efecto cancela el bucle y quita los listeners al salir y el estado de React se reinicia en un `useLayoutEffect`, como ya hace `game-player.tsx`. Al volver, cartel de inicio, HUD en `0 / ♥ ♥ ♥ / 01`, sin pausa ni modal.
8. **Documentación.** En `CLAUDE.md`: actualizar la descripción del reproductor (hay un juego real, `asteroides`), describir `asteroids-game.tsx` (todo el juego en un componente), el campo `playable` y que el bucle se cancela al ocultar la ruta. En `README.md`: controles y puntuación de ASTEROIDES, y crédito al juego de origen.

## Criterios de aceptación

Los criterios del juego, el HUD y la navegación se comprueban a mano en el navegador. No hay pruebas automáticas ni de Playwright.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añade ninguna dependencia a `package.json`.
- [ ] `references/started-games/02-asteroids/` queda sin cambios (`git diff` vacío en esa carpeta).
- [ ] Todo el juego está en `components/asteroids-game.tsx`: no existe `lib/asteroids/`.
- [ ] Sin errores en la consola, tampoco de hidratación, en `/`, `/games`, `/games/asteroides`, `/games/asteroides/play` y `/hall-of-fame`.

**Catálogo**

- [ ] `/games/asteroides` carga con el título ASTEROIDES, la categoría SHOOTER y la portada `cover-rocas`.
- [ ] `/games/rocas` y `/games/rocas/play` siguen como antes, con la maqueta.
- [ ] `app/arcade-vault.css` no cambia.
- [ ] La biblioteca muestra 9 juegos, con ASTEROIDES el primero, y el filtro SHOOTER lo incluye.
- [ ] La portada muestra ASTEROIDES, BLOQUE BUSTER, CAÍDA, SERPENTINA, GLOTÓN e INVASORES.
- [ ] El Salón de la Fama abre en la pestaña ASTEROIDES.
- [ ] Los otros 7 reproductores (`/games/{id}/play`) siguen con la maqueta y el HUD estático, y su modal muestra `0`.

**Juego**

- [ ] `/games/asteroides/play` muestra el cartel de inicio con asteroides a la deriva, y nada se mueve por sí solo salvo ellos: no hay nave ni se pierden vidas.
- [ ] Pulsar Espacio empieza la partida: aparece la nave (parpadea 3 s) con 4 asteroides grandes.
- [ ] `←` y `→` giran, `↑` propulsa con inercia y llama, Espacio dispara con enfriamiento de 0,2 s. Los bordes envuelven.
- [ ] Destruir un asteroide grande suma 20 y lo parte en 2 medianos. Un mediano suma 50 y un pequeño 100, y el pequeño no se parte.
- [ ] Chocar con un asteroide quita una vida, la nave reaparece a los 2 s en el centro y parpadea.
- [ ] Limpiar todos los asteroides sube el nivel y genera `3 + nivel` asteroides.
- [ ] El power-up cian `3x` aparece, se recoge y da disparo triple durante 5 s, con el contador en el canvas.
- [ ] En escritorio, las flechas y Espacio no desplazan la página mientras se juega.
- [ ] La partida se ve con líneas nítidas a 1280 px y a 375 px de ancho, sin barras de desplazamiento horizontales (a 375 px solo se mira, no se controla).

**HUD, pausa y fin**

- [ ] El HUD de React y el del canvas muestran la misma puntuación, vidas y nivel durante toda la partida.
- [ ] El nombre del HUD es `INVITADO` o el del usuario de la sesión simulada.
- [ ] PAUSA y FIN están deshabilitados en el cartel de inicio y en el fin de partida.
- [ ] PAUSA (o la tecla `P`) congela el juego y muestra EN PAUSA. REANUDAR sigue sin salto brusco.
- [ ] Tras pulsar REANUDAR con el ratón, Espacio dispara y no vuelve a pausar.
- [ ] Cambiar de pestaña con la partida en marcha la deja en pausa al volver.
- [ ] Perder la última vida abre el modal FIN DEL JUEGO con la puntuación real, sin cartel GAME OVER en el canvas.
- [ ] FIN abre el mismo modal con la puntuación del momento.
- [ ] Con el modal abierto, el juego no reacciona a las teclas, y se pueden escribir iniciales con Espacio y flechas.
- [ ] GUARDAR PUNTUACIÓN muestra `▸ PUNTUACIÓN GUARDADA_` y no escribe nada en ningún sitio.
- [ ] JUGAR DE NUEVO cierra el modal y empieza otra partida al instante: 0 puntos, 3 vidas, nivel 01.
- [ ] Tras el fin de partida no quedan listeners duplicados: la velocidad de la nave y del disparo es la misma en la partida 1 que en la 5.

**Navegación**

- [ ] Salir con SALIR o la barra y volver a `/games/asteroides/play` muestra el cartel de inicio, HUD a cero, sin pausa ni modal.
- [ ] Con la ruta oculta no se ejecuta ningún `requestAnimationFrame` del juego, ni responde a las teclas.
- [ ] Ir y volver 5 veces no acelera el juego ni lo duplica.

## Decisiones

- **Sí:** entrada nueva `asteroides`. **No:** reutilizar o renombrar `rocas`: son juegos distintos y `rocas` sigue como maqueta.
- **Sí:** reutilizar la portada `cover-rocas`. Es una decisión del usuario: no hay CSS nuevo. Como contrapartida, las tarjetas de ASTEROIDES y ROCAS se ven iguales en la biblioteca.
- **Sí:** al principio de `GAMES`. Por eso entra en la portada y en la pestaña inicial del Salón, aunque saque a `rocas` de la portada.
- **Sí:** port a TypeScript en un único componente con todo dentro (clases, bucle y canvas). Es una decisión del usuario. **No:** iframe ni pegar el JS tal cual: el HUD de React, la pausa y el reinicio se enlazan mejor con callbacks, y los globales y listeners se filtrarían al navegar con `<Activity>`.
- **No:** carpeta `lib/asteroids/` con el motor separado. Aunque separar el motor de React lo haría más fácil de probar, se descarta por simplicidad: un archivo, un componente.
- **Sí:** dos HUD a la vez. Es una decisión del usuario, y por eso el canvas conserva sus cifras.
- **Sí:** el fin lo muestra el modal de React. **No:** el cartel `GAME OVER` del canvas, para tener un único flujo.
- **Sí:** cartel de inicio con Espacio. Evita perder una vida mientras se carga la página o se cambia de pestaña.
- **Sí:** atajo `P` y pausa por visibilidad, además del botón.
- **Sí:** aspecto del original (blanco sobre negro, power-up cian, llama naranja). **No:** estilo neón de la plataforma.
- **Sí:** puntuación solo visual. Guardado y marcadores van en una spec de Supabase.
- **No:** controles táctiles. Es otro diseño de interacción.
- **Sí:** campo `playable` en `Game`, en lugar de comparar el `id` dentro del reproductor. El siguiente juego solo lo marca y añade su componente.
- **No:** componente genérico `CanvasGame` ni motor compartido entre juegos. Se extrae cuando llegue el segundo juego de canvas. Razón: YAGNI, generalizar ahora sería abstraer sin un segundo caso de uso confirmado. El componente es específico de este juego, y lo único genérico es el campo `playable` de `Game`.
- **Sí:** mismo power-up de triple disparo que el original, aunque su README no lo menciona.
- **No:** pruebas con Playwright ni otras automáticas. Quedan fuera de alcance; la verificación es `lint`, `tsc`, `build` y una revisión manual en el navegador.
- **Sí:** el estado de la partida no sobrevive a la navegación, a diferencia de los filtros de la biblioteca. Una partida a medias en segundo plano no tiene sentido.

## Riesgos

| Riesgo                                                                                                             | Mitigación                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, la ruta se oculta con `<Activity>` y el bucle o los listeners seguirían vivos.              | El estado, los listeners y el bucle se crean y se limpian en un `useEffect`. Hay criterios para comprobar que no hay bucle ni teclas con la ruta oculta. |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco y Espacio lo activa de nuevo.                            | Quitar el foco del botón al pulsarlo y un criterio que lo comprueba.                                                          |
| Espacio y flechas desplazan la página, o interfieren con el modal.                                                 | `preventDefault` solo en `idle` y `playing`, y nunca con foco en un campo de texto.                                           |
| Teclas atascadas si la ventana pierde el foco con una flecha pulsada.                                              | Vaciar las teclas en `blur`, en pausa y en la limpieza del efecto.                                                                         |
| El canvas se ve borroso al escalarlo a pantallas grandes o de alta densidad.                                       | Resolución interna multiplicada por `devicePixelRatio`.                                                                       |
| Las reglas de lint de React se quejan al leer `ref` en el render, o al actualizar refs de callbacks.               | Las refs solo se leen y escriben en efectos y manejadores.                                |
| Las puntuaciones de ejemplo del Salón (50 000+) no se parecen a lo que se puede conseguir (cientos o pocos miles). | Se acepta: son de ejemplo hasta la spec de marcadores reales.                                                                 |
| Las tarjetas de ASTEROIDES y ROCAS comparten portada y se confunden en la biblioteca. | Se acepta por decisión del usuario. Una portada propia queda para otra spec. |
| Un `dt` grande al reanudar o volver a la pestaña hace saltar la escena.                                            | `dt` máximo de 50 ms y se descarta el primer fotograma tras reanudar.                                                         |

## Lo que **no** entra en esta spec

- Guardar puntuaciones y marcadores reales (`localStorage` o Supabase).
- Controles táctiles.
- Aspecto neón del juego.
- OVNIs, sonido y música.
- Hacer jugables los otros 7 juegos, incluido `rocas`.
- Mando y teclas configurables.
- Tests automáticos y pruebas con Playwright.

Cada uno de estos puntos, si llega, va en su propia spec.
