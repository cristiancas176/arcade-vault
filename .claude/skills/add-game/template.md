# Template de spec para un juego nuevo en Arcade Vault

Molde que usa `/add-game`. **No copiar tal cual:** los `{{PLACEHOLDERS}}` se sustituyen por los valores del juego y se quita lo que no aplique.

| Placeholder          | Descripción                                         |
| -------------------- | --------------------------------------------------- |
| `{{NN}}`             | Número de la spec (`07`)                            |
| `{{ID}}`             | Slug kebab-case, PK de `games` y URL                |
| `{{TITLE}}`          | Título en mayúsculas                                |
| `{{COMPONENT}}`      | Componente en PascalCase (`TetrisGame`)             |
| `{{CAT}}`            | `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`            |
| `{{COVER}}`          | Clase `cover-*`                                     |
| `{{COLOR}}`          | `cyan`, `magenta`, `yellow` o `green`               |
| `{{POSITION}}`       | Orden en el catálogo                                |
| `{{SHORT}}`          | Descripción corta                                   |
| `{{LONG}}`           | Descripción larga                                   |
| `{{CANVAS}}`         | Resolución lógica (`800×600`)                       |
| `{{CONTROLS}}`       | Teclas y acciones                                   |
| `{{GAME_OVER}}`      | Condiciones de fin                                  |
| `{{HUD_FIELDS}}`     | Cifras del HUD                                      |
| `{{SOURCE}}`         | Carpeta de referencia o «creado desde cero»         |

---

## Cabecera

```markdown
# SPEC {{NN}} — Juego jugable: {{TITLE}}

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** YYYY-MM-DD
> **Objetivo:** Hacer jugable {{TITLE}} (`/games/{{ID}}`) con su leaderboard, a partir de {{SOURCE}}.
```

## Alcance

```markdown
## Alcance

**Dentro:**

- Fila `{{ID}}` de `games` con `playable = true`, por migración.
- `components/{{ID}}-game.tsx`: todo el juego en un componente (clases, bucle y canvas).
- Conexión con el reproductor: {{HUD_FIELDS}}, pausa, FIN y modal de fin de partida.
- Documentación en `CLAUDE.md` y `README.md`.

**Fuera de alcance (para futuras specs):**

- Controles táctiles, mando y teclas configurables.
- Autenticación real y protección contra trampas.
- Tests automáticos.
```

## Modelo de datos

```markdown
## Modelo de datos

No hay tablas nuevas. Migración en `supabase/migrations/`, aplicada con el MCP de Supabase.

Si se activa una maqueta:

\`\`\`sql
update public.games set playable = true where id = '{{ID}}';
\`\`\`

Si es una entrada nueva (`position` es única: para insertar en medio hay que desplazar antes):

\`\`\`sql
insert into public.games
  (id, position, title, short_description, long_description, category, cover, color, playable)
values
  ('{{ID}}', {{POSITION}}, '{{TITLE}}', '{{SHORT}}', '{{LONG}}', '{{CAT}}', '{{COVER}}', '{{COLOR}}', true);
\`\`\`

### Interfaz del componente `{{COMPONENT}}`

- `ref`: `start()`, `restart()`, `end()`.
- Props: `paused`, `onStats`, `onPhase` (`idle`, `playing`, `gameover`), `onGameOver(score)` una vez por partida.

### Reglas del juego

Resolución {{CANVAS}}. Teclas: {{CONTROLS}}. Fin: {{GAME_OVER}}.
Tabla con velocidades, tiempos, puntos, vidas y niveles.
```

## Plan de implementación

```markdown
## Plan de implementación

Cada paso deja la aplicación funcionando y sin errores de `npx tsc --noEmit`. Antes de escribir código de Next.js, leer la guía de `node_modules/next/dist/docs/`.

1. **Generalizar el reproductor** (solo si no está hecho): tipos compartidos en `components/game-contract.ts`, registro `id → componente y stats iniciales` en `components/game-registry.ts`, y `game-player.tsx` pinta el HUD según las stats. ASTEROIDES no cambia.
2. **Piezas del juego:** constantes, utilidades y clases en `components/{{ID}}-game.tsx`. Assets en `public/games/{{ID}}/`.
3. **Bucle y fases:** estado dentro del `useEffect`, teclado, cartel de inicio, `update`, `draw` y limpieza.
4. **Reproductor:** registrar el juego y conectar HUD, pausa y fin. Sin overlay de fin en el canvas.
5. **Catálogo:** aplicar la migración (y la portada si es nueva).
6. **Documentación:** `CLAUDE.md` y `README.md`.

Reglas del componente:

- Nada global: la limpieza del efecto cancela el bucle, los listeners y el audio (`<Activity>` oculta la ruta).
- Canvas × `devicePixelRatio`, centrado en el marco 4:3 sin deformar.
- `preventDefault` solo en las teclas del juego y nunca en campos de texto. `P` es del reproductor.
- `dt` máximo de 50 ms y se descarta el primero al reanudar.
```

## Criterios de aceptación

```markdown
## Criterios de aceptación

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` sin errores.
- [ ] No se añaden dependencias y `references/started-games/` no cambia.
- [ ] La tarjeta de {{TITLE}} aparece en `/games` y `/games/{{ID}}` carga con sus datos.
- [ ] `/games/{{ID}}/play` muestra el cartel de inicio y se juega con {{CONTROLS}}.
- [ ] (Un criterio por cada mecánica, forma de puntuar y {{GAME_OVER}}.)
- [ ] El HUD de React muestra {{HUD_FIELDS}} en tiempo real.
- [ ] PAUSA, `P` y cambiar de pestaña congelan el juego; REANUDAR sigue sin salto.
- [ ] Al terminar o con FIN se abre el modal con la puntuación real; JUGAR DE NUEVO empieza de cero.
- [ ] Con sesión, guardar muestra la marca en el detalle y en el Salón sin recargar.
- [ ] Como invitado solo aparece el enlace a `/auth`.
- [ ] Sin puntuaciones se ve «Sé el primero en entrar al salón de la fama».
- [ ] Salir y volver muestra el cartel de inicio y no duplica el juego.
- [ ] ASTEROIDES se juega y puntúa igual que antes.
```

## Decisiones

```markdown
## Decisiones

- **Sí:** {maqueta activada o entrada nueva}, y por qué.
- **Sí:** un componente por juego con callbacks. El juego no conoce la plataforma.
- **Sí:** registro de juegos y la ruta `/games/[id]/play` de siempre. **No:** una página por juego.
- **Sí:** el fin lo muestra el modal de React. **No:** overlay en el canvas.
- **No:** código nuevo para el leaderboard. Basta `playable`.
- **No:** motor o `CanvasGame` genérico compartido.
```

## Riesgos (opcional)

Tabla de riesgo y mitigación: listeners vivos con la ruta oculta, assets que fallan, proporción del canvas, caché del catálogo (dura horas).

## Lo que no entra

Repetir al final lo que queda fuera.

---

## Reglas del documento generado

- Nombres concretos: funciones reales y rutas completas.
- Sin TODOs: una decisión pendiente se documenta con su razón.
- Sin código ejecutable largo.
- Markdown estándar.
