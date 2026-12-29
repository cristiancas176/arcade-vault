# SPEC 14 — Rendimiento de CAÍDA

> **Estado:** Borrador
> **Depende de:** SPEC 07, SPEC 10, SPEC 11
> **Fecha:** 2026-12-28
> **Objetivo:** Que CAÍDA solo redibuje el canvas cuando la escena cambia, en lugar de hacerlo en cada frame, sin cambiar lo que se ve ni cómo se juega.

## Línea base

### Condiciones

| Aspecto      | Valor                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| Aplicación   | `npm run build` + `npm run start -- -p 3103`, ruta `/games/caida/play`, sin sesión                     |
| Navegador    | Chrome 159 headless propio (`channel: "chrome"`), lanzado desde Playwright, un contexto por medida     |
| Pantalla     | 1280×800, `deviceScaleFactor: 1` (canvas mostrado a 1004×753, su borde inferior queda bajo el pliegue) |
| CPU          | `Emulation.setCPUThrottlingRate` 4× en las cuatro ventanas                                             |
| Máquina      | Windows 11, Intel Iris Xe, **en batería** (procesador a 1,2 de 2,8 GHz)                                |
| Repeticiones | 3, se toma la mediana de cada métrica                                                                  |

Se usó headless porque con ventana el navegador se frenaba según quedara tapada o no (hasta 1 fps), y el navegador compartido de Playwright tenía un zoom del 75 %. Esas medidas se descartaron.

### Secuencia

Script de inicio (`addInitScript`): `Math.random` sustituido por mulberry32 con semilla modificable (semilla inicial 1), y `requestAnimationFrame` envuelto para cronometrar cada callback.

1. Cargar la página y esperar 2 s. Activar CPU 4× y esperar 1 s.
2. **`idle`**: 10 s sin tocar nada.
3. **`playing`**: semilla 7, `Espacio`, y 18 piezas recorriendo en bucle el plan `[giros, desplazamiento]`: `[0,-4] [1,-2] [0,0] [1,2] [2,4] [0,-3] [3,-1] [1,1] [0,3]`. Por pieza: `↑` × giros, `←`/`→` × desplazamiento y `↓` × 3 (60 ms tras cada tecla), esperar 500 ms, `Espacio`, esperar 250 ms. Dura unos 26 s y no llega a `gameover`.
4. **Pausa**: `P`, esperar 0,5 s y medir 10 s. `P` para reanudar.
5. **`gameover`**: FIN, esperar 1,5 s y medir 10 s.
6. Sin ralentizar: recolector forzado y memoria, cinco reinicios (JUGAR DE NUEVO, 4 `Espacio` cada 150 ms, FIN) y memoria otra vez.

Nunca se guardó una puntuación.

### Cifras (mediana de tres)

| Métrica                                   | `idle` | `playing` | Pausa | `gameover` |
| ----------------------------------------- | ------ | --------- | ----- | ---------- |
| Callback de rAF, media (ms)               | 3,49   | 4,52      | 0,30  | 5,68       |
| Callback de rAF, p95 (ms)                 | 7,3    | 9,1       | 0,7   | 12,3       |
| Frames lentos (intervalo > 17,7 ms)       | 11,7 % | 25,2 %    | 0 %   | 21,6 %     |
| Tareas largas (número / ms en la ventana) | 0 / 0  | 4 / 232   | 0 / 0 | 1 / 68     |
| `ScriptDuration` (ms por segundo)         | 203    | 258       | 26    | 283        |
| `TaskDuration` (ms por segundo)           | 934    | 960       | 530   | 943        |

La pausa es la referencia: el bucle sigue vivo pero no dibuja. La primera de las tres repeticiones fue bastante más lenta que las otras dos (por ejemplo, 9,18 ms de media en `idle` frente a 3,49 y 3,46), así que las cifras absolutas dependen mucho del estado de la máquina. La duración del callback no incluye el rasterizado en la GPU, y `TaskDuration` está inflado por la ralentización: solo sirven para comparar entre sí.

Otras medidas (una sola pasada, sin ralentizar):

