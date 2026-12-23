# SPEC 07 — Segundo juego jugable: CAÍDA

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-22
> **Objetivo:** Hacer jugable CAÍDA (`/games/caida/play`) con su leaderboard, portando a TypeScript el juego de `references/started-games/03-tetris/`.

## Alcance

**Dentro:**

- Activar la maqueta `caida`: `playable = true` por migración. No cambian su `id`, textos, categoría, color, portada ni posición.
- Generalizar el reproductor para que admita varios juegos, cada uno con sus cifras de HUD. ASTEROIDES no cambia de comportamiento.
- `components/caida-game.tsx`: todo el juego en un componente (utilidades, bucle y canvas).
- Misma jugabilidad que la referencia: las 7 piezas clásicas y la «tuerca», giro con desplazamiento junto a las paredes, pieza fantasma, vista de la siguiente, bajada suave, caída instantánea, limpieza de líneas, niveles y puntuación.
- Canvas de 800×600 con el tablero centrado y un panel con la siguiente pieza, puntuación, líneas y nivel.
- Cartel de inicio «PULSA ESPACIO PARA EMPEZAR».
- Cartel «GAME OVER» con la puntuación en el canvas, y encima el modal de fin de partida de la plataforma.
- HUD de React con puntuación, líneas y nivel. PAUSA, `P`, FIN y pausa al cambiar de pestaña.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Tema claro y oscuro, y su `localStorage`.
- Botón «Reiniciar» en el canvas: se reinicia con JUGAR DE NUEVO.
- Sonido y música.
- Reserva de pieza, sistema de bolsa, giro antihorario y otras mejoras de jugabilidad.
- Controles táctiles, mando y teclas configurables.
- Autenticación real y protección contra trampas.
- Los otros 7 juegos del catálogo.
- Tests automáticos y pruebas con Playwright.

## Modelo de datos

No hay tablas, columnas ni vistas nuevas, así que no se regenera `lib/supabase/database.types.ts`. Hay una migración en `supabase/migrations/`, con el nombre `<versión que registre Supabase>_caida_playable.sql`, aplicada con el MCP de Supabase:

```sql
update public.games set playable = true where id = 'caida';
```

El leaderboard no necesita código nuevo: con `playable = true` funcionan el guardado, el top 10 del detalle y el Salón de la Fama.

### Contrato común de los juegos (`components/game-contract.ts`)

```ts
export type GamePhase = "idle" | "playing" | "gameover";

/** Cifras del HUD. El reproductor solo pinta `lives` y `lines` si existen. */
export type PlayStats = {
  score: number;
  level: number;
  lives?: number;
  lines?: number;
};

export type GameControls = {
  start(): void; // idle → playing
  restart(): void; // partida nueva, directa a playing
  end(): void; // playing → gameover (botón FIN)
};

export type GameProps = {
  ref: React.Ref<GameControls>;
  paused: boolean;
  onStats: (stats: PlayStats) => void; // cuando cambia algún valor
  onPhase: (phase: GamePhase) => void; // cuando cambia la fase
  onGameOver: (finalScore: number) => void; // una vez por partida
};
```

El nombre `PlayStats` evita el choque con `GameStats` de `lib/scores.ts`. Estos tipos sustituyen a `AsteroidsPhase`, `AsteroidsStats`, `AsteroidsControls` y `AsteroidsGameProps`.

### Registro (`components/game-registry.ts`)

| `id`         | Componente      | Cifras iniciales               |
| ------------ | --------------- | ------------------------------ |
| `asteroides` | `AsteroidsGame` | `score: 0, lives: 3, level: 1` |
| `caida`      | `CaidaGame`     | `score: 0, lines: 0, level: 1` |

El reproductor trata un juego como real solo si `game.playable` es `true` **y** está en el registro. Si no, muestra la maqueta.

### Reglas del juego

| Aspecto            | Valor                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------- |
| Tablero            | 10 columnas × 20 filas                                                                  |
| Piezas             | I, O, T, S, Z, J, L y «tuerca» (anillo de 3×3), cada una con probabilidad 1/8           |
| Colores            | Los 8 de `COLORS` en `game.js`, en el mismo orden                                       |
| Aparición          | Fila 0, columna `5 - floor(ancho / 2)`                                                  |
| Giro               | Horario, probando desplazamientos `0, -1, 1, -2, 2`                                     |
| Puntos por líneas  | 100 / 300 / 500 / 800 por 1 / 2 / 3 / 4, multiplicado por el nivel previo a la limpieza |
| Bajada suave       | 1 punto por fila. Si la pieza no puede bajar, se fija                                   |
| Caída instantánea  | 2 puntos por fila recorrida, y la pieza se fija al momento                              |
| Nivel              | `floor(líneas / 10) + 1`                                                                |
| Intervalo de caída | `max(100, 1000 - (nivel - 1) × 90)` ms                                                  |
| Pieza fantasma     | Opacidad 0,2                                                                            |
| Fin                | La pieza nueva choca al aparecer, o se pulsa FIN. No hay victoria                       |

