# SPEC 15 — Rendimiento de SERPENTINA

> **Estado:** Borrador
> **Depende de:** SPEC 09, SPEC 10, SPEC 11
> **Fecha:** 2026-12-28
> **Objetivo:** Que SERPENTINA solo redibuje el canvas cuando cambia algo y que preparar las frutas de RETRO bloquee menos, sin cambiar cómo se ve ni cómo se juega.

## Línea base

Medida sobre el código del commit `8d363fe`, con `next start` del build de producción y Chrome 159 manejado por Playwright.

### Condiciones

- Contexto nuevo de navegador por repetición, viewport 1280×800.
- CPU ralentizada 4× (`Emulation.setCPUThrottlingRate`).
- `devicePixelRatio` = 0,75. El navegador compartido lo impone aunque se pida `deviceScaleFactor: 1`, así que el canvas mide 600×450. El «después» debe medirse con el mismo valor.
- 60 Hz. Sesión de invitado, sin guardar puntuaciones.
- Skin fijada en `localStorage` (`arcade-vault:skin`) antes de cargar.
- `Math.random` sustituido por `mulberry32` con semilla 1234, y vuelto a sembrar justo antes de empezar.
- Tres repeticiones por skin; se anota la mediana de cada cifra.

### Secuencia

1. Cargar `/games/serpentina/play` y esperar 3 s.
2. **Inicio (`idle`):** medir 8 s sin tocar nada.
3. **Partida (`playing`):** sembrar, enviar `Space` y medir 30 s con un piloto automático.
4. **Pausa:** enviar `KeyP`, esperar 1 s y medir 8 s. Es la referencia de un bucle vivo que no dibuja.

El piloto automático decide una vez por cada posición nueva de la cabeza, leyendo lo dibujado (las llamadas a `roundRect` y a `drawImage` de 9 argumentos), y lanza un `keydown` en `window`:

- Descarta la dirección contraria, salirse del tablero y entrar en el cuerpo (la cola no cuenta).
- Puntúa cada dirección con `1000 × encerrado + distancia Manhattan a la fruta`. `encerrado` vale 1 si las celdas libres alcanzables desde el destino son menos que la longitud.
- Elige la menor puntuación; a igualdad, por este orden: arriba, abajo, izquierda, derecha.
- Envía la flecha elegida aunque sea la actual.

En los 30 s la serpiente llega a 25 celdas, sin reinicios.

### Métricas

| Métrica           | Cómo                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------- |
| Coste del frame   | Duración del callback de `requestAnimationFrame`, envuelto antes de cargar (media y p95) |
| Dibujos           | Callbacks que llaman a `roundRect`                                                       |
| Frames lentos     | Intervalos entre frames mayores de 17,7 ms                                               |
| Tareas largas     | `PerformanceObserver` de `longtask`                                                      |
| Hilo principal    | `TaskDuration` y `ScriptDuration` de `Performance.getMetrics`, en ms por segundo         |
| Recoloreado RETRO | Desde `getImageData` hasta el final de `putImageData`                                    |
| Memoria           | `Runtime.getHeapUsage` tras forzar el recolector                                         |
| Fugas             | `requestAnimationFrame` pendientes y listeners de `keydown` al salir con SALIR y volver  |

`TaskDuration` y `ScriptDuration` incluyen el propio piloto y los envoltorios, igual antes que después.

### Cifras

| Skin    | Ventana | Dibujos/s | Frame media / p95 (ms) | Frames lentos | Tareas largas (nº / ms) | Tarea / script (ms/s) |
| ------- | ------- | --------- | ---------------------- | ------------- | ----------------------- | --------------------- |
| clasico | Inicio  | 60        | 0,79 / 1,7             | 0 %           | 0 / 0                   | 398 / 65              |
| clasico | Partida | 60        | 1,13 / 2,6             | 0,73 %        | 1 / 90                  | 438 / 107             |
| clasico | Pausa   | 0         | 0,04 / 0,2             | 0 %           | 0 / 0                   | 235 / 17              |
| neon    | Inicio  | 60        | 0,79 / 1,6             | 0 %           | 0 / 0                   | 408 / 63              |
| neon    | Partida | 60        | 1,67 / 4,9             | 0,06 %        | 1 / 82                  | 621 / 150             |
| neon    | Pausa   | 0         | 0,06 / 0,3             | 0 %           | 0 / 0                   | 282 / 25              |
| retro   | Inicio  | 60        | 0,86 / 2,2             | 0 %           | 0 / 0                   | 413 / 70              |
| retro   | Partida | 60        | 1,12 / 2,8             | 0,06 %        | 0 / 0                   | 499 / 109             |
| retro   | Pausa   | 0         | 0,06 / 0,3             | 0 %           | 0 / 0                   | 284 / 22              |