| Medida                                       | Resultado                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| Memoria JS antes y después de 5 reinicios    | 4,54 MB y 4,67 MB (mediana de tres)                                                  |
| Asignaciones (muestreo, incluye lo recogido) | `idle` 99 KB/s, `playing` sin teclas 251 KB/s, pausa 9 KB/s                          |
| Cambios del HUD de React en `playing`        | 72 mutaciones en unos 26 s                                                           |
| Salir y volver cuatro veces (cliente)        | Fuera: 0 callbacks de rAF y sin `keydown` en `window`. Dentro: 1 bucle y 1 `keydown` |
| Consola                                      | Sin errores ni avisos                                                                |

No hay fugas.

### Referencia visual

Captura: `.playwright-screenshots/rendimiento-caida-antes-clasico.png` (CAÍDA no tiene skins).

Huellas del canvas (primeros 8 bytes del SHA-256 de `toDataURL()`, tras dos frames):

| Escena     | Cómo se llega                                                                                                         | Huella             |
| ---------- | --------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `idle`     | Recargar y esperar 2 s                                                                                                | `ed691eefe975f0e2` |
| `playing`  | Semilla 7 y, en una sola tarea, `keydown` en `window`: `Space` y 12 piezas del plan (giros, desplazamiento y `Space`) | `7a6e48603a0f124c` |
| `gameover` | FIN tras la anterior, esperar 0,5 s                                                                                   | `24ad3c63192cdafd` |

## Recomendaciones

| #   | Hallazgo                                                                                                                                                          | Evidencia                                                      | Impacto                                                                              | Esfuerzo | Riesgo                                            | Propuesta  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------- | ------------------------------------------------- | ---------- |
| 1   | La escena entera se redibuja en cada frame aunque no cambie nada, también en `idle` y `gameover`. En `playing` solo cambia al pulsar una tecla o al caer la pieza | `components/caida-game.tsx:519-520`, `:276-297`                | Alto: 3,5 a 5,7 ms de callback por frame frente a 0,3 ms sin dibujar                 | Bajo     | Bajo                                              | **Dentro** |
| 2   | Asignaciones en cada frame: objeto `scene`, `label`, `figures`, y closures de `forEach` y `some` (la pieza fantasma llama a `collides` hasta 20 veces)            | `:519`, `:215`, `:232-243`, `:105-113`, `:174-185`, `:149-153` | Medio hoy (99 a 251 KB/s). Casi desaparece con la 1, porque solo ocurre al redibujar | Medio    | Bajo                                              | Fuera      |
| 3   | Fondo y rejilla estáticos redibujados con la escena (candidatos a un canvas fuera de pantalla)                                                                    | `:282-285`, `:189-206`                                         | Bajo tras la 1: se dibujarían unas pocas veces por segundo                           | Bajo     | Medio: puede cambiar el suavizado de las líneas   | Fuera      |
| 4   | El bucle sigue pidiendo frames en `idle`, pausa y `gameover`                                                                                                      | `:501-507`, `:521`                                             | Muy bajo: 0,30 ms por frame en pausa                                                 | Medio    | Medio: habría que rearrancarlo desde cada entrada | Fuera      |
| 5   | El reproductor se vuelve a renderizar con cada punto de la bajada suave                                                                                           | `:426-429`, `components/game-player.tsx:81`                    | Bajo: 72 mutaciones del HUD en 26 s                                                  | Medio    | Medio: archivo compartido                         | Fuera      |

No hay sprites ni sonidos que cargar, las colisiones recorren como mucho 9 celdas por llamada, `onStats` ya se llama solo cuando cambian las cifras (`:358-368`) y la limpieza del efecto es correcta (`:525-529`).

## Alcance

**Dentro:**

- En `components/caida-game.tsx`, redibujar solo cuando cambie alguno de los valores de la escena.
- Redibujar al recuperarse el contexto del canvas.

**Fuera de alcance:**

- Las recomendaciones 2 a 5.
- El reproductor, el marco CRT, los fondos animados de la plataforma y los demás juegos.

## Modelo de datos

No hay cambios en la base: ni tablas, ni columnas, ni migraciones. Tampoco cambian `GameProps`, `GameControls` ni el registro.

Dentro del efecto, el bucle recuerda la última escena dibujada (`Scene | null`) y compara `phase`, `board`, `piece`, `next`, `score`, `lines` y `level`. La comparación por referencia basta porque el tablero y la pieza nunca se modifican en el sitio: `mergePiece`, `clearLines`, `move` y `rotatePiece` devuelven valores nuevos. El objeto `Scene` solo se crea cuando hay que dibujar.

## Plan de implementación

