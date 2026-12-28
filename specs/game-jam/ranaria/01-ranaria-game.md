# SPEC JAM RANARIA 01 — RANARIA: quinto juego jugable, cruzar la autopista y el río

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-26
> **Objetivo:** Hacer jugable RANARIA (`/games/ranaria/play`) con su leaderboard, como un juego original de cruzar carretera y río creado desde cero.

## Alcance

RANARIA es un juego propio de Arcade Vault. Toma del género solo la mecánica de cruzar una carretera y un río saltando por casillas. El personaje, el arte, la disposición de carriles, los niveles y la música son originales: no se copian nombre, sprites, sonidos ni diseño de niveles de ningún juego comercial.

El personaje es **Tila**, una rana mensajera turquesa con una mochila coral, que reparte cartas en cuatro nenúfares.

**Dentro:**

- Activar la maqueta `ranaria` con `playable = true`, por migración. No cambian su `id`, textos, categoría, color, portada (`cover-rana`) ni posición (8).
- `components/ranaria-game.tsx`: todo el juego en un componente (carriles, funciones puras, dibujo y bucle).
- Tablero de 16×12 casillas: 4 carriles de autopista, una isla de descanso, 4 carriles de río y 4 nenúfares.
- Saltos por casilla, arrastre sobre las plataformas del río, atropello, caída al agua y tiempo límite.
- 3 vidas, puntuación por avance, entrega y nivel completado, y niveles con más velocidad.
- Arte dibujado con el canvas, sin imágenes.
- Cartel de inicio «PULSA ESPACIO PARA EMPEZAR».
- HUD de React con puntuación, vidas y nivel. PAUSA, `P`, FIN, pausa al cambiar de pestaña y modal de fin de partida.
- Documentación en `CLAUDE.md`, `README.md` y `references/implemented-games.md`.

**Fuera de alcance (para futuras specs):**

- Barrios con carriles distintos, hojas frágiles, garza, viento, noche y gotas de rocío: entran en la SPEC JAM RANARIA 02.
- Sonido, música, partículas, sacudida de pantalla, estiramiento del salto y ajuste de tolerancias: entran en la SPEC JAM RANARIA 03.
- `WASD`, controles táctiles, mando y teclas configurables.
- Carteles de fin de partida en el canvas.
- Autenticación real y protección contra trampas.
- Los demás juegos sin jugar del catálogo.
- Tests automáticos.

## Modelo de datos

No hay tablas, columnas ni vistas nuevas, así que no se regenera `lib/supabase/database.types.ts`. Hay una migración en `supabase/migrations/`, con el nombre `<versión que registre Supabase>_ranaria_playable.sql`, aplicada con el MCP de Supabase:

```sql
update public.games set playable = true where id = 'ranaria';
```

El leaderboard no necesita código nuevo: con `playable = true` funcionan el guardado, el top 10 del detalle y el Salón de la Fama.

### Componente `RanariaGame`

Usa `GameProps` y `GameControls` de `components/game-contract.ts`, sin cambios.

| `id`      | Componente    | Cifras iniciales               |
| --------- | ------------- | ------------------------------ |
| `ranaria` | `RanariaGame` | `score: 0, lives: 3, level: 1` |

### Tablero

Canvas lógico de 800×600, multiplicado por `devicePixelRatio`, en casillas de 50 px. La fila `f` ocupa de `y = f × 50` a `y = f × 50 + 50`.

| Filas | Zona      | Dibujo                                                           |
| ----- | --------- | ---------------------------------------------------------------- |
| 0     | Panel     | Barra de tiempo y rótulo `TIEMPO`                                |
| 1     | Meta      | Juncos, con 4 nenúfares centrados en `x` = 100, 300, 500 y 700   |
| 2-5   | Río       | Agua azul oscura y plataformas flotantes                         |
| 6     | Isla      | Franja de arena, segura                                          |
| 7-10  | Autopista | Asfalto con líneas discontinuas y vehículos con contorno de neón |
| 11    | Acera     | Salida. Tila aparece en la columna 8 (centro en `x = 425`)       |

### Carriles

Cada carril es un circuito de 1000 px. El objeto `i` de `n` tiene su borde izquierdo en `((fase + i × 1000 / n + dirección × velocidad × multiplicador × t) mod 1000) - 200`, con `mod` siempre positivo y `t` en segundos de juego.

| Fila | Objeto            | Dirección | Velocidad (px/s) | `n` | Ancho (px) | Fase |
| ---- | ----------------- | --------- | ---------------- | --- | ---------- | ---- |
| 2    | Manojos de cañas  | Derecha   | 75               | 3   | 120        | 50   |
| 3    | Barcas volcadas   | Izquierda | 50               | 2   | 200        | 100  |
| 4    | Balsas de corcho  | Derecha   | 90               | 4   | 100        | 0    |
| 5    | Troncos           | Izquierda | 60               | 3   | 150        | 0    |
| 7    | Furgones          | Izquierda | 70               | 3   | 100        | 50   |
| 8    | Patinetes         | Derecha   | 140              | 2   | 45         | 250  |
| 9    | Camiones cisterna | Izquierda | 100              | 2   | 150        | 100  |
| 10   | Coches compactos  | Derecha   | 80               | 3   | 70         | 0    |

