# SPEC JAM RANARIA 02 — RANARIA: barrios, peligros y gotas de rocío

> **Estado:** Borrador
> **Depende de:** SPEC JAM RANARIA 01
> **Fecha:** 2026-12-26
> **Objetivo:** Dar variedad a RANARIA (`/games/ranaria/play`) con cuatro barrios propios, peligros nuevos y un objeto recogible, sobre el juego base.

## Alcance

Todo el contenido es original de RANARIA: no reproduce niveles ni enemigos de ningún juego comercial.

**Dentro:**

- Cuatro barrios que se alternan por nivel, cada uno con sus carriles.
- Hojas frágiles que se hunden al pisarlas.
- Una garza que vigila los nenúfares y la isla.
- Rachas de viento que aceleran el río.
- Un barrio nocturno con visibilidad reducida.
- Gotas de rocío recogibles.
- Rótulo del barrio al empezar cada nivel.

**Fuera de alcance (para futuras specs):**

- Sonido, música, partículas y sacudida de pantalla: entran en la SPEC JAM RANARIA 03.
- Selector de barrio o de nivel.
- Vidas extra, poderes y jefes.
- Controles táctiles y mando.
- Tests automáticos.

## Modelo de datos

No hay cambios en la base de datos ni migraciones. No cambian `components/game-contract.ts`, `components/game-registry.ts` ni `game-player.tsx`: todo va en `components/ranaria-game.tsx`.

Las cifras iniciales del HUD siguen siendo `score: 0, lives: 3, level: 1`.

### Barrios

`barrio = ((nivel - 1) mod 4) + 1`. El multiplicador de velocidad de la SPEC JAM RANARIA 01 se aplica sobre estas velocidades.

| Barrio | Nombre   | Niveles   | Novedad                    |
| ------ | -------- | --------- | -------------------------- |
| 1      | ARRABAL  | 1, 5, 9…  | Los carriles de la spec 01 |
| 2      | MERCADO  | 2, 6, 10… | Hojas frágiles             |
| 3      | AGUACERO | 3, 7, 11… | Hojas frágiles y viento    |
| 4      | VELADA   | 4, 8, 12… | Hojas frágiles y noche     |

Cada celda es `velocidad · n × ancho`. La dirección y la fase de cada fila no cambian.

| Fila | ARRABAL     | MERCADO    | AGUACERO   | VELADA     |
| ---- | ----------- | ---------- | ---------- | ---------- |
| 2    | 75 · 3×120  | 80 · 3×110 | 70 · 3×140 | 65 · 3×120 |
| 3    | 50 · 2×200  | 60 · 2×180 | 45 · 3×150 | 50 · 2×200 |
| 4    | 90 · 4×100  | 70 · 4×100 | 85 · 4×90  | 75 · 4×100 |
| 5    | 60 · 3×150  | 75 · 3×130 | 55 · 3×160 | 60 · 3×150 |
| 7    | 70 · 3×100  | 80 · 4×100 | 60 · 3×100 | 65 · 2×100 |
| 8    | 140 · 2×45  | 120 · 3×45 | 110 · 2×45 | 130 · 2×45 |
| 9    | 100 · 2×150 | 90 · 2×150 | 80 · 2×150 | 90 · 2×150 |
| 10   | 80 · 3×70   | 95 · 3×70  | 70 · 3×70  | 75 · 3×70  |

### Mecánicas

| Mecánica         | Regla                                                                                                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hojas frágiles   | En los barrios 2 a 4, las plataformas de la fila 4 son hojas. Se hunden 1,5 s después de que Tila aterrice, parpadean los últimos 0,5 s y vuelven a los 3 s. Aterrizar en una hundida es caer al agua            |
| Garza en la meta | Desde el nivel 2, cada 8 s elige un nenúfar libre: 1 s de sombra (todavía seguro) y 3 s de garza. Entregar con la garza posada quita una vida                                                                    |
| Garza en la isla | Desde el nivel 2, quedarse 4 s seguidos en la fila 6 cuesta una vida. La sombra aparece a los 3 s. Salir de la isla reinicia la cuenta                                                                           |
| Viento           | En AGUACERO, cada 10 s: 1 s de aviso con flechas en el panel y 3 s en los que las filas 2 a 5 van 1,5 veces más rápido                                                                                           |
| Noche            | En VELADA, una capa negra con opacidad 0,85 cubre las filas 1 a 11, salvo un radio de 130 px alrededor de Tila, los faros de los vehículos (cono de 90 px) y el brillo de los nenúfares. El panel no se oscurece |
| Gotas de rocío   | 3 por nivel, en casillas distintas al azar de las filas 6 a 10. Se recogen al aterrizar en su casilla y valen 50 puntos. Lo recogido no reaparece al perder una vida                                             |
| Rótulo de barrio | 1,5 s con el nombre y el número de nivel en el panel, sin detener el juego                                                                                                                                       |

