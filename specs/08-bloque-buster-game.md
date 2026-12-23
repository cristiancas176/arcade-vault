# SPEC 08 — Tercer juego jugable: BLOQUE BUSTER

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-22
> **Objetivo:** Hacer jugable BLOQUE BUSTER (`/games/bloque-buster/play`) con su leaderboard, portando a TypeScript el juego de `references/started-games/04-arkanoid/`.

## Alcance

**Dentro:**

- Activar la maqueta `bloque-buster` con `playable = true`, por migración. No cambian su `id`, textos, categoría, color, portada ni posición.
- `components/bloque-buster-game.tsx`: todo el juego en un componente (niveles, sprites, bucle y canvas).
- Jugabilidad de la referencia: paleta, pelota, los 5 niveles con su velocidad, 3 vidas, 10 puntos por bloque y explosión al romperlo.
- Saque con Espacio o clic al empezar, tras perder una vida y al cambiar de nivel.
- Paleta con `←` `→` y con el ratón.
- Spritesheet y los dos sonidos originales, en `public/games/bloque-buster/`.
- Cartel de inicio «PULSA ESPACIO PARA EMPEZAR».
- HUD de React con puntuación, vidas y nivel. PAUSA, `P`, FIN, pausa al cambiar de pestaña y modal de fin de partida.
- Documentación en `CLAUDE.md` y `README.md`, con crédito a Petraheim, autor del spritesheet.

**Fuera de alcance (para futuras specs):**

- Selector de nivel en la pausa y tecla Escape.
- Carteles de GAME OVER y de victoria en el canvas.
- Ángulo de rebote según el punto de impacto.
- Botón o tecla para silenciar.
- Controles táctiles, mando y teclas configurables.
- Power-ups, niveles nuevos y otras mejoras de jugabilidad.
- Autenticación real y protección contra trampas.
- Los otros 6 juegos sin jugar del catálogo.
- Tests automáticos.

## Modelo de datos

No hay tablas, columnas ni vistas nuevas, así que no se regenera `lib/supabase/database.types.ts`. Hay una migración en `supabase/migrations/`, con el nombre `<versión que registre Supabase>_bloque_buster_playable.sql`, aplicada con el MCP de Supabase:

```sql
update public.games set playable = true where id = 'bloque-buster';
```

El leaderboard no necesita código nuevo: con `playable = true` funcionan el guardado, el top 10 del detalle y el Salón de la Fama.

### Componente `BloqueBusterGame`

Usa `GameProps` y `GameControls` de `components/game-contract.ts`, sin cambios.

| `id`            | Componente         | Cifras iniciales               |
| --------------- | ------------------ | ------------------------------ |
| `bloque-buster` | `BloqueBusterGame` | `score: 0, lives: 3, level: 1` |

### Reglas del juego

| Aspecto         | Valor                                                                            |
| --------------- | -------------------------------------------------------------------------------- |
| Canvas          | 800×600, multiplicado por `devicePixelRatio`, fondo negro                        |
| Paleta          | 81×14 en `y = 560`, 400 px/s con teclado                                         |
| Pelota          | 16×16. Velocidad (200, −300) px/s por el multiplicador del nivel                 |
| Multiplicadores | 1,00 / 1,10 / 1,21 / 1,33 / 1,46                                                 |
| Bloques         | Rejilla de 10×6, de 64×24, desde (80, 80)                                        |
| Niveles         | Completo, pirámide, ajedrez, huecos y marco con cruz, como en `levels.js`        |
| Rebotes         | Paredes, techo y paleta (solo se invierte la velocidad). Un bloque por fotograma |
| Puntos          | 10 por bloque                                                                    |
| Explosión       | 4 fotogramas en 150 ms. Los bloques grises usan los rojos                        |
| Vidas           | 3. Se pierde una si la pelota cae por abajo                                      |
| Cambio de nivel | Inmediato al romper el último bloque                                             |
| Fin             | 0 vidas, último bloque del nivel 5 o botón FIN                                   |

La pelota espera sobre la paleta, y la sigue, hasta el saque.

El canvas conserva la puntuación, el nivel y las vidas que pinta la referencia durante la partida.

### Controles

