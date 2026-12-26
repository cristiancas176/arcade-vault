# SPEC 10 — Skins de los juegos: clásico, neón y retro

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Fecha:** 2026-12-26
> **Objetivo:** Dar a ASTEROIDES, BLOQUE BUSTER y SERPENTINA tres skins (`clasico`, `neon` y `retro`), con un selector en el reproductor y la preferencia guardada en el navegador.

_Nota: se implementó sin aprobación previa. `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores; los criterios de aceptación siguen sin marcar hasta la revisión manual._

## Alcance

**Dentro:**

- Sistema de skins común: tipo `GameSkin`, prop `skin` en `GameProps`, marca de qué juegos tienen skins en el registro y selector en el reproductor.
- Preferencia global en `localStorage`, con la clave `arcade-vault:skin`.
- Las tres skins de ASTEROIDES: fondo, nave, llama, asteroides, balas, partículas, power-up `3x`, HUD del canvas y cartel de inicio.
- Las tres skins de BLOQUE BUSTER: fondo, bloques (7 colores), explosiones, paleta, pelota, HUD del canvas (incluidas las vidas) y cartel de inicio.
- Las tres skins de SERPENTINA: fondo, rejilla, cuerpo, cabeza, ojos, fruta y cartel de inicio.
- `clasico` es el aspecto actual, sin cambios, y es el valor por defecto.
- Cambio de skin al momento, sin reiniciar el bucle ni la partida, también en pausa y en el cartel de inicio.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Skins de CAÍDA.
- Cambiar el aspecto del reproductor, del marco CRT o del resto de la plataforma.
- Guardar la preferencia en la cuenta o en la base.
- Skins elegibles por juego, skins desbloqueables y editor de colores.
- Sonidos distintos por skin.
- Tests automáticos.

## Modelo de datos

No hay tablas, columnas ni vistas nuevas, así que no hay migración ni se regenera `lib/supabase/database.types.ts`.

### Contrato (`components/game-contract.ts`)

```ts
export const GAME_SKINS = ["clasico", "neon", "retro"] as const;
export type GameSkin = (typeof GAME_SKINS)[number];

export type GameProps = {
  // …lo de siempre
  skin: GameSkin;
};
```

### Registro (`components/game-registry.ts`)

`GameEntry` gana `skins?: boolean`. El selector solo aparece cuando es `true`.

| `id`            | `skins` |
| --------------- | ------- |
| `asteroides`    | `true`  |
| `caida`         | —       |
| `bloque-buster` | `true`  |
| `serpentina`    | `true`  |

Los juegos sin `skins` reciben la prop y la ignoran.

### Preferencia

| Aspecto   | Valor                                                                        |
| --------- | ---------------------------------------------------------------------------- |
| Clave     | `arcade-vault:skin`                                                          |
| Valores   | `clasico`, `neon`, `retro`                                                   |
| Ámbito    | Global, para todos los juegos con skins                                      |
| Sin valor | `clasico`. Lo mismo con un valor inválido o si la lectura falla              |
| Prerender | `useSyncExternalStore` con `clasico` en el servidor y durante la hidratación |

### Colores de ASTEROIDES

| Elemento                 | `clasico`                | `neon`                  | `retro`               |
| ------------------------ | ------------------------ | ----------------------- | --------------------- |
| Fondo                    | `#000000`                | `#07001a`               | `#1d2b53`             |
| Nave (trazo / relleno)   | `#ffffff` / sin relleno  | `#00f5ff` / sin relleno | `#00e436` / `#008751` |
| Llama                    | `rgba(255,130,0,0.85)`   | `#ff8a00`               | `#ffa300`             |
| Asteroide (trazo / rell) | `#ffffff` / sin relleno  | `#ff2bd6` / `#22002f`   | `#ffccaa` / `#ab5236` |
| Balas                    | `#ffffff`, círculo       | `#f5ff00`, círculo      | `#ffec27`, cuadrado   |
| Partículas (RGB)         | `255,255,255`, línea     | `255,122,236`, línea    | `255,163,0`, píxel    |
| Power-up `3x`            | `#00ffff`                | `#39ff14`               | `#29adff`             |
| HUD del canvas           | `#ffffff`                | `#d9fbff`               | `#fff1e8`             |
| Título del cartel        | `#ffffff`                | `#00f5ff`               | `#ff004d`             |
| Texto del cartel         | `rgba(255,255,255,0.65)` | `#b9b4ff`               | `#c2c3c7`             |
| Grosor de línea          | ×1                       | ×1,3                    | ×2, uniones biseladas |
| Brillo (`shadowBlur`)    | 0                        | 12 px lógicos           | 0                     |

