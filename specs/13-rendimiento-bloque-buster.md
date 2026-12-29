# SPEC 13 — Rendimiento de BLOQUE BUSTER

> **Estado:** Borrador
> **Depende de:** SPEC 08, SPEC 10, SPEC 11
> **Fecha:** 2026-12-28
> **Objetivo:** Que BLOQUE BUSTER deje de redibujar pantallas que no cambian y no repinte los bloques en cada frame de la partida, sin cambiar cómo se ve ni cómo se juega.

El juego ya va holgado: con la CPU 4× más lenta, el frame en partida gasta entre 1,0 y 1,8 ms de los 16,7 disponibles y no hay tareas largas. Estas mejoras ahorran trabajo y batería; no corrigen tirones.

## Línea base

### Condiciones

- Build de producción, `npm run start -- -p 3102`, `/games/bloque-buster/play`.
- Chrome 159 con ventana (controlado por Playwright), Windows 11, 8 núcleos, GPU Intel Iris Xe, pantalla a 60 Hz.
- 1280×800 y `devicePixelRatio` forzado a 1 con `Emulation.setDeviceMetricsOverride` (el navegador venía con 0,75). El canvas mide 800×600.
- CPU ralentizada 4× con `Emulation.setCPUThrottlingRate`.
- Coste del frame: duración del callback de `requestAnimationFrame`, envuelto con `addInitScript`. Frame lento: intervalo mayor de 17,7 ms.
- Una página nueva en cada repetición, con la skin en `arcade-vault:skin` y una recarga.
- En la misma máquina trabajaban otros agentes (revisión de código y servidores), sin otras medidas en el navegador a la vez.

### Secuencia de teclas

1. Esperar 0,8 s, activar la ralentización y esperar 0,5 s.
2. `Space` (empezar) y empezar a registrar.
3. Repetir hasta que pasen 20 s: `Space`; `ArrowLeft` mantenida 700 ms; `ArrowRight` 1.400 ms; `ArrowLeft` 700 ms. Si está el modal, pulsar JUGAR DE NUEVO sin guardar.

La secuencia es fija y la paleta no sigue a la pelota: cada partida rompe pocos bloques. Las explosiones y los niveles 2 a 5 quedan poco representados o sin medir.

### Partida (20 s, mediana de tres repeticiones)

| Skin      | Frame medio | Frame p95 | Frames lentos | Tareas largas |
| --------- | ----------- | --------- | ------------- | ------------- |
| `clasico` | 1,49 ms     | 3,6 ms    | 0,49 %        | 0             |
| `neon`    | 1,83 ms     | 4,7 ms    | 0,33 %        | 0             |
| `retro`   | 1,03 ms     | 2,0 ms    | 0,33 %        | 0             |

Las medidas varían con la carga de la máquina: una primera serie de `clasico` dio medias de 3,58, 3,45 y 1,47 ms; la segunda, que es la de la tabla, 1,54, 1,49 y 1,43 ms. Una tanda anterior se descartó porque dos repeticiones solo registraron 29 y 22 frames en 20 s (la pestaña dejó de recibir frames; no se ha determinado por qué). El «antes» y el «después» tienen que medirse en la misma sesión.

### Pantallas quietas (una muestra de 6 s por caso, unos 361 frames)

| Skin      | Cartel de inicio (medio / p95) | Fin de partida (medio / p95) | Pausa (medio) | Redibujados en 6 s (inicio, fin, pausa) |
| --------- | ------------------------------ | ---------------------------- | ------------- | --------------------------------------- |
| `clasico` | 1,99 / 4,6 ms                  | 1,18 / 2,9 ms                | 0,13 ms       | 361, 361, 0                             |
| `neon`    | 2,79 / 5,5 ms                  | 1,52 / 3,4 ms                | 0,11 ms       | 361, 362, 0                             |
| `retro`   | 1,18 / 2,7 ms                  | 0,73 / 1,5 ms                | 0,10 ms       | 361, 361, 0                             |

### Coste de los bloques (prueba aislada, solo `clasico`)

En un canvas aparte de 800×600, 180 frames, tres veces: fondo más 60 `drawImage` del spritesheet cuesta 0,72–0,80 ms de JavaScript; un `drawImage` de una capa ya pintada, 0,24–0,29 ms. No mide el trabajo de la GPU.

### Memoria, fugas y errores