| Entrada                | Acción                                               |
| ---------------------- | ---------------------------------------------------- |
| `←` / `→` (mantenidas) | Mover la paleta                                      |
| Ratón sobre el canvas  | Mover la paleta                                      |
| `Espacio`              | Empezar (`idle`) o sacar. No se repite al mantenerlo |
| Clic en el canvas      | Sacar (no empieza la partida)                        |
| `P`                    | Pausa (la gestiona el reproductor)                   |

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/` (en especial `preserving-ui-state.md`). `references/started-games/04-arkanoid/` no se modifica.

1. **Assets.** Copiar `spritesheet-breakout.png`, `ball-bounce.mp3` y `break-sound.mp3` a `public/games/bloque-buster/`.
2. **Piezas del juego.** Crear `components/bloque-buster-game.tsx` con las constantes, los 5 niveles, los recortes del spritesheet, las colisiones y el dibujo.
3. **Bucle y fases.** En el mismo archivo: estado dentro del `useEffect`, fases, saque, teclado, ratón, sonidos, cartel de inicio, bucle con `requestAnimationFrame` y limpieza.
   - **Verificación:** `npm run lint` y `npx tsc --noEmit` sin errores.
4. **Registro.** Añadir `bloque-buster` a `components/game-registry.ts`. Sigue mostrando la maqueta porque en la base aún no es `playable`.
5. **Catálogo.** Crear y aplicar la migración. Reiniciar `npm run dev` para ver el cambio sin esperar a la caché.
   - **Verificación:** `/games/bloque-buster/play` se juega y se puede guardar la puntuación.
6. **Documentación.** En `CLAUDE.md`: tres juegos jugables y `bloque-buster-game.tsx`. En `README.md`: controles y puntuación de BLOQUE BUSTER, crédito al juego de origen y a Petraheim.

Reglas del componente:

- Nada global: la limpieza del efecto cancela el bucle, quita los listeners y detiene el audio (`<Activity>` oculta la ruta).
- Los callbacks y `paused` se leen mediante refs, para que el bucle no se reinicie.
- El canvas se centra en el marco 4:3 sin deformar, y la posición del ratón se convierte a coordenadas lógicas.
- `preventDefault` solo en las teclas del juego, en `idle` y `playing`, y nunca con el foco en un campo de texto.
- Las teclas con `Ctrl`, `Meta` o `Alt` se ignoran.
- En pausa no se procesan teclas ni ratón. Al reanudar se descarta el primer `dt`, y el `dt` máximo es de 50 ms.
- Si el navegador rechaza reproducir un sonido, el juego sigue sin errores.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias y `references/started-games/` no cambia.
- [ ] En `games`, solo `asteroides`, `caida` y `bloque-buster` tienen `playable = true`.
- [ ] Sin errores en la consola en `/games/bloque-buster` y `/games/bloque-buster/play`.

**Juego**

- [ ] `/games/bloque-buster/play` muestra el cartel de inicio y la pelota no se mueve.
- [ ] El Espacio que empieza la partida no saca la pelota.
- [ ] Espacio o clic sacan la pelota.
- [ ] `←`, `→` y el ratón mueven la paleta, que no sale del canvas.
- [ ] La pelota rebota en las paredes, el techo y la paleta.
- [ ] Romper un bloque suma 10, muestra la explosión y suena.
- [ ] Los rebotes suenan.
- [ ] Al caer la pelota se pierde una vida y la pelota vuelve a la paleta.
- [ ] Al romper el último bloque de un nivel carga el siguiente, con la pelota en la paleta y más velocidad.
- [ ] Los 5 niveles muestran sus patrones.
- [ ] Flechas y Espacio no desplazan la página mientras se juega.
- [ ] El canvas se ve sin deformar a 1280 px y a 375 px de ancho.

**HUD, pausa y fin**

- [ ] El HUD de React muestra puntuación, vidas y nivel, y coincide con el canvas.
- [ ] PAUSA, `P` y cambiar de pestaña congelan el juego. REANUDAR sigue sin salto.
- [ ] Perder las 3 vidas, completar el nivel 5 o pulsar FIN abre el modal con la puntuación.
- [ ] El canvas no muestra carteles de fin ni selector de nivel.
- [ ] JUGAR DE NUEVO empieza de cero: nivel 1, 3 vidas y 0 puntos.
- [ ] Con el modal abierto, el juego no reacciona a las teclas ni al ratón.

**Leaderboard y navegación**

- [ ] Sin puntuaciones se ve «Sé el primero en entrar al salón de la fama».
- [ ] Con sesión, guardar muestra la marca en `/games/bloque-buster` y en el Salón sin recargar.
- [ ] Como invitado solo aparece el enlace a `/auth`.
- [ ] Salir y volver muestra el cartel de inicio, sin pausa ni modal, sin sonidos y sin duplicar el juego.
- [ ] ASTEROIDES y CAÍDA se juegan y puntúan igual que antes.

## Decisiones

- **Sí:** activar la maqueta `bloque-buster` con su ficha actual. **No:** entrada nueva, porque quedarían dos juegos casi iguales.
- **Sí:** flechas y ratón, como la referencia. **No:** controles táctiles.
- **Sí:** saque con Espacio o clic. La referencia saca sola y no da tiempo a reaccionar.
- **Sí:** rebote fiel a la referencia. **No:** ángulo según el impacto.
- **Sí:** completar el nivel 5 termina la partida. **No:** volver al nivel 1, porque la partida no tendría fin.
- **Sí:** sonidos sin control de silencio.
- **No:** selector de nivel, porque permitiría inflar la puntuación del leaderboard.
- **Sí:** spritesheet original.
- **No:** carteles de fin en el canvas. Lo muestra el modal, que dice «FIN DEL JUEGO» tanto al ganar como al perder. CAÍDA sí los tiene.
- **Sí:** las cifras salen dos veces (canvas y React), como en la referencia y en los otros juegos.
- **No:** código nuevo para el leaderboard. Basta `playable`.
- **No:** motor o `CanvasGame` genérico compartido.

## Riesgos

| Riesgo                                                                                                   | Mitigación                                                                   |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Sin ángulo variable, la pelota puede repetir trayectoria y dejar bloques muy difíciles de alcanzar.      | Se acepta por decisión del usuario. FIN permite cerrar la partida y guardar. |
| Sin cartel en el canvas, la victoria no se distingue de la derrota.                                      | Se acepta por decisión del usuario.                                          |
| La base es remota y compartida. Una versión desplegada sin el juego en el registro mostraría la maqueta. | Desplegar el registro (paso 4) junto con la migración o antes.               |
| El catálogo está cacheado durante horas.                                                                 | Reiniciar `npm run dev` o volver a desplegar.                                |
| El spritesheet no carga.                                                                                 | No empezar la partida hasta que cargue y registrar el error en la consola.   |
| Listeners, bucle o audio vivos con la ruta oculta.                                                       | Se crean y se limpian en un `useEffect`.                                     |

## Lo que **no** entra en esta spec

- Selector de nivel, carteles de fin y silencio.
- Controles táctiles, mando y teclas configurables.
- Autenticación real y protección contra trampas.
- Hacer jugables los otros 6 juegos.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