| Otra medida                                        | Valor                                            |
| -------------------------------------------------- | ------------------------------------------------ |
| Recoloreado de las frutas en RETRO                 | 196 ms (mediana); entre 174 y 342 ms en 6 cargas |
| Memoria antes y después de 5 reinicios             | 4,33 → 4,93 MB                                   |
| Memoria tras cada una de 3 salidas y vueltas       | 5,14 → 5,24 → 5,29 MB                            |
| `requestAnimationFrame` pendientes, fuera / dentro | 0 / 1                                            |
| Listeners de `keydown`, fuera / recién vuelto      | 0 / 1                                            |
| Errores y avisos en la consola                     | Ninguno                                          |

Las tareas largas de la partida no se han atribuido a ninguna causa.

**Ruido:** las cifras de tiempo varían mucho entre series. Una serie anterior con las mismas condiciones dio en partida 384, 425 y 421 ms/s de tarea (clasico, neon y retro), frente a 438, 621 y 499 de la tabla. Los dibujos por segundo, en cambio, son estables. Por eso el «antes» de los tiempos se vuelve a medir desde este commit, en la misma sesión que el «después».

Capturas del canvas (píxeles exactos, con la serpiente de 9 celdas y en pausa): `.playwright-screenshots/rendimiento-serpentina-antes-{clasico,neon,retro}.png`.

## Recomendaciones

Las líneas son de `components/serpentina-game.tsx`. De mayor a menor beneficio.

| #   | Hallazgo                                                                                                                                                                                             | Evidencia          | Impacto                                                                                              | Esfuerzo | Riesgo | Propuesta |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------- | -------- | ------ | --------- |
| 1   | El bucle redibuja todo el canvas en cada frame, también en `idle`, en `gameover` y esperando una flecha. Lo que se ve solo cambia en cada paso (8 a 18 por segundo)                                  | 636-660, 401-404   | Alto: de 60 dibujos/s a 0 en inicio y a 8-18 en partida. En inicio sobran unos 130-165 ms/s de tarea | Bajo     | Medio  | Dentro    |
| 2   | La copia de las frutas de RETRO se genera de golpe en el hilo principal: 606.400 píxeles, con 16 colores comparados en cada píxel opaco. Ocurre en cada visita y al cambiar a RETRO en plena partida | 183-218, 600       | Medio: un tirón de unos 200 ms con CPU 4×                                                            | Bajo     | Bajo   | Dentro    |
| 3   | El brillo de NEÓN es lo más caro de cada dibujo                                                                                                                                                      | 126-133, 339-350   | Bajo una vez hecho el 1                                                                              | Medio    | Alto   | Fuera     |
| 4   | Fondo y rejilla (33 líneas) se trazan en cada dibujo                                                                                                                                                 | 286-303            | Bajo una vez hecho el 1                                                                              | Bajo     | Bajo   | Fuera     |
| 5   | Asignaciones en cada frame: `snake.slice(1)`, `[-1, 1]`, el objeto de la hoja y el de la escena                                                                                                      | 342, 357, 598, 612 | Despreciable: con el 1 pasan a hacerse una vez por paso                                              | Bajo     | Bajo   | Fuera     |
| 6   | Cada paso crea una serpiente nueva y recorre el cuerpo; cada fruta recorre las 300 celdas                                                                                                            | 243-251, 255-258   | Despreciable: como mucho 18 veces por segundo                                                        | Bajo     | Bajo   | Fuera     |

Sin hallazgos en: `onStats`, que solo se llama cuando cambia una cifra (482-493); la limpieza al ocultar la ruta (664-670, comprobada en el navegador); y la memoria, sin fugas. No hay sonidos.

## Alcance

**Dentro:**

- Redibujar el canvas solo cuando cambie lo que se ve.
- Reducir el tiempo de recoloreado de las frutas de RETRO, con el mismo resultado píxel a píxel.

**Fuera:** las recomendaciones 3 a 6.

Solo cambia `components/serpentina-game.tsx`.

## Modelo de datos

Sin cambios en la base: ni migración ni tipos nuevos. `GameProps` y `GameControls` no cambian.

## Plan de implementación

Cada paso deja el juego funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código, leer `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`.

1. **Dibujar solo si hay cambios.** Una marca `dirty` dentro del efecto, que empieza en `true`. El bucle llama a `draw()` si está puesta o si `drawnSkin !== skinRef.current`, y `draw()` la quita. La ponen:
   - `setPhase` (empezar, reiniciar, FIN, victoria y última vida);
   - cada `step()`, incluido el que acaba en `loseLife`;
   - `sheet.onload`;
   - el evento `contextrestored` del canvas, que se quita en la limpieza.

   El bucle sigue vivo en todas las fases y el cálculo del `dt` no cambia. La rama de pausa (637-645) queda como está.