| Métrica                                        | Resultado                                         |
| ---------------------------------------------- | ------------------------------------------------- |
| Memoria JS tras 0, 5, 10, 15 y 20 reinicios    | 3,16 / 4,48 / 4,51 / 4,54 / 4,59 MB               |
| Elementos `<audio>` vivos, antes y después     | 2 y 2                                             |
| `requestAnimationFrame` vivos: jugando / fuera | 1 / 0, en tres idas y vueltas                     |
| Listeners de `window` y del canvas fuera       | 0 (quedan los de React en `document`, sin crecer) |
| Consola                                        | Sin errores ni avisos                             |
| Peticiones de `.mp3` durante la partida        | Ninguna (medido en la serie `clasico`)            |

La subida de memoria ocurre una vez, en los primeros reinicios, y luego casi no crece. No se trata como fuga.

### Capturas

`.playwright-screenshots/rendimiento-bloque-buster-antes-{clasico,neon,retro}.png`, las tres del cartel de inicio.

## Recomendaciones

De mayor a menor beneficio. Las líneas son de `components/bloque-buster-game.tsx`.

| #   | Hallazgo                                                                                          | Evidencia                  | Impacto                                               | Esfuerzo | Riesgo | Propuesta |
| --- | ------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------- | -------- | ------ | --------- |
| 1   | En el cartel de inicio y en el fin de partida se redibuja todo en cada frame sin que nada cambie  | `:854-858`, `:565-578`     | Alto en esas pantallas: de 0,7–2,8 ms a unos 0,1 ms   | Bajo     | Bajo   | Dentro    |
| 2   | El fondo y hasta 60 bloques se repintan en cada frame, y solo cambian al romper uno o de nivel    | `:569-572`, `:405-435`     | Medio: cerca de 0,5 ms de 1,49 en `clasico`           | Medio    | Medio  | Dentro    |
| 3   | Cada sonido clona un elemento `<audio>`                                                           | `:647-653`                 | Bajo: 0,4–1,5 ms por sonido, unos 16 en 20 s          | Medio    | Medio  | Fuera     |
| 4   | Asignaciones por frame: `filter` de explosiones aunque no haya, objetos `painter` y `scene`, bola | `:852`, `:825-828`, `:802` | No apreciable: la memoria se estabiliza               | Bajo     | Bajo   | Fuera     |
| 5   | El HUD y el cartel usan `fillText` con `shadowBlur` en `neon` y crean cadenas en cada frame       | `:524-562`                 | No medido por separado; con el 1 desaparece en reposo | Medio    | Bajo   | Fuera     |
| 6   | Las explosiones de `neon` usan `shadowBlur` en vivo                                               | `:452-465`                 | No medido: pocas a la vez y duran 150 ms              | Medio    | Bajo   | Fuera     |

Revisado y sin cambios:

- `onStats` solo se llama cuando cambian las cifras (`:669-679`), así que React no renderiza en cada frame.
- La colisión recorre como mucho 60 bloques una vez por frame (`:348-355`).
- El spritesheet y los dos sonidos se cargan una vez por montaje (`:635-643`).
- La limpieza cancela el bucle, quita los listeners y pausa el audio (`:863-874`).
- En pausa solo se redibuja si cambia la skin (`:837-845`).

## Alcance

**Dentro:**

- Redibujar en `idle` y `gameover` solo cuando cambia algo: la fase, la skin, la carga del spritesheet, las explosiones que quedan o la recuperación del contexto del canvas.
- Capa fuera de pantalla con el fondo y los bloques, regenerada al romper un bloque, al cargar un nivel y al cambiar de skin.

**Fuera:**

- Las recomendaciones 3 a 6.
- El marco CRT (`app/arcade-vault.css`), que es compartido.
- Cualquier cambio en `game-player.tsx`, `touch-controls.tsx`, el contrato o el registro.

## Modelo de datos

Sin cambios en la base, sin migración y sin regenerar tipos. Todo el estado nuevo vive dentro del `useEffect` del componente.

## Plan de implementación

Solo se toca `components/bloque-buster-game.tsx`. Cada paso deja el juego funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código, leer `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`.

1. **No redibujar pantallas quietas.** Una marca de «pendiente de dibujar» que se activa al cambiar de fase (también desde `end()`, fuera del bucle) y con `contextrestored`. Fuera de `playing`, el bucle dibuja solo si la marca está activa, si la skin es distinta de la dibujada o si quedan explosiones, incluido el frame en que desaparece la última.
   - **Verificación:** 0 redibujados en 6 s de inicio y de fin; la skin cambia al momento; al pulsar FIN desaparece el HUD del canvas.
