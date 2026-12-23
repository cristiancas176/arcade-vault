# SPEC 09 — Cuarto juego jugable: SERPENTINA

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-23
> **Objetivo:** Hacer jugable SERPENTINA (`/games/serpentina/play`) con su leaderboard, como un Snake creado desde cero con las frutas de `references/templates/snake-assets/`.

## Alcance

**Dentro:**

- Activar la maqueta `serpentina` con `playable = true` y cambiar su descripción larga, por migración. No cambian su `id`, título, descripción corta, categoría, color, portada ni posición.
- `components/serpentina-game.tsx`: todo el juego en un componente (recortes de las frutas, bucle y canvas).
- Snake en un tablero de 20×15: crecer al comer, niveles con más velocidad y 3 vidas.
- Las 22 frutas y verduras en pixel art de `fruits.png`, en `public/games/serpentina/`.
- Cartel de inicio «PULSA ESPACIO PARA EMPEZAR».
- HUD de React con puntuación, vidas y nivel. PAUSA, `P`, FIN, pausa al cambiar de pestaña y modal de fin de partida.
- Documentación en `CLAUDE.md` y `README.md`, con el origen de las frutas.

**Fuera de alcance (para futuras specs):**

- Sonido y música.
- `WASD`, controles táctiles, mando y teclas configurables.
- Carteles de fin de partida en el canvas y cifras dibujadas en el canvas.
- Los estilos plano y fotográfico de `fruits.png`.
- Frutas con puntos o efectos distintos, obstáculos y bordes que se atraviesan.
- Autenticación real y protección contra trampas.
- Los otros 5 juegos sin jugar del catálogo.
- Tests automáticos.

## Modelo de datos

No hay tablas, columnas ni vistas nuevas, así que no se regenera `lib/supabase/database.types.ts`. Hay una migración en `supabase/migrations/`, con el nombre `<versión que registre Supabase>_serpentina_playable.sql`, aplicada con el MCP de Supabase:

```sql
update public.games
set playable = true,
    long_description = 'Una serpiente de luz recorre la grilla en busca de fruta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.'
where id = 'serpentina';
```

El leaderboard no necesita código nuevo: con `playable = true` funcionan el guardado, el top 10 del detalle y el Salón de la Fama.

### Componente `SerpentinaGame`

Usa `GameProps` y `GameControls` de `components/game-contract.ts`, sin cambios.

| `id`         | Componente       | Cifras iniciales               |
| ------------ | ---------------- | ------------------------------ |
| `serpentina` | `SerpentinaGame` | `score: 0, lives: 3, level: 1` |

### Reglas del juego

| Aspecto            | Valor                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------- |
| Canvas             | 800×600, multiplicado por `devicePixelRatio`, fondo oscuro con rejilla tenue           |
| Tablero            | 20 columnas × 15 filas, celdas de 40 px                                                |
| Serpiente          | Dibujada con el canvas, en verde, con la cabeza distinguible                           |
| Posición inicial   | 3 celdas en horizontal: cabeza en (10, 7), cuerpo en (9, 7) y (8, 7), hacia la derecha |
| Fruta              | Una a la vez, en una celda libre al azar, con un dibujo al azar entre los 22           |
| Crecimiento        | 1 celda por fruta                                                                      |
| Puntos             | 10 por fruta                                                                           |
| Nivel              | `floor(frutas comidas / 5) + 1`                                                        |
| Velocidad          | `min(18, 8 + nivel - 1)` celdas por segundo                                            |
| Vidas              | 3. Se pierde una al chocar con un borde o con el cuerpo                                |
| Celda de la cola   | Entrar en la celda que la cola deja en ese paso no es choque                           |
| Al perder una vida | Vuelve a la posición inicial y espera quieta hasta que se pulse una flecha válida      |
| Se conserva        | Puntuación, nivel, velocidad, frutas comidas y la fruta actual                         |
| Fruta tapada       | Si al reaparecer la fruta queda bajo la serpiente, se coloca en otra celda             |
| Victoria           | La serpiente ocupa las 300 celdas                                                      |
| Fin                | 0 vidas, victoria o botón FIN                                                          |

### Frutas

Los recortes van como constantes en el componente. Todos salen de la fila pixel art de `fruits.png`, con `y = 136` y `h = 160`.

`sprites.js` tiene bien las posiciones, pero casi todos sus nombres corresponden a otro dibujo. Se usan estos:

