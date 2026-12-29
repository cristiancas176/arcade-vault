# SPEC 16 — Rendimiento de RANARIA

> **Estado:** Borrador
> **Depende de:** SPEC JAM RANARIA 01, SPEC 10, SPEC 11
> **Fecha:** 2026-12-28
> **Objetivo:** Que RANARIA no redibuje en el cartel de inicio ni en el fin de partida, y que en partida deje de repintar el fondo estático en cada frame.

## Línea base

El juego ya va fluido: con la CPU 4× más lenta, el frame cuesta unos 3,2 ms de JavaScript sobre un presupuesto de 16,7 ms. Lo que más se puede ganar es el trabajo que hace cuando nada cambia en pantalla.

### Condiciones

| Aspecto         | Valor                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| Código          | `main`, commit `8d363fe`, árbol limpio                                                                               |
| Servidor        | Build de producción, `npm run start -- -p 3105`, `/games/ranaria/play`                                               |
| Navegador       | Chrome 159 con ventana, controlado con Playwright, Windows 11, 8 núcleos lógicos                                     |
| Ventana y CPU   | 1280×800, `devicePixelRatio` 1, `Emulation.setCPUThrottlingRate` a 4                                                 |
| Sesión          | Contexto nuevo en cada repetición, como invitado. No se guarda ninguna puntuación                                    |
| Repeticiones    | Tres; se toma la mediana                                                                                             |
| Coste del frame | Duración del callback de `requestAnimationFrame`, envuelto con `addInitScript` antes de cargar la página             |
| Frames lentos   | Intervalos entre frames mayores de 17,7 ms                                                                           |
| Hilo principal  | Diferencia de `TaskDuration` (CDP `Performance.getMetrics`) entre el principio y el fin de la ventana, en porcentaje |
| Tareas largas   | `PerformanceObserver` de `longtask`                                                                                  |
| Memoria         | `Runtime.getHeapUsage` tras tres `HeapProfiler.collectGarbage`                                                       |

### Secuencia de cada repetición

