---
name: spec-impl-game
description: Implementa la spec aprobada de un juego siguiendo /spec-impl y, tras el OK del usuario, lanza en serie los agentes skin-designer y mobile-porter para ese juego. Solo para specs de juegos.
disable-model-invocation: true
argument-hint: <NN-spec-juego>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*), Bash(npm run:*), Bash(npx tsc:*)
---

# /spec-impl-game — Implementar un juego, ponerle skins y adaptarlo al móvil

Es `/spec-impl` para la spec de un juego, seguido de los agentes `skin-designer` y `mobile-porter`. Responde en español.

## Contexto de sesión

Estado actual del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "No existe la carpeta specs/"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo de configuración; valores por defecto: AutoCreateBranch: true, AutoCommitSteps: false"`

---

## 1. Implementación: sigue `spec-impl`

Lee `.claude/skills/spec-impl/SKILL.md` y sigue sus cuatro fases al pie de la letra. No la invoques con la herramienta Skill (no lo permite). Donde ese archivo dice `$ARGUMENTS`, usa: `$ARGUMENTS`. Donde habla del contexto de sesión, usa el de arriba.

Sobre esas fases, añade solo esto:

- **Tras la fase 1 y antes de crear la rama:** la spec tiene que ser de un juego. El `id` sale del nombre del archivo (`NN-<id>-game.md`); contrástalo con el plan de la spec. Si no es la spec de un juego, o no puedes determinar el `id`, para, explícalo y sugiere `/spec-impl`. No crees la rama ni toques código.
- **Al retomar una rama con todos los pasos ya hechos:** pasa directamente al apartado 2.

## 2. Punto de control tras el último paso

Comprueba:

1. El `id` está en `components/game-registry.ts`.
2. La migración que activa `playable` está aplicada en la base.
3. `npx tsc --noEmit` y `npm run lint` pasan.

Muestra el resultado real de cada comprobación y el mensaje final de `spec-impl`. Después pide al usuario que pruebe el juego y **espera su OK**. Sin OK, o con una comprobación fallida, no lances ningún agente.

## 3. Skins: `skin-designer`

Lanza con la herramienta `Agent` el agente `subagent_type: "skin-designer"`. Los agentes no ven esta conversación: en el encargo nombra el `id` del juego, la ruta de su spec y la rama actual, y pide que no haga commits.

Cuando termine, resume los archivos cambiados, el resultado de sus comprobaciones, sus decisiones y lo que el usuario debe revisar a mano. **Espera el OK** antes de seguir.

## 4. Móvil: `mobile-porter`

Con ese OK, lanza el agente `subagent_type: "mobile-porter"` con el mismo tipo de encargo y el mismo `id`.

Cuando termine, resume su resultado igual que en el apartado 3, indicando qué comprobaciones visuales no se hicieron.

## 5. Cierre

Resume en una sola respuesta el juego implementado, las skins y el móvil. Recuerda verificar los criterios de aceptación y actualizar el estado de la spec del juego, y que las specs que escriben los agentes se implementan sin aprobación previa.

## Reglas

- Los agentes van **uno después del otro**, nunca en el mismo mensaje. `mobile-porter` no se lanza hasta que `skin-designer` haya terminado.
- No inventes ni anticipes el resultado de un agente en curso.
- Si un agente falla o sus comprobaciones no pasan, informa y pregunta antes de seguir.
- Los agentes reciben solo el `id` del juego de esta spec.
- Nunca marques una spec como `Aprobado`. Los commits los rige `AutoCommitSteps`, como en `spec-impl`.