Cada paso deja el juego funcionando y sin errores de `npx tsc --noEmit`.

1. **Redibujar solo al cambiar.** En el bucle, comparar los siete valores con la última escena dibujada y llamar a `drawScene` solo si alguno difiere o no hay ninguna. La rama de pausa y el cálculo de `dt` y `dropAccum` no se tocan. En el mismo paso, escuchar `contextrestored` en el canvas para volver a aplicar `setTransform` y olvidar la última escena, y quitar el listener en la limpieza.
   - **Verificación:** las tres huellas coinciden; mover, girar, bajar, soltar, la caída automática, FIN y JUGAR DE NUEVO se ven al momento.
2. **Medir.** Repetir la línea base, antes y después en la misma sesión y con el equipo enchufado. Si las condiciones ya no son las de arriba, medir de nuevo el «antes» desde el commit anterior.

## Criterios de aceptación

Frente a la línea base medida en las mismas condiciones. Si se repite el «antes», los topes en milisegundos se sustituyen por la misma proporción.

- [ ] En `idle`, pausa y `gameover`, sin tocar nada, el canvas no recibe ninguna llamada de dibujo (0 llamadas a `fillRect` en 5 s).
- [ ] Callback de rAF en `idle`: media ≤ 1,0 ms y p95 ≤ 2,0 ms (antes 3,49 y 7,3).
- [ ] Callback de rAF en `gameover`: media ≤ 1,0 ms y p95 ≤ 2,0 ms (antes 5,68 y 12,3).
- [ ] Callback de rAF en `playing`: media ≤ 2,0 ms (antes 4,52) y p95 no mayor que antes.
- [ ] Frames lentos y tareas largas: no empeoran en ninguna fase.
- [ ] Asignaciones: `idle` ≤ 30 KB/s (antes 99) y `playing` sin teclas ≤ 100 KB/s (antes 251).
- [ ] Memoria tras cinco reinicios sin crecimiento mayor que el de la línea base (+0,13 MB, con 0,1 MB de margen).
- [ ] Al salir de la ruta no queda bucle ni `keydown`; al volver hay uno de cada.
- [ ] Las huellas de `idle`, `playing` y `gameover` son idénticas antes y después, con el mismo procedimiento.
- [ ] La captura de después (`rendimiento-caida-despues-clasico.png`) se ve como la de antes.
- [ ] Teclado y botones táctiles se comportan igual, y el cartel táctil no cambia.
- [ ] Sin errores ni avisos en la consola.
- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.

## Decisiones

- **Sí:** comparar los valores de la escena. **No:** una bandera `dirty` marcada en cada acción, porque basta con olvidar una para dejar el canvas desactualizado.
- **Sí:** mantener el bucle siempre en marcha. **No:** pararlo en `idle`, pausa y `gameover`.
- **Sí:** una sola optimización. Las demás dejan de importar o no compensan su riesgo.
- **Sí:** medir en un Chrome headless propio, a escala 1 y con semilla fija. Son decisiones tomadas sin consultar, por las limitaciones del entorno de medida.
- **No:** tocar la animación `gridscroll` del fondo de la plataforma (`app/arcade-vault.css:34`). Probablemente explica parte del coste que queda en pausa, pero no se ha aislado, y cambiarla afecta al aspecto de todas las páginas.

## Riesgos

| Riesgo                                                                                | Mitigación                                                                                |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Un cambio futuro modifica el tablero o la pieza en el sitio y el canvas no se entera. | Comentario junto a la comparación. Las funciones actuales devuelven valores nuevos.       |
| El navegador pierde el contexto del canvas y se queda en blanco en una escena parada. | Redibujado en `contextrestored` (paso 1). No se puede forzar con fiabilidad en la prueba. |
| La mejora no se nota en `TaskDuration`, dominado por el resto de la página.           | Los criterios se basan en el callback, las llamadas de dibujo y las asignaciones.         |
| Las medidas varían mucho con la batería y la carga del equipo.                        | Medir antes y después en la misma sesión, enchufado, con tres repeticiones.               |

## Lo que **no** entra en esta spec

- Canvas fuera de pantalla para el fondo y la rejilla.
- Reescribir los helpers para asignar menos memoria.
- Parar el bucle cuando no hay partida.
- Cambios en `game-player.tsx`, `touch-controls.tsx` o los estilos de la plataforma.
- Skins de CAÍDA, cambios de reglas o de aspecto.
