# SPEC JAM RANARIA 03 — RANARIA: sonido, efectos y sensación de juego

> **Estado:** Borrador
> **Depende de:** SPEC JAM RANARIA 01, SPEC JAM RANARIA 02
> **Fecha:** 2026-12-26
> **Objetivo:** Pulir RANARIA (`/games/ranaria/play`) con sonido y música propios sintetizados, efectos visuales y ajustes de control.

## Alcance

**Dentro:**

- Efectos de sonido sintetizados con Web Audio.
- Una melodía original en bucle.
- Silenciar con la tecla `M`.
- Animación del salto, partículas, textos de puntos, sacudida de pantalla y aviso de poco tiempo.
- Respeto de `prefers-reduced-motion`.
- Tolerancias más amables en colisiones y plataformas.

**Fuera de alcance (para futuras specs):**

- Controles de volumen y recordar el silencio entre visitas.
- Archivos de audio o de imagen.
- Contenido nuevo: barrios, enemigos o mecánicas.
- Controles táctiles, mando y vibración.
- Tests automáticos.

## Modelo de datos

No hay cambios en la base de datos, en el contrato, en el registro ni en `game-player.tsx`. Todo va en `components/ranaria-game.tsx` y en un módulo nuevo, `components/ranaria-audio.ts`, con `createRanariaAudio()`, que devuelve `play(efecto)`, `setMusic(activa)`, `suspend()`, `resume()` y `close()`. El módulo no guarda estado global.

Las cifras iniciales del HUD siguen siendo `score: 0, lives: 3, level: 1`.

### Sonidos

| Efecto           | Cuándo                   | Síntesis                                              |
| ---------------- | ------------------------ | ----------------------------------------------------- |
| Salto            | Cada salto               | Onda triangular de 330 a 520 Hz en 80 ms              |
| Atropello        | Choque con un vehículo   | Onda cuadrada de 160 a 60 Hz en 250 ms                |
| Chapuzón         | Caída al agua            | Ruido blanco con filtro de paso bajo a 900 Hz, 300 ms |
| Entrega          | Carta en un nenúfar      | Triangular: 659, 784 y 988 Hz, 90 ms cada una         |
| Gota             | Recoger una gota         | Senoidal de 1200 a 1600 Hz en 120 ms                  |
| Nivel completado | 4 nenúfares ocupados     | Triangular: 523, 659, 784 y 1047 Hz, 110 ms cada una  |
| Aviso            | Garza o viento           | Dos pulsos cuadrados de 440 Hz, 70 ms                 |
| Poco tiempo      | Cada segundo desde los 5 | Senoidal de 880 Hz, 60 ms                             |
| Fin              | Última vida o FIN        | Cuadrada: 392, 330 y 262 Hz, 180 ms cada una          |

### Música

Melodía propia a 108 pulsos por minuto, en corcheas, con onda triangular y un bajo senoidal en la primera corchea de cada compás. Volumen: música 0,08 y efectos 0,2.

| Compás | Melodía               | Bajo |
| ------ | --------------------- | ---- |
| 1      | D4 – F4 A4 – G4 F4 D4 | D2   |
| 2      | C4 – E4 G4 – A4 G4 E4 | C2   |
| 3      | F4 A4 – C5 A4 – G4 F4 | F2   |
| 4      | E4 – G4 E4 D4 – – –   | A1   |

`–` es un silencio. Con poco tiempo (5 s o menos) la melodía va un 15 % más rápida.

### Efectos visuales

| Efecto             | Valor                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Salto              | Tila se estira a 1,25 de alto a mitad del salto y se aplasta a 0,85 durante 60 ms al caer |
| Atropello          | 16 partículas turquesa y coral, 500 ms. Sacudida de 6 px durante 200 ms                   |
| Chapuzón           | 3 anillos que crecen de 10 a 40 px en 600 ms                                              |
| Entrega            | 12 pétalos desde el nenúfar, 700 ms, y el texto de los puntos subiendo 30 px en 800 ms    |
| Gota               | Texto `+50` durante 600 ms                                                                |
| Tiempo             | Barra verde, amarilla bajo 10 s y magenta parpadeante bajo 5 s                            |
| Agua               | Líneas onduladas que se desplazan en la dirección de cada carril                          |
| Partículas máximas | 120 a la vez                                                                              |