`multiplicador = min(2, 1 + 0,1 × (nivel - 1))`.

### Reglas del juego

| Aspecto            | Valor                                                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Salto              | Una casilla (50 px) en 120 ms. Se guarda 1 salto en cola                                                                            |
| Límites            | Un salto que sacaría el centro de Tila del canvas o por debajo de la fila 11 se ignora                                              |
| Posición en tierra | Al aterrizar en las filas 6 a 11, `x` se ajusta al centro de columna más cercano                                                    |
| Atropello          | El rectángulo de Tila (30×30, también durante el salto) se solapa con un vehículo                                                   |
| Río                | Al aterrizar en las filas 2 a 5, el centro de Tila debe estar sobre una plataforma. Si no, cae al agua                              |
| Arrastre           | Sobre una plataforma, Tila se mueve con ella. Si su centro sale del canvas, pierde una vida                                         |
| Meta               | El centro de Tila cae a 30 px o menos del centro de un nenúfar libre. En otro punto de la fila 1, o en uno ocupado, pierde una vida |
| Tiempo             | 30 s por intento. Se reinicia al reaparecer. Al llegar a 0 se pierde una vida                                                       |
| Vidas              | 3                                                                                                                                   |
| Al perder una vida | 1 s de marca de choque o de salpicadura, con los carriles en marcha, y reaparece en la salida                                       |
| Al entregar        | El nenúfar queda ocupado y, tras 0,6 s, Tila reaparece en la salida                                                                 |
| Nivel completado   | Los 4 nenúfares ocupados: se vacían y sube 1 el nivel                                                                               |
| Fin                | 0 vidas o botón FIN. No hay victoria                                                                                                |

### Puntuación

| Acción                                                            | Puntos                                |
| ----------------------------------------------------------------- | ------------------------------------- |
| Llegar a una fila más alta que antes en el intento (filas 10 a 2) | 10                                    |
| Entregar en un nenúfar                                            | 100 + 10 × segundos enteros restantes |
| Completar el nivel                                                | 500                                   |

La puntuación es un entero y se limita a 10 000 000, el máximo de la tabla `scores`.

### Controles

| Entrada   | Acción                             | Se repite al mantenerla |
| --------- | ---------------------------------- | ----------------------- |
| Flechas   | Saltar una casilla                 | No                      |
| `Espacio` | Empezar (`idle`)                   | No                      |
| `P`       | Pausa (la gestiona el reproductor) | No                      |

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/` (en especial `preserving-ui-state.md`).

1. **Piezas del juego.** Crear `components/ranaria-game.tsx` con las constantes de tablero y carriles, las funciones puras (`objectLeft`, `hitsVehicle`, `findPlatform`, `findLilyPad`, `levelMultiplier`) y el dibujo (`drawBoard`, `drawVehicle`, `drawPlatform`, `drawTila`, `drawTimeBar`).
2. **Bucle y fases.** En el mismo archivo: estado dentro del `useEffect`, fases, teclado, salto y cola, vidas, tiempo, puntuación, `GameControls`, cartel de inicio, bucle con `requestAnimationFrame` y limpieza.
   - **Verificación:** `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Registro.** Añadir `ranaria` a `components/game-registry.ts`. Sigue mostrando la maqueta porque en la base aún no es `playable`.
4. **Catálogo.** Crear y aplicar la migración. Reiniciar `npm run dev` para ver el cambio sin esperar a la caché.
   - **Verificación:** `/games/ranaria/play` se juega y se puede guardar la puntuación.
5. **Documentación.** En `CLAUDE.md`: cinco juegos jugables y `ranaria-game.tsx`. En `README.md`: controles y puntuación de RANARIA, y que es un juego original. En `references/implemented-games.md`: la fila de `ranaria`.

Reglas del componente:

- Nada global: la limpieza del efecto cancela el bucle y quita los listeners (`<Activity>` oculta la ruta).
- Los callbacks y `paused` se leen mediante refs, para que el bucle no se reinicie.
- El canvas se centra en el marco 4:3 sin deformar (`object-contain`).
- `onStats` solo se llama cuando cambia la puntuación, las vidas o el nivel.
- `preventDefault` solo en las teclas del juego, en `idle` y `playing`, y nunca con el foco en un campo de texto.
- Las teclas con `Ctrl`, `Meta` o `Alt` se ignoran.
- En pausa no se procesan teclas, ni avanzan carriles ni tiempo. Al reanudar se descarta el primer `dt`, y el `dt` máximo es de 50 ms.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias ni archivos de imagen o audio.
- [ ] `game-player.tsx` y `components/game-contract.ts` no cambian.
- [ ] En `games`, `ranaria` tiene `playable = true` y el resto de filas no cambia.
- [ ] Sin errores en la consola en `/games/ranaria` y `/games/ranaria/play`.

