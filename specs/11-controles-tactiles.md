# SPEC 11 — Controles táctiles para jugar en el móvil

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09, SPEC 10
> **Fecha:** 2026-12-26
> **Objetivo:** Hacer jugables ASTEROIDES, CAÍDA, BLOQUE BUSTER y SERPENTINA en un móvil en vertical, con botones táctiles bajo la pantalla del juego.

## Alcance

**Dentro:**

- Botones táctiles bajo la pantalla en `/games/[id]/play`, con los botones propios de cada uno de los cuatro juegos.
- Visibles solo con puntero táctil (`pointer: coarse`): móviles y tabletas. En un PC no cambia nada.
- Mantener pulsado actúa como mantener la tecla, y se pueden pulsar varios botones a la vez.
- Empezar la partida con el botón de acción.
- En táctil, el cartel de inicio del canvas dice «PULSA EL BOTÓN PARA EMPEZAR» y no muestra la ayuda de teclas.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Orientación horizontal. Los botones se ven igual, pero no se garantiza que quepan con el juego.
- Gestos sobre el canvas (deslizar, arrastrar).
- Reordenar el reproductor, pantalla completa o bloquear el scroll de la página.
- Adaptar al móvil el resto del sitio.
- Controles en las maquetas de los juegos sin jugar.
- Mando físico, vibración y botones configurables.
- Tests automáticos.

## Modelo de datos

No hay tablas, columnas ni vistas nuevas, así que no hay migración ni se regenera `lib/supabase/database.types.ts`. Tampoco se guarda nada en el navegador.

### Contrato (`components/game-contract.ts`)

```ts
export type GameKey =
  "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Space";

export type GameControls = {
  // …start, restart y end, como hasta ahora
  /** Same effect as the keydown of that key; `repeat` marks a held one */
  press(key: GameKey, repeat?: boolean): void;
  /** Same effect as its keyup */
  release(key: GameKey): void;
};
```

Cada juego usa la misma función para el teclado y para `press`/`release`, con las mismas reglas: en pausa o en `gameover` no se procesa ninguna pulsación, y soltar funciona siempre.

### Registro (`components/game-registry.ts`)

`GameEntry` gana `touch`, con los botones de cada juego:

```ts
export type TouchButton = {
  key: GameKey;
  label: string;
  /** Holding it sends repeated presses */
  repeat?: boolean;
};

export type GameEntry = {
  // …component, initialStats y skins
  touch: {
    directions: TouchButton[];
    actions: TouchButton[];
  };
};
```

| `id`            | Izquierda (direcciones)                                                   | Derecha (acciones)             |
| --------------- | ------------------------------------------------------------------------- | ------------------------------ |
| `asteroides`    | ◀ `ArrowLeft` · ▲ `ArrowUp` · ▶ `ArrowRight`                              | DISPARO `Space`                |
| `caida`         | ◀ `ArrowLeft` (repite) · ▼ `ArrowDown` (repite) · ▶ `ArrowRight` (repite) | GIRAR `ArrowUp` · CAER `Space` |
| `bloque-buster` | ◀ `ArrowLeft` · ▶ `ArrowRight`                                            | SACAR `Space`                  |
| `serpentina`    | Cruceta ▲ ▼ ◀ ▶                                                           | EMPEZAR `Space`                |

EMPEZAR solo está activo antes de empezar la partida.

### Componente `TouchControls` (`components/touch-controls.tsx`)

| Aspecto            | Valor                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Posición           | Debajo del marco CRT: direcciones a la izquierda, acciones a la derecha                       |
| Visibilidad        | Solo CSS, con `@media (pointer: coarse)`                                                      |
| Tamaño             | Cada botón, al menos 56×56 px                                                                 |
| Eventos            | Pointer Events. `pointerdown` pulsa; `pointerup`, `pointercancel` y perder la captura sueltan |
| Repetición         | Solo los botones con `repeat`: 170 ms de espera y luego cada 50 ms                            |
| Gestos del sistema | Sin scroll, zoom, selección de texto ni menú contextual sobre los botones                     |
| Limpieza           | Al ocultarse la ruta o desmontarse, suelta todo y cancela las repeticiones                    |
| Fin de partida     | `inert`, como el HUD, mientras está el modal                                                  |

## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`.

1. **Entrada en los juegos.** `GameKey`, `press` y `release` en el contrato, e implementación en los cuatro componentes, compartida con sus listeners de teclado.
   - **Verificación:** los cuatro juegos se juegan con teclado como antes.
2. **Botones.** Crear `components/touch-controls.tsx`, añadir `touch` al registro y montarlo en `game-player.tsx` cuando el juego es jugable.
   - **Verificación:** en un móvil emulado se puede jugar una partida en los cuatro juegos; en escritorio no aparece nada.