Con `prefers-reduced-motion: reduce` no hay sacudida, parpadeo ni estiramiento, y las partículas no se dibujan.

### Sensación de juego

| Ajuste                | Antes (01)        | Después                                      |
| --------------------- | ----------------- | -------------------------------------------- |
| Zona de atropello     | 30×30             | 26×26                                        |
| Borde de plataforma   | Sin margen        | El centro puede quedar hasta 8 px fuera      |
| Salto en cola         | Cualquier momento | Solo en los últimos 80 ms del salto en curso |
| Entrega en el nenúfar | 30 px del centro  | 34 px del centro                             |

### Controles

| Entrada | Acción                        |
| ------- | ----------------------------- |
| `M`     | Silenciar o activar el sonido |

El estado de silencio se muestra en el panel del canvas (`M: SONIDO SÍ` o `NO`). El resto de controles no cambia.

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/`.

1. **Audio.** Crear `components/ranaria-audio.ts` y conectar los efectos en `ranaria-game.tsx`. El `AudioContext` se crea con la primera pulsación de Espacio.
   - **Verificación:** cada evento suena y la consola no muestra avisos de reproducción.
2. **Música y silencio.** Programar la melodía con el reloj del `AudioContext` y añadir la tecla `M`.
   - **Verificación:** la música calla en pausa, en el fin y al salir de la ruta.
3. **Efectos visuales.** Partículas, textos, anillos, estiramiento, sacudida, agua y barra de tiempo, con la comprobación de `prefers-reduced-motion`.
4. **Ajustes.** Aplicar las tolerancias de la tabla y jugar los 4 barrios.
5. **Documentación.** En `README.md`: la tecla `M`. En `CLAUDE.md`: `ranaria-audio.ts`.

Reglas del componente:

- Las de las specs 01 y 02 siguen vigentes.
- La limpieza del efecto llama a `close()`: no queda ningún sonido con la ruta oculta.
- En pausa se llama a `suspend()` y al reanudar a `resume()`.
- Si Web Audio no está disponible o el navegador lo rechaza, el juego sigue sin sonido y sin errores.
- La sacudida desplaza solo el dibujo, nunca las posiciones de la lógica.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias ni archivos de audio o de imagen.
- [ ] Cada efecto de la tabla suena en su momento.
- [ ] La melodía se repite sin cortes y se acelera con 5 s o menos.
- [ ] `M` silencia música y efectos, y el panel lo indica.
- [ ] PAUSA, `P` y cambiar de pestaña detienen el sonido, y REANUDAR lo recupera.
- [ ] Salir de la ruta corta todo el sonido, y volver no lo duplica.
- [ ] Atropello, chapuzón, entrega y gota muestran su efecto.
- [ ] Con movimiento reducido no hay sacudida, parpadeo, estiramiento ni partículas.
- [ ] Las tolerancias nuevas coinciden con la tabla.
- [ ] La puntuación y el leaderboard funcionan igual que antes.

## Decisiones

- **Sí:** sonido y melodía sintetizados y originales. **No:** samples ni melodías de otros juegos.
- **Sí:** tecla `M` dentro del componente. **No:** botón en el reproductor, porque habría que cambiarlo.
- **No:** recordar el silencio, para no añadir almacenamiento.
- **Sí:** audio en un módulo aparte, porque el componente ya es grande.
- **Sí:** tolerancias a favor del jugador.
- **Sí:** respetar `prefers-reduced-motion`.

## Riesgos

| Riesgo                                                                                  | Mitigación                                                               |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| El navegador bloquea el audio sin un gesto del usuario.                                 | Crear o reanudar el contexto en la pulsación de Espacio o de una flecha. |
| Sonido vivo con la ruta oculta.                                                         | `close()` en la limpieza del efecto y criterio específico.               |
| La música cansa.                                                                        | Volumen bajo y tecla `M`.                                                |
| Las partículas bajan los fotogramas en móviles.                                         | Tope de 120.                                                             |
| Las tolerancias cambian la dificultad y las puntuaciones anteriores no son comparables. | Se acepta; conviene implementar la 03 antes de publicar el juego.        |

## Lo que **no** entra en esta spec

- Volumen ajustable, archivos de audio y vibración.
- Contenido nuevo.
- Controles táctiles y mando.
- Tests automáticos.