**Juego**

- [ ] `/games/ranaria/play` muestra el cartel de inicio y el tiempo no corre hasta pulsar Espacio.
- [ ] Cada pulsación de flecha salta una casilla, y mantenerla no repite el salto.
- [ ] Tila no puede salir del tablero saltando.
- [ ] Un vehículo que toca a Tila le quita una vida.
- [ ] Aterrizar en el agua quita una vida.
- [ ] Sobre una plataforma, Tila se desplaza con ella, y perder el canvas por un lado quita una vida.
- [ ] La isla y la acera son seguras.
- [ ] Entregar en un nenúfar libre lo deja ocupado y suma 100 + 10 por segundo entero restante.
- [ ] Caer en un nenúfar ocupado o entre dos nenúfares quita una vida.
- [ ] Cada fila nueva suma 10 una sola vez por intento, y retroceder y volver no suma.
- [ ] Agotar los 30 s quita una vida.
- [ ] Con los 4 nenúfares ocupados se suman 500, se vacían, sube el nivel y los carriles van más rápido.
- [ ] Flechas y Espacio no desplazan la página mientras se juega.
- [ ] El canvas se ve nítido y sin deformar a 1280 px y a 375 px de ancho.

**HUD, pausa y fin**

- [ ] El HUD de React muestra puntuación, vidas y nivel en tiempo real.
- [ ] PAUSA, `P` y cambiar de pestaña congelan carriles y tiempo. REANUDAR sigue sin salto.
- [ ] Perder las 3 vidas o pulsar FIN abre el modal con la puntuación.
- [ ] JUGAR DE NUEVO empieza de cero: 3 vidas, nivel 01, 0 puntos y nenúfares libres.
- [ ] Con el modal abierto, el juego no reacciona a las teclas.

**Leaderboard y navegación**

- [ ] Sin puntuaciones se ve «Sé el primero en entrar al salón de la fama».
- [ ] Con sesión, guardar muestra la marca en `/games/ranaria` y en el Salón sin recargar.
- [ ] Como invitado solo aparece el enlace a `/auth`.
- [ ] Salir y volver muestra el cartel de inicio, sin pausa ni modal, y no duplica el juego.
- [ ] ASTEROIDES, CAÍDA, BLOQUE BUSTER y SERPENTINA se juegan y puntúan igual que antes.

## Decisiones

- **Sí:** activar la maqueta `ranaria`, que ya describe coches, río y nenúfares. **No:** entrada nueva, porque quedarían dos juegos casi iguales.
- **Sí:** juego original, con personaje, arte, carriles, niveles y música propios. **No:** nombre, sprites, sonidos o disposición de un juego comercial.
- **Sí:** 4 carriles de autopista, 4 de río y 4 nenúfares, en una disposición propia.
- **Sí:** arte dibujado con el canvas. **No:** spritesheet, porque no hay assets propios.
- **Sí:** el tiempo se dibuja en el canvas. **No:** añadir un campo de tiempo a `PlayStats`, porque obligaría a cambiar el contrato y el reproductor.
- **Sí:** las cifras de puntuación, vidas y nivel solo en el HUD de React.
- **Sí:** el fin lo muestra el modal de React. **No:** cartel en el canvas.
- **Sí:** flechas sin repetición, para que mantener una tecla no lance a Tila al agua.
- **Sí:** 3 vidas y 30 s por intento.
- **No:** código nuevo para el leaderboard. Basta `playable`.
- **No:** motor o `CanvasGame` genérico compartido.

## Riesgos

| Riesgo                                                                                                 | Mitigación                                                                                   |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Alguna combinación de carriles resulta imposible o demasiado fácil.                                    | Todos los números son constantes en un solo sitio y el multiplicador tiene tope de 2.        |
| La colisión en el borde de una plataforma se percibe injusta.                                          | Se prueba a mano. La tolerancia se ajusta en la SPEC JAM RANARIA 03.                         |
| El género recuerda a juegos comerciales.                                                               | Nombre, personaje, arte, disposición y sonido propios, y sin referencias a marcas en textos. |
| La base es remota y compartida. Una versión desplegada sin el juego en el registro muestra la maqueta. | Desplegar el registro (paso 3) junto con la migración o antes.                               |
| El catálogo está cacheado durante horas.                                                               | Reiniciar `npm run dev` o volver a desplegar.                                                |
| Listeners o bucle vivos con la ruta oculta.                                                            | Se crean y se limpian en un `useEffect`.                                                     |

## Lo que **no** entra en esta spec

- Barrios, hojas frágiles, garza, viento, noche y gotas (SPEC JAM RANARIA 02).
- Sonido, música y efectos visuales (SPEC JAM RANARIA 03).
- `WASD`, controles táctiles y mando.
- Autenticación real y protección contra trampas.
- Tests automáticos.
