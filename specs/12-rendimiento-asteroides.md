# SPEC 12 — Rendimiento de ASTEROIDES

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 10, SPEC 11
> **Fecha:** 2026-12-28
> **Objetivo:** Que ASTEROIDES deje de redibujar el canvas en el fin de partida cuando la escena ya está quieta, sin cambiar nada de lo que se ve ni de cómo se juega.

_Durante la partida no se ha medido ningún problema: cero tareas largas y menos del 0,1 % de frames lentos (mediana) con la CPU ralentizada 4×. La única mejora que se propone afecta a la pantalla de fin, y es pequeña. Si no compensa, se puede descartar esta spec._

## Línea base

### Condiciones

- Build de producción servido con `npm run start -- -p 3101`, abierto en `http://127.0.0.1:3101/games/asteroides/play`. Se usa `127.0.0.1` porque el navegador de pruebas tenía un zoom del 75 % guardado para `localhost`.
- Chromium 159 con ventana, GPU Intel Iris Xe (Direct3D 11), 8 núcleos, Windows 11.
- Contexto nuevo por ejecución: 1280×800, `deviceScaleFactor: 1` (comprobar `devicePixelRatio === 1`). Canvas de 800×600 mostrado a 1004×753.
- CPU ralentizada 4× con `Emulation.setCPUThrottlingRate`.
- `Math.random` sustituido antes de cargar la página por `mulberry32` con semilla `12345`.
- Skin fijada en `localStorage` (`arcade-vault:skin`) antes de cargar.
- Peticiones distintas de `GET` y `HEAD` abortadas. No se ha guardado ninguna puntuación.
- Coste del frame: duración del callback de `requestAnimationFrame` del juego. Intervalo lento: más de 17,7 ms.
- Hilo principal: diferencia de `TaskDuration` y `ScriptDuration` (`Performance.getMetrics`) en ms por segundo.
- Tres repeticiones y mediana.

### Secuencia de teclas

Se espera 1 s, se pulsa Espacio, se esperan 500 ms y se mide durante 20 s. Un temporizador cada 25 ms envía `KeyboardEvent` a `window`:

- Ciclo de 4 s: `ArrowRight` de 0 a 1,5 s, `ArrowUp` de 1,5 a 2 s, `ArrowLeft` de 2 a 3,5 s y nada de 3,5 a 4 s.
- A la vez, `Space` cada 250 ms: 100 ms pulsada y 150 ms suelta.
- Si aparece el modal de fin, se pulsa JUGAR DE NUEVO sin guardar.

**Fin de partida:** se espera 1 s, Espacio, 1,5 s, botón FIN sin ninguna tecla pulsada, 3 s de espera y 10 s de medida.

**Capturas:** se espera 1 s, Espacio, 0,5 s, `ArrowRight` durante 0,6 s, Espacio, 0,3 s, `P`, 0,3 s y captura de página completa. Salen con el velo de EN PAUSA. La nave y los asteroides pueden variar unos píxeles entre ejecuciones porque dependen del reloj.

### En partida (20 s)

| Métrica               | CLÁSICO | NEÓN | RETRO |
| --------------------- | ------- | ---- | ----- |
| Callback, media (ms)  | 2,74    | 2,82 | 2,07  |
| Callback, p95 (ms)    | 6,3     | 5,9  | 4,9   |
| Frames lentos (%)     | 0,08    | 0    | 0     |
| Tareas largas         | 0       | 0    | 0     |
| Hilo principal (ms/s) | 524     | 561  | 511   |
| Script (ms/s)         | 187     | 195  | 148   |

La dispersión entre repeticiones llega a ±30 % en el callback. Una ejecución de CLÁSICO tuvo una tarea suelta de 2,96 s que no se repitió en las otras 20 ejecuciones de 20 s; se atribuye a la máquina, aunque no se ha comprobado.

Ninguna ejecución perdió las tres vidas. Las puntuaciones fueron de 980 a 1980 y la captura de NEÓN seguía en el nivel 1, así que **los niveles altos, con más asteroides, no están medidos**.

### Fin de partida con la escena quieta (10 s)

| Métrica               | CLÁSICO | NEÓN | RETRO |
| --------------------- | ------- | ---- | ----- |
| Callback, media (ms)  | 1,40    | 1,08 | 0,97  |
| Callback, p95 (ms)    | 3,8     | 2,6  | 1,9   |
| Hilo principal (ms/s) | 479     | 423  | 407   |
| Script (ms/s)         | 94      | 73   | 66    |