| Fruta     | `x`  | `w` | Fruta     | `x`  | `w` |
| --------- | ---- | --- | --------- | ---- | --- |
| Manzana   | 34   | 110 | Brócoli   | 1906 | 150 |
| Plátano   | 186  | 150 | Sandía    | 2068 | 170 |
| Piña      | 378  | 110 | Pimiento  | 2250 | 140 |
| Uva       | 540  | 130 | Kiwi      | 2432 | 130 |
| Calabaza  | 712  | 130 | Limón     | 2604 | 130 |
| Nabo      | 894  | 110 | Naranja   | 2786 | 110 |
| Berenjena | 1066 | 110 | Melocotón | 2948 | 130 |
| Fresa     | 1228 | 130 | Cacahuete | 3110 | 150 |
| Cereza    | 1400 | 130 | Frambuesa | 3302 | 110 |
| Zanahoria | 1582 | 110 | Tomate    | 3454 | 150 |
| Seta      | 1734 | 150 | Ensalada  | 3637 | 130 |

Cada recorte se dibuja centrado en su celda, sin deformar y sin suavizado (`imageSmoothingEnabled = false`).

### Controles

| Entrada   | Acción                             |
| --------- | ---------------------------------- |
| Flechas   | Cambiar de dirección               |
| `Espacio` | Empezar (`idle`)                   |
| `P`       | Pausa (la gestiona el reproductor) |