### Canvas

Resolución lógica 800×600, multiplicada por `devicePixelRatio`, con fondo oscuro (`#1a1a25`) y rejilla `#22222e`.

| Zona            | Contenido                                                                  |
| --------------- | -------------------------------------------------------------------------- |
| Tablero         | 280×560, celdas de 28 px, centrado (esquina superior izquierda en 260, 20) |
| Panel           | A la derecha: `SIGUIENTE` (4×4 celdas), `PUNTUACIÓN`, `LÍNEAS` y `NIVEL`   |
| Fase `idle`     | Tablero vacío con `CAÍDA`, `PULSA ESPACIO PARA EMPEZAR` y los controles    |
| Fase `gameover` | Última escena atenuada, con `GAME OVER` y `Puntuación: N`                  |

### Teclado

| Tecla     | Acción                               | Se repite al mantenerla |
| --------- | ------------------------------------ | ----------------------- |
| `←` / `→` | Mover                                | Sí                      |
| `↑` / `X` | Girar                                | Sí                      |
| `↓`       | Bajada suave                         | Sí                      |
| `Espacio` | Empezar (`idle`) o caída instantánea | No                      |
| `P`       | Pausa (la gestiona el reproductor)   | No                      |

La repetición es la del sistema operativo, como en la referencia. La pulsación de Espacio que empieza la partida no suelta la primera pieza.

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/` (en especial `preserving-ui-state.md`). `references/started-games/03-tetris/` no se modifica.

1. **Contrato común.** Crear `components/game-contract.ts` y usar sus tipos en `asteroids-game.tsx` y `game-player.tsx`.
   - **Verificación:** ASTEROIDES se juega igual.
2. **Reproductor general.** Crear `components/game-registry.ts` con `asteroides`. `game-player.tsx` deja de importar juegos concretos, toma las cifras iniciales del registro y pinta las casillas según las cifras presentes.
   - **Verificación:** ASTEROIDES muestra puntuación, vidas y nivel, y las maquetas siguen como antes.
3. **Piezas del juego.** Crear `components/caida-game.tsx` con las constantes y las funciones puras portadas de `game.js` (tablero, colisión, giro, limpieza de líneas, pieza fantasma) y el dibujo.
4. **Bucle y fases.** En el mismo archivo: estado dentro del `useEffect`, fases, teclado, carteles de inicio y de fin, bucle con `requestAnimationFrame` y limpieza.
   - **Verificación:** `npm run lint` y `npx tsc --noEmit` sin errores.
5. **Registro.** Añadir `caida` al registro. Sigue mostrando la maqueta porque en la base aún no es `playable`.
6. **Catálogo.** Crear y aplicar la migración. Reiniciar `npm run dev` para ver el cambio sin esperar a la caché.
   - **Verificación:** `/games/caida/play` se juega y se puede guardar la puntuación.
7. **Documentación.** En `CLAUDE.md`: dos juegos jugables, contrato, registro y `caida-game.tsx`. En `README.md`: controles y puntuación de CAÍDA, y crédito al juego de origen.

Reglas del componente:

- Nada global: la limpieza del efecto cancela el bucle y quita los listeners (`<Activity>` oculta la ruta).
- Los callbacks y `paused` se leen mediante refs, para que el bucle no se reinicie.
- `preventDefault` solo en las teclas del juego, en `idle` y `playing`, y nunca con el foco en un campo de texto.
- Las teclas con `Ctrl`, `Meta` o `Alt` se ignoran.
- En pausa no se procesan teclas ni avanza la caída. Al reanudar se descarta el primer `dt`, y el `dt` máximo es de 50 ms.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias y `references/started-games/` no cambia.
- [ ] `game-player.tsx` no importa ningún juego concreto.
- [ ] En `games`, solo `asteroides` y `caida` tienen `playable = true`.
- [ ] Sin errores en la consola en `/games/caida`, `/games/caida/play` y `/games/asteroides/play`.

**Juego**

- [ ] `/games/caida/play` muestra el cartel de inicio y ninguna pieza cae hasta pulsar Espacio.
- [ ] El Espacio que empieza la partida no suelta la primera pieza.
- [ ] `←` y `→` mueven, `↑` y `X` giran (también pegado a una pared), y ninguna pieza sale del tablero ni se solapa.
- [ ] `↓` baja una fila y suma 1. Espacio suelta la pieza y suma 2 por fila recorrida.
- [ ] Mantener Espacio pulsado suelta una sola pieza.
- [ ] La pieza fantasma marca dónde caerá y `SIGUIENTE` muestra la pieza que sale después.
- [ ] La tuerca aparece, y su hueco central queda vacío al fijarse.
- [ ] Limpiar 1, 2, 3 o 4 líneas suma 100, 300, 500 u 800 por el nivel.
- [ ] Cada 10 líneas sube el nivel y las piezas caen más rápido.
- [ ] Flechas y Espacio no desplazan la página mientras se juega.
- [ ] El tablero se ve nítido y sin deformar a 1280 px y a 375 px de ancho.

**HUD, pausa y fin**

- [ ] El HUD de React muestra puntuación, líneas y nivel, sin vidas, y coincide con el panel del canvas.
- [ ] PAUSA, `P` y cambiar de pestaña congelan el juego. REANUDAR sigue sin salto.
- [ ] PAUSA y FIN están deshabilitados en el cartel de inicio y tras el fin.
- [ ] Al llenarse el tablero, o con FIN, el canvas muestra `GAME OVER` y la puntuación, y se abre el modal con la misma cifra.
- [ ] El canvas no tiene botón «Reiniciar».
- [ ] JUGAR DE NUEVO empieza otra partida al instante: tablero vacío, 0 puntos, 0 líneas, nivel 01.
- [ ] Con el modal abierto, el juego no reacciona a las teclas.

**Leaderboard y navegación**

- [ ] Sin puntuaciones se ve «Sé el primero en entrar al salón de la fama».
- [ ] Con sesión, guardar muestra la marca en `/games/caida` y en la pestaña CAÍDA del Salón sin recargar.
- [ ] Como invitado solo aparece el enlace a `/auth`.
- [ ] Salir y volver muestra el cartel de inicio, sin pausa ni modal, y no duplica el juego.
- [ ] ASTEROIDES se juega, puntúa y guarda igual que antes.
- [ ] Las otras 7 maquetas siguen con su HUD estático.

## Decisiones

- **Sí:** activar la maqueta `caida`. **No:** entrada nueva, porque quedarían dos juegos casi iguales.
- **Sí:** se llama CAÍDA y conserva sus textos, ficha y portada.
- **Sí:** un componente por juego con callbacks. El juego no conoce la plataforma.
- **Sí:** contrato y registro comunes, y la ruta `/games/[id]/play` de siempre. **No:** una página por juego.
- **No:** motor o `CanvasGame` genérico compartido.
- **Sí:** canvas de 800×600 con panel. Las cifras salen dos veces (canvas y React), como en ASTEROIDES.
- **Sí:** la tuerca se porta. Es parte del código de la referencia, aunque su README no la mencione.
- **Sí:** colores de la referencia. **No:** paleta neón ni tema claro.
- **Sí:** Espacio no se repite. Se aparta de la referencia para que mantenerlo no suelte varias piezas.
- **Sí:** `GAME OVER` en el canvas, como en la referencia, y el modal encima para guardar. **No:** botón «Reiniciar» duplicado. **No:** solo el cartel, porque el leaderboard quedaría vacío.
- **Sí:** cartel de inicio, aunque la referencia empieza sola. Evita que caigan piezas mientras carga la página.
- **No:** sonido. La referencia no lo tiene.
- **No:** código nuevo para el leaderboard. Basta `playable`.

## Riesgos

| Riesgo                                                                                                                                     | Mitigación                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| La base es remota y compartida. Si hay una versión desplegada anterior a esta spec, al aplicar la migración mostraría ASTEROIDES en CAÍDA. | Desplegar el reproductor general (paso 5) antes de aplicar la migración (paso 6). |
| El catálogo está cacheado durante horas y el cambio no se ve al momento.                                                                   | Reiniciar `npm run dev` o volver a desplegar.                                     |
| Generalizar el reproductor rompe ASTEROIDES.                                                                                               | Pasos 1 y 2 separados, con verificación, antes de tocar CAÍDA.                    |
| Listeners o bucle vivos con la ruta oculta.                                                                                                | Se crean y se limpian en un `useEffect`.                                          |
| El modal tapa el `GAME OVER` del canvas.                                                                                                   | Se acepta: es la combinación elegida.                                             |
| La tuerca deja un hueco difícil de rellenar.                                                                                               | Se acepta por decisión del usuario.                                               |

## Lo que **no** entra en esta spec

- Tema claro, sonido y mejoras de jugabilidad.
- Controles táctiles, mando y teclas configurables.
- Autenticación real y protección contra trampas.
- Hacer jugables los otros 7 juegos.
- Tests automáticos y pruebas con Playwright.

Cada uno de estos puntos, si llega, va en su propia spec.