3. **Cartel de inicio.** En los cuatro componentes, texto táctil según `matchMedia("(pointer: coarse)")`.
   - **Verificación:** el texto cambia en el móvil emulado y no en escritorio.
4. **Documentación.** `CLAUDE.md` (contrato, registro y `touch-controls.tsx`) y `README.md` (controles táctiles de cada juego).

## Criterios de aceptación

Las comprobaciones en el navegador son manuales, con Playwright. El móvil se emula con un contexto de 375×667, `hasTouch: true` e `isMobile: true`; cambiar solo el tamaño de la ventana no activa `pointer: coarse`.

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] No se añaden dependencias, assets ni migraciones.
- [ ] `game-player.tsx` y `touch-controls.tsx` no importan ningún juego concreto.
- [ ] Sin errores de hidratación ni de consola en las cuatro rutas de juego.
- [ ] En escritorio, los cuatro juegos se ven y se juegan como antes, también a 375 px de ancho.

**Botones**

- [ ] En el móvil emulado, cada juego muestra solo los botones de su fila de la tabla.
- [ ] Las maquetas de los juegos sin jugar no muestran botones.
- [ ] A 375×667, con un scroll se ven a la vez el canvas entero y todos los botones, sin salirse a los lados.
- [ ] Mantener un botón o tocarlo dos veces seguidas no desplaza la página, no hace zoom, no selecciona texto y no abre un menú.
- [ ] Al levantar el dedo, o sacarlo del botón y levantarlo, la acción deja de aplicarse.

**Juego**

- [ ] El botón de acción empieza la partida en los cuatro juegos.
- [ ] ASTEROIDES: se puede girar, acelerar y disparar a la vez, y cada toque de DISPARO dispara una vez.
- [ ] CAÍDA: mantener ◀, ▶ o ▼ repite el movimiento; CAER suelta una sola pieza por toque.
- [ ] BLOQUE BUSTER: la paleta se mueve mientras se mantiene ◀ o ▶, y SACAR lanza la pelota.
- [ ] SERPENTINA: la cruceta cambia la dirección, ignora el giro de 180° y reanuda tras perder una vida.

**Pausa, fin y navegación**

- [ ] Con el juego en pausa, los botones no hacen nada; al reanudar no queda ninguna dirección atascada.
- [ ] Con el modal de fin abierto, los botones no reaccionan.
- [ ] JUGAR DE NUEVO, GUARDAR PUNTUACIÓN, PAUSA, FIN y el selector de skin se pueden usar con el dedo.
- [ ] Salir y volver muestra el cartel de inicio, sin botones atascados.

**Cartel de inicio**

- [ ] En el móvil emulado, los cuatro carteles dicen «PULSA EL BOTÓN PARA EMPEZAR» y no nombran teclas.
- [ ] En escritorio, los carteles no cambian.

## Decisiones

- **Sí:** solo botones, iguales de predecibles en los cuatro juegos. **No:** arrastre ni gestos.
- **Sí:** solo vertical.
- **Sí:** detectar con `pointer: coarse`. **No:** el ancho de pantalla, que mostraría botones en una ventana estrecha de PC. **No:** botón para mostrarlos.
- **Sí:** un portátil táctil con ratón o panel táctil se trata como PC.
- **Sí:** cada juego muestra solo los botones que usa. **No:** un mando común con botones sin función.
- **Sí:** `press` y `release` en el contrato. **No:** simular eventos de teclado en `window`.
- **Sí:** los botones de cada juego se declaran en el registro, para que el reproductor no conozca los juegos.
- **Sí:** el reproductor no se reordena; se admite hacer scroll una vez.
- **Sí:** tocar el canvas de BLOQUE BUSTER sigue moviendo la paleta y sacando, porque el navegador lo convierte en ratón. No se añade ni se quita.
- **Sí:** quitar la ayuda de teclas del cartel en táctil.

## Riesgos

| Riesgo                                                                              | Mitigación                                                                              |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| La emulación no reproduce iOS: zoom con doble toque, selección al mantener pulsado. | `touch-action` y `user-select` en los botones. Probar en un teléfono antes de publicar. |
| Un botón se queda pulsado si el sistema interrumpe el toque.                        | Soltar con `pointercancel`, al perder la captura y en la limpieza.                      |
| El canvas mide unos 295 px de ancho a 375 px y sus textos se ven pequeños.          | Se acepta en esta spec. Revisar a mano.                                                 |
| En pantallas muy bajas no caben a la vez el juego y los botones.                    | Se garantiza solo desde 375×667.                                                        |
| Cambiar el manejo del teclado rompe el juego en PC.                                 | El paso 1 se verifica con teclado en los cuatro juegos.                                 |

## Lo que **no** entra en esta spec

- Orientación horizontal y gestos.
- Rediseño del reproductor o del resto del sitio en móvil.
- Vibración, mando físico y botones configurables.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