### Colores de BLOQUE BUSTER

| Elemento                 | `clasico`                | `neon`                               | `retro`                       |
| ------------------------ | ------------------------ | ------------------------------------ | ----------------------------- |
| Fondo                    | `#000`                   | `#07001a`                            | `#1d2b53`                     |
| Bloque gris              | sprite                   | `#c8d6ff`                            | `#c2c3c7`                     |
| Bloque rojo              | sprite                   | `#ff3b30`                            | `#ff004d`                     |
| Bloque amarillo          | sprite                   | `#f5ff00`                            | `#ffec27`                     |
| Bloque cian              | sprite                   | `#00f5ff`                            | `#29adff`                     |
| Bloque magenta           | sprite                   | `#b14dff`                            | `#83769c`                     |
| Bloque rosa (`hotpink`)  | sprite                   | `#ff2bd6`                            | `#ff77a8`                     |
| Bloque verde             | sprite                   | `#39ff14`                            | `#00e436`                     |
| Paleta (cuerpo / puntas) | sprite                   | `#00f5ff` / `#ff2bd6`                | `#ffa300` / `#ab5236`         |
| Pelota y vidas           | sprite                   | `#ffffff`, brillo amarillo `#f5ff00` | `#fff1e8`, círculo de píxeles |
| Explosión                | sprite (gris usa rojo)   | marco que crece y se apaga           | cuadrados que se dispersan    |
| Texto del HUD            | `#fff`                   | `#d9fbff`                            | `#fff1e8`                     |
| Título del cartel        | `#fff`                   | `#00f5ff`                            | `#ffec27`                     |
| Texto del cartel         | `rgba(255,255,255,0.65)` | `#b9b4ff`                            | `#c2c3c7`                     |
| Brillo (`shadowBlur`)    | 0                        | 12 px lógicos                        | 0                             |

### Colores de SERPENTINA

| Elemento              | `clasico`                | `neon`                      | `retro`                  |
| --------------------- | ------------------------ | --------------------------- | ------------------------ |
| Fondo                 | `#12121c`                | `#07001a`                   | `#000000`                |
| Rejilla               | `#1f1f2e`                | `#24105c`                   | `#1d2b53`                |
| Cabeza                | `#b9f27c`                | `#ff2bd6`                   | `#fff1e8`                |
| Cuerpo                | `#4caf50`                | `#00f5ff`                   | `#29adff`                |
| Ojos                  | `#12121c`, círculo       | `#07001a`, círculo          | `#000000`, cuadrado      |
| Esquinas de segmento  | radio 8                  | radio 8                     | rectas                   |
| Fruta                 | sprite original          | original con halo `#f5ff00` | copia en paleta limitada |
| Título del cartel     | `#ffffff`                | `#00f5ff`                   | `#ff004d`                |
| Texto del cartel      | `rgba(255,255,255,0.65)` | `#b9b4ff`                   | `#c2c3c7`                |
| Brillo (`shadowBlur`) | 0                        | 12 px lógicos               | 0                        |