2. **Recoloreado más barato.** En `repaintSprites`, guardar en un `Map` local el color más cercano ya calculado para cada RGB de origen. Se descarta al terminar la función. Medir; si no llega al objetivo, anotarlo en la spec sin probar otras técnicas.

## Criterios de aceptación

Los tiempos se comparan con un «antes» medido en la misma sesión, en la misma máquina, desde el commit de la línea base.

**Rendimiento**

- [ ] Inicio: 0 dibujos en los 8 s, en las tres skins.
- [ ] Partida: como mucho un dibujo por paso, y no más de 360 en los 30 s (antes, unos 1.800).
- [ ] Inicio: media del callback de 0,2 ms o menos en las tres skins.
- [ ] Inicio: `TaskDuration` al menos un 25 % menor que el «antes» en las tres skins.
- [ ] Partida: `TaskDuration` al menos un 15 % menor que el «antes» en las tres skins.
- [ ] Recoloreado de RETRO: mediana de 100 ms o menos con CPU 4×.
- [ ] Frames lentos y tareas largas no empeoran.
- [ ] Memoria tras 5 reinicios no crece más de 1 MB; al salir, 0 `requestAnimationFrame` pendientes y 0 listeners de `keydown`.

**Equivalencia visual y de juego**

- [ ] Las tres capturas «después» son idénticas píxel a píxel a las «antes».
- [ ] La copia recoloreada de las frutas es idéntica píxel a píxel a la anterior.
- [ ] El cartel de inicio aparece en las tres skins, también en táctil.
- [ ] Cambiar de skin se ve al momento en inicio, en partida, en pausa, esperando una flecha y con el modal de fin.
- [ ] Al perder una vida, la serpiente de 3 celdas aparece al momento en el centro y la fruta se ve.
- [ ] FIN, perder la última vida y JUGAR DE NUEVO dejan en pantalla el estado correcto.
- [ ] Salir y volver muestra el cartel de inicio, no un canvas vacío.
- [ ] Giros, cola de 2, velocidad, puntos y vidas no cambian.

**Comprobaciones**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] Sin errores ni avisos en la consola.
- [ ] Sin dependencias, assets ni migraciones nuevas.

## Decisiones

- **Sí:** marca `dirty` en el componente. **No:** parar el `requestAnimationFrame` en `idle` o `gameover`, porque obliga a rearrancarlo desde varios sitios y el callback vacío cuesta 0,06 ms como mucho.
- **Sí:** guardar los colores ya calculados dentro de `repaintSprites`. **No:** una caché global entre visitas, porque el componente no tiene nada global, ni un segundo PNG.
- **No:** prerenderizar el tablero o los segmentos con brillo. Con el paso 1 se dibujan pocas veces y hay riesgo de cambiar el aspecto.
- **No:** reducir `fruits.png` (586 KB, 3790×442). Sería un asset nuevo.
- **Sí:** medir con un piloto automático y semilla fija, en lugar de teclas con temporizador, para que la serpiente crezca y las capturas sean repetibles.
- **Sí:** contar los frames lentos a partir de 17,7 ms (16,7 más 1 ms de margen).

## Riesgos

| Riesgo                                                                               | Mitigación                                                                                   |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Algún cambio de estado no marca `dirty` y la pantalla queda desactualizada.          | Lista cerrada en el paso 1 y criterios por cada caso.                                        |
| El navegador pierde el contexto del canvas y ya no se repinta solo.                  | Redibujar con `contextrestored`.                                                             |
| Un futuro efecto animado (parpadeo, interpolación) no se vería.                      | Quien lo añada debe marcar `dirty` en cada frame mientras dure.                              |
| El `Map` no baja el tiempo hasta 100 ms, porque pesan `getImageData` y el recorrido. | Se anota la cifra real y no se presenta como mejora si no la hay.                            |
| El ruido de los tiempos oculta o exagera la mejora.                                  | Alternar «antes» y «después» en la misma sesión; los dibujos por segundo son la cifra firme. |

## Lo que **no** entra en esta spec

- Cambios en otros juegos, en `game-player.tsx` o en `touch-controls.tsx`.
- Prerenderizado del tablero, de la serpiente o del brillo.
- Cambios de reglas, velocidad o aspecto.
- Sustituir o recortar `fruits.png`.
- Medir en un móvil real o con `devicePixelRatio` mayor que 1.
- Tests automáticos.