En las tres skins, seis lecturas del canvas separadas 130 ms dieron **la misma imagen**: se redibuja 60 veces por segundo sin que cambie un píxel.

### Otras medidas

| Medida                                 | Resultado                                                                                          |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Cartel de inicio (1 ejecución de 5 s)  | CLÁSICO 1,71 ms y 501 ms/s; NEÓN 1,95 ms y 536 ms/s                                                |
| Pausa (1 ejecución de 5 s)             | CLÁSICO 0,12 ms y 235 ms/s; NEÓN 0,14 ms y 254 ms/s                                                |
| NEÓN sin `shadowBlur` (diagnóstico)    | 2,93 ms, p95 6,5 ms, 536 ms/s: sin diferencia medible con NEÓN normal                              |
| Memoria JS tras recolector             | 3,93 MB; tras cada uno de 5 reinicios: 4,20 / 4,28 / 4,36 / 4,40 / 4,44 MB                         |
| Salir de la ruta y volver (3 veces)    | Fuera: 0 `requestAnimationFrame` y 0 listeners de teclado y `blur` en `window`. Al volver: 1 bucle |
| Cambios del HUD de React en 10 s       | 12 mutaciones del DOM                                                                              |
| Consola                                | Sin errores ni avisos                                                                              |
| Móvil emulado, 375×667, DPR 3, CLÁSICO | 2,35 ms, p95 5,7 ms, 0 % de frames lentos                                                          |
| Móvil emulado, 375×667, DPR 3, NEÓN    | 2,65 ms, p95 5,7 ms, 0,08 % de frames lentos                                                       |

El callback solo mide el trabajo en el hilo principal. El rasterizado del canvas y del brillo ocurre en el proceso de la GPU y solo se refleja en los frames lentos. El móvil emulado usa la GPU del PC, así que no representa a un teléfono.

## Recomendaciones

Ordenadas de mayor a menor beneficio. Todas las rutas son de `components/asteroids-game.tsx`.

| #   | Hallazgo                                                                                  | Evidencia                              | Impacto medido                                                                     | Esfuerzo | Riesgo | Propuesta |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------- | -------- | ------ | --------- |
| 1   | En `gameover` se redibuja toda la escena en cada frame aunque no cambie                   | `:874-876`, `:734-737`, `:816-834`     | De 0,97 a 1,40 ms por frame con la CPU 4×, mientras el modal está abierto          | Bajo     | Bajo   | **Entra** |
| 2   | El búfer del canvas es `800×600 × DPR`: 2400×1800 para mostrarse a 295×221 en el móvil    | `:574-577`                             | No se ha visto ningún frame lento en emulación; en un teléfono real no está medido | Bajo     | Medio  | Fuera     |
| 3   | `shadowBlur` en cada asteroide, bala, nave y texto en NEÓN, dos veces con relleno y trazo | `:114-121`, `:221-234`                 | Sin diferencia medible al anularlo                                                 | Alto     | Medio  | Fuera     |
| 4   | Cada partícula crea una cadena `rgba(…)` y su propio trazado en cada frame                | `:425-439`                             | No aislado; sin tareas largas ni frames lentos                                     | Bajo     | Bajo   | Fuera     |
| 5   | `filter`, `concat` y objetos nuevos en cada frame                                         | `:764-766`, `:776`, `:796-797`, `:832` | La memoria tras cinco reinicios sube 0,5 MB, cada vez menos                        | Bajo     | Bajo   | Fuera     |
| 6   | Colisiones bala-asteroide con dos bucles anidados                                         | `:777-795`                             | Como mucho 18 balas vivas; no se aprecia                                           | Medio    | Medio  | Fuera     |

Sin hallazgos en: `onStats` (solo se llama si cambian las cifras, `:604-614`), pausa (`:861-870`), limpieza al ocultar la ruta (`:881-889`) y carga de recursos (no hay sprites ni sonidos).

## Alcance

**Dentro:**

- Dejar de llamar a `draw()` en `gameover` cuando la escena está quieta.
- El bucle de `requestAnimationFrame` sigue vivo, como en la pausa.

**Fuera de alcance:**

- Los hallazgos 2 a 6.
- El cartel de inicio y la partida: los asteroides se mueven y hay que redibujar.
- `game-player.tsx`, `touch-controls.tsx`, el contrato, el registro y los demás juegos.

## Modelo de datos