1. Cargar la página (`networkidle`) y esperar 2 s.
2. **Inicio:** medir 8 s sin tocar nada.
3. Pulsar `Space`, esperar 300 ms.
4. **Partida:** medir 25 s. Cada 400 ms se pulsa la siguiente tecla de este ciclo, 63 pulsaciones en total: `ArrowLeft`, `ArrowUp`, `ArrowDown`, `ArrowRight`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowUp`, `ArrowDown`. Antes de cada tecla, si está el modal de fin, se pulsa JUGAR DE NUEVO (pasó 2 veces en cada repetición).
5. **Pausa:** pulsar PAUSA y medir 5 s.
6. Pulsar FIN (reanudando antes si el botón está desactivado), esperar 1,5 s.
7. **Fin de partida:** medir 8 s con el modal abierto.
8. **Memoria:** JUGAR DE NUEVO, esperar 1 s y medir; cinco veces FIN, JUGAR DE NUEVO y 1 s de espera; volver a medir.
9. **Fugas:** tres veces SALIR (navegación de cliente a `/games/ranaria`) y volver atrás, contando callbacks de `requestAnimationFrame` pendientes y listeners de `window` y `document`.

### Cifras (mediana de tres)

| Fase            | Frame medio | Frame p95 | Frames lentos | Hilo principal | Tareas largas |
| --------------- | ----------- | --------- | ------------- | -------------- | ------------- |
| Inicio (`idle`) | 3,36 ms     | 5,7 ms    | 0 %           | 58,5 %         | 0             |
| Partida         | 3,18 ms     | 5,6 ms    | 0,13 %        | 58,4 %         | 0             |
| Pausa           | 0,10 ms     | 0,3 ms    | 0 %           | 23,4 %         | 0             |
| Fin de partida  | 3,64 ms     | 7,0 ms    | 0 %           | 58,3 %         | 0             |

La primera repetición salió más lenta (partida: 3,92 ms de media, p95 7,9 ms, 1,28 % de frames lentos y 2 tareas largas, de 57 ms la mayor). En las otras dos no hubo tareas largas.

| Otras medidas                             | Resultado                                                                     |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| Memoria JS antes y después de 5 reinicios | 4,51 MB y 4,58 MB                                                             |
| Bucles vivos                              | 1 en la ruta de juego, 0 fuera, en los tres ciclos                            |
| `keydown` de `window`                     | 1 en `idle`, 2 en partida (juego y pausa del reproductor), 0 fuera de la ruta |
| Consola                                   | Sin errores ni avisos                                                         |

Captura: `.playwright-screenshots/rendimiento-ranaria-antes-clasico.png` (cartel de inicio). RANARIA no tiene skins.

### Reparto del coste

Perfil de CPU de 8 s en el cartel de inicio (muestreo cada 100 µs). Los porcentajes son sobre las muestras no ociosas del hilo principal; el 67 % es trabajo nativo del navegador, fuera de JavaScript.

| Parte                | % de las muestras  |
| -------------------- | ------------------ |
| Bucle del juego      | 31,2               |
| `drawScene`          | 30,0               |
| `drawVehicle`        | 10,9               |
| `drawBoard`          | 6,7                |
| `drawPlatform`       | 6,3                |
| Lógica de posiciones | 0,1 (`objectLeft`) |

Prueba aparte, sin tocar el código: anulando `shadowBlur` desde la página, en el cartel de inicio y con tres repeticiones de 8 s, no hay diferencia apreciable (frame medio 3,28 ms frente a 3,38 ms; hilo principal 57,1 % frente a 56,5 %). El resplandor de neón no es un coste medible en el hilo principal de esta máquina. La medida no dice nada del coste en la GPU.

## Recomendaciones

| Nº  | Hallazgo                                                                                                                              | Evidencia (`components/ranaria-game.tsx`) | Impacto                                                            | Esfuerzo | Riesgo | Propuesta |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------ | -------- | ------ | --------- |
| 1   | En `idle` y `gameover` se redibuja la misma imagen 60 veces por segundo: el tiempo de juego no avanza, pero `draw()` se llama siempre | 871-888 (`draw()` en 887)                 | Alto: 58 % de hilo principal frente a 23 % en pausa, que no dibuja | Bajo     | Bajo   | Entra     |
| 2   | El fondo estático (bandas, juncos, nenúfares, ondas, arena, líneas y juntas) se traza entero en cada frame                            | 275-348, llamado en 528                   | Medio: `drawBoard` es cerca del 20 % del coste de dibujo del juego | Bajo     | Bajo   | Entra     |
| 3   | Cada vehículo se reconstruye con sus trazados y `shadowBlur` en cada frame                                                            | 351-405                                   | Medio: 10,9 % de las muestras; `shadowBlur` en sí no se nota       | Medio    | Medio  | Fuera     |
| 4   | Las plataformas se reconstruyen con sus trazados en cada frame                                                                        | 408-451                                   | Bajo: 6,3 % de las muestras                                        | Medio    | Medio  | Fuera     |
| 5   | Se dibujan también los vehículos y plataformas que están en el margen oculto del circuito                                             | 529-538                                   | Muy bajo: por debajo del ruido de la medida                        | Bajo     | Bajo   | Fuera     |
| 6   | Objetos, arrays y clausuras nuevos en cada frame                                                                                      | 364, 368, 395, 422, 438, 444, 843-851     | No se nota: memoria estable y sin tareas largas en régimen         | Bajo     | Bajo   | Fuera     |

Revisado y sin nada que cambiar:

- `onStats` solo se llama cuando cambian puntuación, vidas o nivel (644-654).
- Las colisiones recorren como mucho 4 carriles de 4 objetos (155-176).
- No hay sprites ni sonidos que cargar.
- La limpieza cancela el bucle y quita el listener (891-895), y las medidas de fugas lo confirman.

## Alcance

**Dentro:**

- Recomendación 1: dibujar en `idle` y `gameover` solo cuando cambia algo.
- Recomendación 2: fondo estático en un canvas fuera de pantalla.
- Todo en `components/ranaria-game.tsx`.

**Fuera:** las recomendaciones 3 a 6 (ver Decisiones).

## Modelo de datos

Sin cambios en la base, en `game-contract.ts`, en `game-registry.ts`, en `game-player.tsx` ni en `touch-controls.tsx`.

## Plan de implementación

Cada paso deja el juego funcionando y sin errores de `npx tsc --noEmit`.

1. **No redibujar sin cambios.** Una marca de «pendiente de dibujar», local al efecto del bucle, activa al montarlo y en cada `setPhase`. En `playing` se sigue dibujando en cada frame; en `idle` y `gameover` solo si la marca está activa, que se baja al dibujar. Un listener de `contextrestored` en el canvas la vuelve a activar, y se quita en la limpieza. El bucle de `requestAnimationFrame` no se detiene.
   - **Verificación:** el cartel de inicio se ve al cargar y al volver a la ruta; al perder la última vida y al pulsar FIN queda el último frame correcto bajo el modal; JUGAR DE NUEVO arranca.
2. **Fondo en un canvas aparte.** Un canvas creado dentro del efecto, de `W × dpr` por `H × dpr` y con la misma transformación, donde se pinta `drawBoard`. `drawScene` lo copia con `drawImage(fondo, 0, 0, W, H)`. Se vuelve a pintar solo cuando cambia `delivered`: al entregar, al vaciar los nenúfares al subir de nivel y al empezar partida. Como `delivered[pad] = true` modifica el array en el sitio (709), la invalidación no puede depender de la referencia.
   - **Verificación:** un nenúfar entregado muestra a Tila al momento, y los cuatro se vacían al subir de nivel y en una partida nueva.

## Criterios de aceptación

Las cifras se comparan con la línea base medida con las mismas condiciones y la misma secuencia. Si la máquina o el código han cambiado, se vuelve a medir el «antes» desde el commit anterior, en la misma sesión.

**Rendimiento**

- [ ] En el cartel de inicio y en el fin de partida, frame medio de 0,3 ms o menos (antes 3,36 y 3,64 ms).
- [ ] En el cartel de inicio y en el fin de partida, hilo principal al 35 % o menos (antes 58,5 y 58,3 %).
- [ ] En partida, frame medio al menos un 10 % menor que el «antes» (3,18 ms en la línea base: 2,86 ms o menos).
- [ ] En partida, p95 no mayor de 5,6 ms, frames lentos no más del 0,5 % y ninguna tarea larga en régimen (mediana de tres).
- [ ] Tras cinco reinicios la memoria JS crece 0,5 MB como mucho.
- [ ] Fuera de la ruta no queda ningún bucle; al volver hay uno solo.

**Equivalencia**

- [ ] Con `requestAnimationFrame` controlado desde la página (marcas de tiempo fijas y las mismas teclas en los mismos frames), los píxeles del canvas son idénticos antes y después en el cartel de inicio, en un frame de partida y en el fin de partida.
- [ ] La captura `rendimiento-ranaria-despues-clasico.png` se ve igual que la de antes.
- [ ] Entregar, completar el nivel y empezar de nuevo muestran los nenúfares como antes.
- [ ] Reglas, puntuación, tiempos, controles, pausa y modal de fin se comportan igual.

**Generales**

- [ ] Sin errores ni avisos en la consola.
- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** mantener vivo el bucle de `requestAnimationFrame` en `idle` y `gameover` y saltarse solo el dibujo. **No:** detenerlo y relanzarlo, porque obliga a tocar más transiciones y en pausa ya se ve que el bucle sin dibujo apenas cuesta (0,10 ms).
- **No:** sprites de vehículos (3). Es el mayor bloque de dibujo, pero `drawImage` en posiciones fraccionarias remuestrea la imagen y puede suavizar los bordes y el resplandor, y el juego ya cumple de sobra el presupuesto de frame. Se puede retomar en otra spec si un dispositivo real va lento.
- **No:** sprites de plataformas (4), por lo mismo y con menos ganancia.
- **No:** descartar los objetos fuera de pantalla (5) ni evitar asignaciones por frame (6), porque la mejora no se podría demostrar con medidas.
- **No:** quitar o reducir `shadowBlur`: cambia el aspecto y no se ha medido ganancia.
- La captura usa `clasico` como nombre de skin, aunque RANARIA no tiene skins.

## Riesgos

| Riesgo                                                                                   | Mitigación                                                                                             |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| El canvas se queda en blanco o desfasado en `idle` o `gameover` al no redibujar.         | Marca activa al montar y en cada cambio de fase, y listener de `contextrestored`. Se prueba a mano.    |
| El fondo cacheado no se actualiza y un nenúfar se ve mal.                                | Invalidación en los tres sitios que cambian `delivered`; criterio propio.                              |
| La copia del fondo difiere en algún píxel del trazado directo.                           | Mismo tamaño y transformación, copia 1:1; se comprueba comparando píxeles.                             |
| La ganancia en partida queda por debajo del 10 %: las tres repeticiones varían ±0,25 ms. | Medir antes y después en la misma sesión. Si no se cumple, se dice y la spec no pasa a `Implementado`. |
| Las SPEC JAM RANARIA 02 y 03 (en `Borrador`) animan el fondo o el fin de partida.        | Quien las implemente debe activar la marca o sacar del canvas cacheado lo que se mueva.                |

## Lo que **no** entra en esta spec

- Sprites de vehículos o de plataformas.
- Cambios de aspecto, reglas, puntuación o tiempos.
- Controles táctiles de RANARIA.
- Rendimiento del reproductor, del marco CRT o de la página. En pausa, con el juego sin dibujar, el hilo principal sigue al 23 % con la CPU 4×; no se ha investigado la causa.
- Los demás juegos.