Paleta de las frutas en `retro` (PICO-8 y su paleta extendida): `#fff1e8`, `#c2c3c7`, `#83769c`, `#7e2553`, `#ff004d`, `#ff6c24`, `#ff6e59`, `#ffa300`, `#ffec27`, `#ffccaa`, `#ab5236`, `#00e436`, `#00b543`, `#008751`, `#29adff`, más un marrón claro propio, `#c8913f`, para que el cacahuete no salga rosa.

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`.

1. **Sistema de skins.** `GameSkin` y la prop `skin` en el contrato, `skins` en el registro y, en `game-player.tsx`, la preferencia y el selector.
   - **Verificación:** los cuatro juegos se ven y se juegan como antes.
2. **ASTEROIDES.** Paletas `Record<GameSkin, …>` en `asteroids-game.tsx`, lectura de `skin` mediante una ref, redibujado en pausa y `skins: true` en el registro.
   - **Verificación:** el selector aparece solo en ASTEROIDES y las tres skins cambian en caliente.
3. **BLOQUE BUSTER.** Paletas en `bloque-buster-game.tsx`; `neon` y `retro` se dibujan con primitivas del canvas y los bloques con brillo se generan una vez por color. `skins: true`.
   - **Verificación:** el selector aparece y `clasico` se ve como antes.
4. **SERPENTINA.** Paletas en `serpentina-game.tsx`, copia recoloreada de las frutas para `retro` (generada una vez) y `skins: true`.
   - **Verificación:** el selector aparece y `clasico` se ve como antes.
5. **Documentación.** `CLAUDE.md` y `README.md`.

Reglas del componente:

- La skin se lee con una ref, como `paused`: el efecto del bucle no depende de ella.
- En pausa, el bucle solo redibuja si la skin ha cambiado. No avanza el juego.
- El brillo se multiplica por `devicePixelRatio`, porque `shadowBlur` no lo escala la transformación.
- Sin assets ni dependencias nuevas, y sin `ctx.filter`.

## Criterios de aceptación

Las comprobaciones en el navegador son manuales.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias, assets ni migraciones.
- [ ] `game-player.tsx` no importa ningún juego concreto.
- [ ] Sin errores de hidratación ni de consola en `/games/asteroides/play`, `/games/bloque-buster/play` y `/games/serpentina/play`, con y sin preferencia guardada.

**Selector y preferencia**

- [ ] El selector aparece en ASTEROIDES, BLOQUE BUSTER y SERPENTINA, y no en CAÍDA ni en las maquetas.
- [ ] Sin preferencia, la skin activa es CLÁSICO y los juegos se ven como antes.
- [ ] La elección se mantiene al recargar y al salir y volver.
- [ ] Con un valor inválido en `arcade-vault:skin`, se usa CLÁSICO.
- [ ] Después de pulsar un botón del selector, Espacio dispara y no vuelve a pulsarlo.
- [ ] A 375 px de ancho el selector no se sale de la pantalla.

**Juego**

- [ ] Cambiar de skin en el cartel de inicio, en plena partida y en pausa se ve al momento, sin reiniciar la partida ni mover nada.
- [ ] En las tres skins se distinguen nave, asteroides, balas y power-up sobre el fondo.
- [ ] En BLOQUE BUSTER se distinguen paleta, pelota, los 7 colores de bloque y las vidas; las explosiones duran lo mismo en las tres skins.
- [ ] En SERPENTINA se distinguen cabeza, cuerpo y las 22 frutas en las tres skins.
- [ ] NEÓN tiene brillo. RETRO tiene formas planas y ningún brillo.
- [ ] Controles, colisiones, puntos y tiempos no cambian con la skin.

## Decisiones

- **Sí:** selector dentro del HUD, en su propia fila, con las fichas `.chip` de la biblioteca. **No:** estilos nuevos.
- **Sí:** el botón suelta el foco al pulsarlo, como PAUSA.
- **Sí:** si el almacenamiento no deja escribir, la elección vale solo hasta recargar.
- **Sí:** el brillo de NEÓN no se aplica a las partículas, para no penalizar las explosiones.
- **Sí:** RETRO usa una paleta inspirada en la de PICO-8, con relleno plano, líneas gruesas y balas y partículas cuadradas. **No:** dibujar a baja resolución y escalar.
- **Sí:** las formas y los radios de colisión son los mismos en las tres skins.
- **Sí:** en NEÓN y RETRO las partículas se dibujan encima de los asteroides, porque el relleno taparía la explosión. CLÁSICO mantiene su orden.
- **Sí:** BLOQUE BUSTER dibuja `neon` y `retro` con primitivas, en los mismos rectángulos que los sprites. **No:** teñir el spritesheet, porque conserva el relieve.
- **Sí:** en `neon` y `retro` de BLOQUE BUSTER la explosión de un bloque gris usa su propio color; `clasico` usa la roja.
- **Sí:** en RETRO la serpiente es azul sobre fondo negro, para distinguirse de las frutas verdes y moradas.
- **Sí:** las frutas de `retro` se recolorean una vez en un canvas aparte. **No:** un segundo PNG.
- **No:** cambiar el fondo del marco CRT ni sus líneas de barrido, que se aplican igual a las tres.

## Riesgos

| Riesgo                                                               | Mitigación                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `shadowBlur` baja los fotogramas en NEÓN con muchos objetos.         | No se aplica a las partículas. Revisar a mano en niveles altos.     |
| Error de hidratación al leer `localStorage`.                         | El servidor y la hidratación usan `clasico`.                        |
| Con una preferencia distinta, el primer fotograma sale en `clasico`. | Se acepta: dura un instante.                                        |
| `clasico` cambia sin querer al parametrizar los colores.             | La paleta `clasico` conserva los mismos valores, grosores y formas. |
| El bloque magenta de `retro` contrasta poco con el fondo.            | Revisar a mano en los niveles 1 a 4.                                |
| Recolorear las frutas provoca un tirón.                              | Se hace una sola vez y el `dt` está limitado.                       |

## Lo que **no** entra en esta spec

- Skins de CAÍDA.
- Cambios de aspecto fuera del canvas del juego y del selector.
- Preferencia en la base o en la cuenta.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec o se añade a esta antes de implementarlo.
