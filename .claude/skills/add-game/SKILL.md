---
name: add-game
description: Genera una spec para añadir un juego canvas con leaderboard a Arcade Vault. Acepta una carpeta de references/started-games/ o una descripción libre del juego. No escribe código; solo produce specs/NN-<id>-game.md.
disable-model-invocation: true
argument-hint: '<carpeta de references/started-games/> o <descripción corta del juego>'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(date:*)
---

# /add-game — Generador de spec para un juego nuevo

Este skill produce una spec siguiendo el patrón de `specs/05-juego-asteroides.md` y `specs/06-juegos-y-leaderboard.md`. **No escribe código.** Solo genera el `.md`, que luego se implementa con `/spec-impl`.

Responde siempre en el idioma del prompt inicial.

## Contexto de sesión

Fecha de hoy (úsala en la cabecera, no la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Juegos de referencia:
!`ls references/started-games/ 2>/dev/null || echo "No hay juegos de referencia"`

---

## Fase 1 — Contexto del proyecto

Antes de preguntar nada:

1. Lee `CLAUDE.md` y `AGENTS.md`.
2. **Lee `.claude/skills/spec/SKILL.md`.** Es la referencia de formato, tono, secciones y calidad: en particular sus fases 3 y 4 y sus "Hard rules".
3. **Lee `.claude/skills/spec/template.md`**, el molde estructural de todas las specs. `template.md` de este skill lo adapta a los juegos.
4. Lee las dos specs más recientes, además de la 05 y la 06.
5. Lee `components/game-player.tsx`, `components/asteroids-game.tsx`, `lib/games.ts` y las migraciones de `supabase/migrations/`.
6. Si no existen las tablas `games` y `scores` en las migraciones, para y pide implementar antes la spec 06.
7. Comprueba si el reproductor ya está generalizado (`game-player.tsx` no importa ningún juego concreto). Si no, la generalización es el primer paso del plan.

## Fase 2 — Fuente del juego

Petición: `$ARGUMENTS`

- **Carpeta de referencia** (p. ej. `03-tetris`): lee `game.js`, `index.html`, el README y sus assets. Saca controles, puntuación, vidas y niveles, condiciones de fin, tamaño del canvas, lo que se pinta en el DOM y los listeners globales. Proponlo como respuesta tentativa y pide confirmación. La carpeta no se modifica.
- **Descripción libre:** pregunta todo en la fase 3. Si pide copiar un juego comercial de otros, propón uno original (nombre, personajes, arte y música propios) y dilo.
- **Sin argumentos:** pregunta si el juego viene de `references/started-games/` o se describe desde cero, y espera.

## Fase 3 — Preguntas por bloques

Bloques de 3 a 5 con `AskUserQuestion`, con tu recomendación primero. Espera la respuesta antes del siguiente.

**Bloque A — Identidad**

1. Si hay una maqueta parecida sin `playable` (Tetris → CAÍDA, Arkanoid → BLOQUE BUSTER), ¿activarla (recomendado) o crear una entrada nueva?
2. `id`, título, descripción corta y larga (propón los textos).
3. Categoría (`ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`), color (`cyan`, `magenta`, `yellow`, `green`), portada (clase `cover-*` de `app/arcade-vault.css`) y posición.

**Bloque B — Mecánica**

1. Tamaño del canvas y cómo encaja en el marco 4:3.
2. Controles.
3. Cifras del HUD: puntuación y, según el juego, vidas, nivel u otras.
4. Condiciones de fin, incluida la victoria.
5. Sin referencia: objetivo, entidades, velocidades y dificultad, con números.

**Bloque C — Alcance**

1. ¿Qué se porta y qué se deja fuera?
2. ¿Sonido?
3. ¿Se quita el overlay de fin del canvas? (recomendado: lo sustituye el modal).

El leaderboard no se pregunta: con `playable = true` ya funcionan el guardado, el top 10 del detalle y el Salón de la Fama. Guarda un entero de 1 a 10 000 000 y gana el más alto. Si el juego puntúa de otra forma (tiempo, menos es mejor), avisa: hace falta cambiar el esquema.

## Fase 4 — Generar la spec, sección por sección

Usa [template.md](template.md). Muestra **una sección cada vez** y pregunta: «¿Esta sección queda así o quieres ajustar algo?».

Orden: cabecera, alcance, modelo de datos, plan, criterios de aceptación, decisiones y riesgos.

## Fase 5 — Guardar

1. `NN` = número más alto de `specs/` más uno, con dos dígitos.
2. Archivo: `specs/NN-<id>-game.md`.
3. Confirma el nombre antes de escribir.
4. Estado `Borrador`.
5. Indica la ruta, recuerda cambiar el estado a `Aprobado` y sugiere `/spec-impl NN`. Para ahí.

## Reglas invariantes

- Nunca escribas código ni apliques migraciones.
- Nunca asumas decisiones que el usuario no confirmó.
- Nunca generes la spec entera de golpe.
- Si el juego ya es `playable`, avisa antes de continuar.
- La spec no crea las tablas `games` ni `scores`: ya existen.