2. **Capa de bloques.** Un canvas fuera de pantalla del mismo tamaño en píxeles que el visible, con el fondo y los bloques. Se copia 1:1, sin reescalar, antes de las explosiones, la paleta y la pelota. Se marca como caducada al romper un bloque, en `loadLevel` y al cambiar de skin.
   - **Verificación:** el bloque roto desaparece en el mismo frame, cada nivel muestra su patrón y las tres skins se ven como antes.

## Criterios de aceptación

**Rendimiento**, con las condiciones de la línea base y «antes» y «después» en la misma sesión, tres repeticiones:

- [ ] En el cartel de inicio y en el fin de partida, ya sin explosiones, hay 0 redibujados en 6 s en las tres skins.
- [ ] El frame medio en esas dos pantallas es de 0,3 ms o menos.
- [ ] El frame medio en partida de `clasico` baja al menos un 20 % (referencia: de 1,49 a 1,19 ms o menos).
- [ ] El frame medio y el p95 en partida de `neon` y `retro` no empeoran más de un 10 %.
- [ ] Frames lentos por debajo del 1 % y como mucho una tarea larga en 20 s.
- [ ] Memoria estable entre 5 y 20 reinicios (menos de 0,5 MB de diferencia).
- [ ] 1 bucle jugando y 0 fuera de la ruta, sin listeners del juego vivos.

**Equivalencia visual y de juego**

- [ ] Las capturas del cartel de inicio de las tres skins son iguales a las de antes.
- [ ] En las tres skins, en partida: bloques, explosiones, paleta, pelota, HUD y vidas se ven como antes.
- [ ] Al romper un bloque, su hueco queda limpio, sin restos del brillo en `neon`.
- [ ] Cambiar de skin en inicio, partida, pausa y fin se ve al momento.
- [ ] FIN, perder las tres vidas y completar el nivel 5 dejan el canvas sin HUD y con las explosiones terminadas.
- [ ] JUGAR DE NUEVO, y salir y volver, muestran los bloques correctos.
- [ ] Controles, colisiones, puntos, velocidades, sonidos y botones táctiles no cambian.

**Comprobaciones**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] Sin errores ni avisos en la consola.

## Decisiones

- **Sí:** el bucle de `requestAnimationFrame` sigue vivo en `idle` y `gameover` y solo se salta el dibujo, como ya hace la pausa. **No:** pararlo y arrancarlo, porque complica las fases y la limpieza por un ahorro de unos 0,1 ms.
- **Sí:** la capa de bloques entra, aunque ahorra poco en valor absoluto, porque es el mayor coste fijo medido en partida. Si no cumple el objetivo de `clasico`, se descarta el paso 2 y se dice.
- **No:** pasar los sonidos a Web Audio o a un conjunto de elementos reutilizados. Cambia cómo se solapan y el beneficio medido es mínimo.
- **No:** quitar las asignaciones por frame.
- **Medida:** `devicePixelRatio` forzado a 1 para poder repetirla en otro navegador. Decidido sin consultar.

## Riesgos

| Riesgo                                                                                | Mitigación                                                                |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Pantalla desactualizada porque un cambio no activa la marca.                          | Lista cerrada de causas en el paso 1 y criterios de FIN, skin y reinicio. |
| El navegador descarta el canvas y, sin redibujo continuo, queda en negro.             | Redibujar en `contextrestored` y regenerar la capa.                       |
| La capa se reescala con `devicePixelRatio` fraccionario y los bloques salen borrosos. | Copiarla 1:1 en píxeles del canvas. Revisar con 1, 1,25 y 2.              |
| Copiar 800×600 píxeles cuesta más en la GPU que 60 sprites en algún equipo.           | Medir frames lentos; probar en un móvil. Si empeora, descartar el paso 2. |
| La mejora queda por debajo del ruido de la medida.                                    | Medir antes y después seguidos, alternando, y decirlo si no se distingue. |

## Lo que **no** entra en esta spec

- Cambios en los sonidos.
- Cambios en el marco CRT o en otros juegos.
- Cambios de reglas, puntuación, tiempos o aspecto.
- Tests automáticos.