Sin cambios: no hay tablas, migraciones, assets ni dependencias nuevas, y `GameProps` y `GameControls` quedan igual.

Dentro del `useEffect` del juego se añade una sola variable, que recuerda si el último frame dibujado ya era el de la escena quieta.

La escena está **quieta** cuando se cumple todo esto:

| Condición                                               | Qué se movería si no se cumple                             |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `phase === "gameover"`                                  | Todo                                                       |
| No quedan partículas                                    | La explosión final se disipa                               |
| No quedan power-ups                                     | El pulso usa `performance.now()` (`:267`)                  |
| La nave no existe, está destruida o no está propulsando | La llama parpadea al azar (`:382`) si se pulsa FIN con `↑` |

## Plan de implementación

1. **No redibujar la escena quieta.** En `loop`, después de `update(dt)`, calcular si la escena está quieta y llamar a `draw()` solo si no lo está, si el frame anterior todavía no lo estaba o si `skinRef.current` es distinta de `drawnSkin`. `emitStats()` y el `requestAnimationFrame` siguen como están.
   - **Verificación:** `npx tsc --noEmit`; perder las tres vidas y ver que la explosión se disipa del todo; pulsar FIN con `↑` pulsada y con un power-up en pantalla y ver que la llama y el pulso siguen.

## Criterios de aceptación

Se miden con las mismas condiciones y secuencias de la línea base. Si cambia la máquina o el código, se vuelve a medir el «antes».

**Rendimiento (fin de partida con la escena quieta, mediana de tres)**

- [ ] Callback: media de 0,3 ms como mucho y p95 de 1 ms como mucho en las tres skins.
- [ ] Hilo principal: al menos un 25 % menos que la línea base (como mucho 359, 317 y 305 ms/s en CLÁSICO, NEÓN y RETRO).

**Sin regresiones**

- [ ] En partida, la media y el p95 del callback no superan en más de un 20 % a la línea base, con 0 tareas largas y menos del 0,5 % de frames lentos.
- [ ] Salir y volver sigue dejando 0 bucles con la ruta oculta y 1 al volver.
- [ ] Consola sin errores ni avisos.

**Equivalencia visual y de juego**

- [ ] Las tres skins se ven como en las capturas `rendimiento-asteroides-antes-<skin>.png`.
- [ ] Al perder la última vida, la explosión se disipa entera: no queda ninguna partícula congelada.
- [ ] Con un power-up en pantalla al terminar, su pulso sigue.
- [ ] Al pulsar FIN propulsando, la llama sigue parpadeando.
- [ ] JUGAR DE NUEVO empieza otra partida que se dibuja con normalidad, también desde el botón táctil.
- [ ] Controles, colisiones, puntos y tiempos no cambian.

**Comprobaciones**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** saltar solo `draw()`. **No:** parar el bucle en `gameover`, porque obligaría a reanudarlo desde `restart` y desde los cambios de skin.
- **Sí:** dibujar un último frame al pasar a escena quieta, para borrar la última partícula.
- **Sí:** mantener el redibujado mientras haya power-ups o llama, aunque el modal tape parte de la escena: el aspecto no cambia.
- **No:** reducir la resolución del canvas en móviles. Cambia la nitidez y no hay ningún problema medido. Conviene revisarlo si se prueba en un teléfono real y va lento.
- **No:** pregenerar sprites con brillo para NEÓN. No se ha medido coste y podría cambiar el aspecto.
- **No:** reutilizar arrays o agrupar partículas. Complica el código sin beneficio medido.

## Riesgos

| Riesgo                                                                 | Mitigación                                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Queda en pantalla una partícula del frame anterior.                    | Se dibuja una vez más al quedar quieta, y hay un criterio que lo comprueba. |
| Un elemento animado nuevo en `gameover` queda congelado.               | La condición de escena quieta está en un único sitio.                       |
| El objetivo de hilo principal no se alcanza por el ruido de la medida. | La pausa, que ya no dibuja, mide 235 a 254 ms/s: hay margen.                |
| La mejora no se nota en un uso normal.                                 | Se acepta: es pequeña y solo afecta a la pantalla de fin.                   |

## Lo que **no** entra en esta spec

- Resolución del canvas según el tamaño en pantalla.
- Cambios en el brillo de NEÓN, en las partículas, en las colisiones o en las asignaciones por frame.
- Optimizaciones de otros juegos o de archivos compartidos.
- Tests automáticos.