El temporizador de la garza en la meta, el del viento y el estado de las hojas se reinician al subir de nivel y al empezar partida. Con los tres nenúfares ocupados y la garza sobre el último, hay que esperar a que se vaya.

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/`.

1. **Barrios.** Convertir la tabla de carriles de `components/ranaria-game.tsx` en una lista `DISTRICTS` de 4 entradas, con la función `districtFor(level)` y el rótulo de barrio.
   - **Verificación:** el nivel 1 se juega como antes y el nivel 2 carga MERCADO.
2. **Gotas de rocío.** Colocación, dibujo, recogida y puntos.
   - **Verificación:** salen 3 gotas y cada una suma 50.
3. **Hojas frágiles.** Estado por plataforma y su efecto en `findPlatform`.
4. **Garza.** Temporizadores de meta e isla, sombra y dibujo (`drawHeron`).
5. **Viento y noche.** Multiplicador temporal del río, sin saltos de posición (acumular el desplazamiento por carril en lugar de calcularlo desde `t`), y capa de oscuridad (`drawNight`).
   - **Verificación:** al empezar y terminar una racha, las plataformas no dan saltos.
6. **Documentación.** En `README.md`: barrios, peligros y puntos de las gotas. En `CLAUDE.md`: actualizar la descripción de `ranaria-game.tsx`.

Para probar los barrios se puede cambiar a mano el nivel inicial mientras se desarrolla; ese cambio no se guarda.

Reglas del componente:

- Las de la SPEC JAM RANARIA 01 siguen vigentes.
- Todos los temporizadores nuevos avanzan con el `dt` del bucle. No se usa `setTimeout` ni `setInterval`, para que la pausa los detenga.
- `restart()` reinicia barrio, gotas, hojas, garza y viento.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias, migraciones ni archivos de imagen.
- [ ] Los niveles 1 a 4 muestran ARRABAL, MERCADO, AGUACERO y VELADA, y el 5 vuelve a ARRABAL con más velocidad.
- [ ] Las hojas se hunden 1,5 s después de pisarlas, avisan antes y vuelven a los 3 s.
- [ ] La garza avisa con su sombra 1 s antes de ocupar un nenúfar y nunca elige uno ocupado.
- [ ] Entregar en el nenúfar de la garza quita una vida.
- [ ] Quedarse 4 s en la isla quita una vida desde el nivel 2, y no en el nivel 1.
- [ ] El viento avisa 1 s antes y acelera solo el río durante 3 s, sin saltos de posición.
- [ ] En VELADA se ven Tila y su entorno, los faros y los nenúfares, y el panel de tiempo sigue legible.
- [ ] Cada nivel tiene 3 gotas, cada una suma 50 y no reaparece.
- [ ] La pausa detiene todos los temporizadores nuevos.
- [ ] JUGAR DE NUEVO vuelve a ARRABAL sin restos de la partida anterior.
- [ ] Guardar la puntuación y el leaderboard funcionan igual que antes.

## Decisiones

- **Sí:** cuatro barrios en bucle con una tabla de carriles cada uno. **No:** generación al azar, porque haría difícil comparar puntuaciones.
- **Sí:** hojas que se hunden al pisarlas, con aviso. **No:** plataformas que se sumergen en ciclo fijo.
- **Sí:** un solo enemigo, la garza, con dos usos y siempre con aviso.
- **Sí:** gotas de 50 puntos como premio por arriesgarse en la autopista. **No:** vidas extra.
- **Sí:** el nivel 1 queda igual que en la spec 01, como zona de aprendizaje.
- **No:** selector de nivel, porque permitiría inflar la puntuación.

## Riesgos

| Riesgo                                                                                       | Mitigación                                                                                  |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| La noche resulta injusta con el multiplicador alto.                                          | Faros visibles, radio de 130 px y velocidades de VELADA más bajas.                          |
| El viento o las hojas dejan el río sin paso durante unos segundos.                           | Aviso previo, filas 2, 3 y 5 nunca se hunden y el tiempo es de 30 s.                        |
| Las puntuaciones guardadas antes de esta spec no son comparables, porque cambian las reglas. | Se aceptan: implementar la 02 antes de publicar el juego, o asumir un leaderboard mezclado. |
| `components/ranaria-game.tsx` crece demasiado.                                               | Datos de barrios en una constante y una función pura por mecánica.                          |

## Lo que **no** entra en esta spec

- Sonido, música y efectos visuales (SPEC JAM RANARIA 03).
- Selector de nivel, vidas extra, poderes y jefes.
- Controles táctiles y mando.
- Tests automáticos.