- No se permite girar 180°.
- Se guardan hasta 2 giros en cola y se aplica uno por paso.
- Tras pulsar Espacio, la serpiente avanza hacia la derecha.

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/` (en especial `preserving-ui-state.md`). `references/templates/snake-assets/` no se modifica.

1. **Assets.** Copiar `fruits.png` a `public/games/serpentina/`.
2. **Piezas del juego.** Crear `components/serpentina-game.tsx` con las constantes, los 22 recortes, las funciones puras (avance, choque, celda libre) y el dibujo.
3. **Bucle y fases.** En el mismo archivo: estado dentro del `useEffect`, fases, teclado, cola de giros, vidas, cartel de inicio, bucle con `requestAnimationFrame` y limpieza.
   - **Verificación:** `npm run lint` y `npx tsc --noEmit` sin errores.
4. **Registro.** Añadir `serpentina` a `components/game-registry.ts`. Sigue mostrando la maqueta porque en la base aún no es `playable`.
5. **Catálogo.** Crear y aplicar la migración. Reiniciar `npm run dev` para ver el cambio sin esperar a la caché.
   - **Verificación:** `/games/serpentina/play` se juega y se puede guardar la puntuación.
6. **Documentación.** En `CLAUDE.md`: cuatro juegos jugables y `serpentina-game.tsx`. En `README.md`: controles y puntuación de SERPENTINA, y el origen de las frutas.

Reglas del componente:

- Nada global: la limpieza del efecto cancela el bucle y quita los listeners (`<Activity>` oculta la ruta).
- Los callbacks y `paused` se leen mediante refs, para que el bucle no se reinicie.
- El canvas se centra en el marco 4:3 sin deformar.
- `preventDefault` solo en las teclas del juego, en `idle` y `playing`, y nunca con el foco en un campo de texto.
- Las teclas con `Ctrl`, `Meta` o `Alt` se ignoran.
- En pausa no se procesan teclas ni avanza la serpiente. Al reanudar se descarta el primer `dt`, y el `dt` máximo es de 50 ms.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias y `references/templates/snake-assets/` no cambia.
- [ ] En `games`, solo `asteroides`, `bloque-buster`, `caida` y `serpentina` tienen `playable = true`.
- [ ] `/games/serpentina` muestra la descripción larga nueva.
- [ ] Sin errores en la consola en `/games/serpentina` y `/games/serpentina/play`.

**Juego**

- [ ] `/games/serpentina/play` muestra el cartel de inicio y la serpiente no se mueve hasta pulsar Espacio.
- [ ] Las flechas cambian la dirección y pulsar la contraria no tiene efecto.
- [ ] Dos giros rápidos seguidos se aplican en dos pasos.
- [ ] Comer una fruta suma 10, alarga la serpiente 1 celda y aparece otra fruta en una celda libre.
- [ ] Cada fruta muestra el dibujo completo, sin deformar, y salen dibujos distintos.
- [ ] Cada 5 frutas sube el nivel y la serpiente va más rápido, hasta 18 celdas por segundo.
- [ ] Chocar con un borde o con el cuerpo quita una vida y deja la serpiente de 3 celdas quieta en el centro.
- [ ] Tras perder una vida se conservan la puntuación y el nivel, y una flecha reanuda el movimiento.
- [ ] Flechas y Espacio no desplazan la página mientras se juega.
- [ ] El canvas se ve sin deformar a 1280 px y a 375 px de ancho.

**HUD, pausa y fin**

- [ ] El HUD de React muestra puntuación, vidas y nivel en tiempo real.
- [ ] PAUSA, `P` y cambiar de pestaña congelan el juego. REANUDAR sigue sin salto.
- [ ] Perder las 3 vidas o pulsar FIN abre el modal con la puntuación.
- [ ] El canvas no muestra carteles de fin.
- [ ] JUGAR DE NUEVO empieza de cero: 3 celdas, 3 vidas, nivel 01 y 0 puntos.
- [ ] Con el modal abierto, el juego no reacciona a las teclas.

**Leaderboard y navegación**

- [ ] Sin puntuaciones se ve «Sé el primero en entrar al salón de la fama».
- [ ] Con sesión, guardar muestra la marca en `/games/serpentina` y en el Salón sin recargar.
- [ ] Como invitado solo aparece el enlace a `/auth`.
- [ ] Salir y volver muestra el cartel de inicio, sin pausa ni modal, y no duplica el juego.
- [ ] ASTEROIDES, CAÍDA y BLOQUE BUSTER se juegan y puntúan igual que antes.

## Decisiones

- **Sí:** activar la maqueta `serpentina`. **No:** entrada nueva, porque quedarían dos juegos casi iguales.
- **Sí:** nueva descripción larga, porque la actual habla de «núcleos magenta».
- **Sí:** un componente por juego con callbacks. El juego no conoce la plataforma.
- **Sí:** tablero de 20×15, que llena el marco 4:3 y deja ver bien las frutas. **No:** 32×24 ni panel lateral.
- **Sí:** chocar cuesta una vida, con 3 vidas y conservando el nivel. **No:** bordes que se atraviesan.
- **Sí:** 10 puntos fijos por fruta. **No:** puntos multiplicados por el nivel.
- **Sí:** solo flechas. **No:** `WASD`.
- **Sí:** cola de 2 giros, para no perder pulsaciones rápidas.
- **Sí:** las 22 frutas pixel art al azar, todas con el mismo valor.
- **Sí:** nombres corregidos en el componente. **No:** cargar `sprites.js`, que usa `window` y tiene los nombres mal.
- **Sí:** el fin lo muestra el modal de React. **No:** cartel en el canvas.
- **No:** cifras dibujadas en el canvas. El tablero lo ocupa entero y el HUD de React ya las muestra.
- **No:** sonido. Los assets no incluyen audio.
- **No:** código nuevo para el leaderboard. Basta `playable`.
- **No:** motor o `CanvasGame` genérico compartido.

## Riesgos

| Riesgo                                                                                                                           | Mitigación                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Las frutas vienen del Snake de Google (vía Spriters Resource) y no consta licencia. Publicar la app distribuye arte sin permiso. | Citar el origen en `README.md`. Sustituir `fruits.png` por arte propio antes de un uso público. |
| La base es remota y compartida. Una versión desplegada sin el juego en el registro mostraría la maqueta.                         | Desplegar el registro (paso 4) junto con la migración o antes.                                  |
| El catálogo está cacheado durante horas.                                                                                         | Reiniciar `npm run dev` o volver a desplegar.                                                   |
| `fruits.png` no carga.                                                                                                           | No empezar la partida hasta que cargue y registrar el error en la consola.                      |
| Listeners o bucle vivos con la ruta oculta.                                                                                      | Se crean y se limpian en un `useEffect`.                                                        |
| El modal dice «FIN DEL JUEGO» también al ganar.                                                                                  | Se acepta, como en BLOQUE BUSTER.                                                               |

## Lo que **no** entra en esta spec

- Sonido, `WASD` y controles táctiles.
- Carteles de fin y cifras en el canvas.
- Otros estilos de fruta, frutas especiales y obstáculos.
- Autenticación real y protección contra trampas.
- Hacer jugables los otros 5 juegos.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
