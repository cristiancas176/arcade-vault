# SPEC 01 — MVP visual de las pantallas de Arcade Vault

> **Estado:** Implementado
> **Depende de:** Ninguna
> **Fecha:** 2026-12-15
> **Objetivo:** Llevar a rutas reales de Next.js las cinco pantallas de `references/templates/`, con datos de ejemplo y sin ningún juego, autenticación ni persistencia reales.

## Alcance

**Dentro:**

- Cinco pantallas con el mismo aspecto que el prototipo:

  | Pantalla           | Plantilla         | Ruta               |
  | ------------------ | ----------------- | ------------------ |
  | Biblioteca         | `biblioteca.jsx`  | `/`                |
  | Detalle del juego  | `detalle.jsx`     | `/games/[id]`      |
  | Reproductor        | `reproductor.jsx` | `/games/[id]/play` |
  | Salón de la Fama   | `salon.jsx`       | `/hall-of-fame`    |
  | Acceso             | `auth.jsx`        | `/auth`            |

- Barra de navegación, menú móvil y pie de página comunes a todas las rutas (`nav.jsx` y `app.jsx`).
- Pantalla 404 con el tema de la aplicación, para juegos y URLs que no existen.
- Datos de ejemplo de `data.jsx`: 8 juegos, 5 categorías y puntuaciones generadas con semilla.
- Búsqueda por nombre y filtro por categoría en la biblioteca.
- Pestañas por juego en el Salón de la Fama.
- Sesión simulada en memoria: cualquier usuario y contraseña son válidos.
- Reproductor con HUD estático, overlay de pausa y modal de fin de juego.

**Fuera de alcance (para futuras specs):**

- Cualquier juego jugable, incluido el bucle de juego y los controles.
- La simulación del prototipo que sube la puntuación y el nivel con un temporizador.
- Autenticación real, validación de credenciales y acceso con Google o GitHub.
- Persistencia de sesión o de puntuaciones, ya sea en `localStorage` o en servidor.
- Créditos funcionales: "CRÉDITOS · 03" es un texto fijo.
- Metadatos propios por ruta: todas usan los del layout raíz.
- Tests automáticos: el proyecto no tiene un ejecutor configurado.

## Modelo de datos

Los datos son constantes en código. No se leen ni se guardan en ningún otro sitio.

```ts
// lib/games.ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
  id: string; // también es el segmento de la URL: "bloque-buster"
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: string; // clase CSS de la portada: "cover-bricks"
  color: GameColor;
  best: number;
  plays: string; // ya formateado: "12.4K"
};

export const GAMES: Game[]; // los 8 juegos de data.jsx, en el mismo orden
export const CATEGORIES: ("TODOS" | GameCategory)[];
export function getGame(id: string): Game | undefined;
```

```ts
// lib/scores.ts
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/2026"
};

export function seededScores(seed: number, count?: number): ScoreRow[]; // count = 12
```

```ts
// components/session-provider.tsx
export type SessionUser = { name: string };

export type Session = {
  user: SessionUser | null; // null = invitado
  signIn: (name: string) => void;
  signOut: () => void;
};

export function useSession(): Session;
```

Convenciones:

- `seededScores` conserva el algoritmo del prototipo. Es determinista, así que servidor y cliente generan lo mismo.
- Semilla del detalle: `id.length * 17 + 3`, con 10 filas. Semilla del Salón: `id.length * 23 + 7`, con 12 filas.
- `signIn` aplica la regla del prototipo: nombre en mayúsculas, máximo 10 caracteres, y `PLAYER1` si está vacío.
- Los números se muestran con `toLocaleString("es-ES")`.
- Los identificadores del código van en inglés. Los textos de la interfaz van en español, copiados del prototipo.

## Plan de implementación

Regla común a todos los pasos: se reutilizan las clases de `app/arcade-vault.css`. Los estilos en línea del prototipo se pasan a utilidades de Tailwind cuando existe una equivalente.

1. **Datos.** Crear `lib/games.ts` y `lib/scores.ts` con el contenido de `data.jsx`. Verificar con `npx tsc --noEmit`.
2. **Sesión.** Crear `components/session-provider.tsx` (Client Component) con el contexto y `useSession`. Envolver el contenido de `#root` en `app/layout.tsx`. La página actual se ve igual.
3. **Pie y `<main>` comunes.** Crear `components/site-footer.tsx`. Mover `<main className="av-main">` de `app/page.tsx` a `app/layout.tsx` y añadir el pie debajo.
4. **Pantalla 404.** Crear `app/not-found.tsx` (Server Component) con el título "404", el texto "ESTE CARTUCHO NO EXISTE" y un enlace "VOLVER AL VAULT" a `/`. Verificar abriendo `/no-existe`.
5. **Barra de navegación.** Crear `components/nav.tsx` (Client Component) con logo, enlaces, créditos y botón de sesión. Añadirla al layout. El enlace activo se calcula con `usePathname`: "Biblioteca" está activo en `/` y en `/games/*`. Los enlaces a rutas aún no creadas llevan a la 404.
6. **Menú móvil.** Añadir a `components/nav.tsx` el botón hamburguesa, el fondo y el panel lateral. Se cierra al navegar, al pulsar el fondo y con Escape. Cerrado, el panel lleva `inert`.
7. **Tarjeta de juego.** Crear `components/game-card.tsx` (Client Component) con la inclinación al mover el ratón. La tarjeta entera es un único `<Link>` a `/games/[id]`, y "JUGAR" es un `<span className="btn">` dentro de ella. La inclinación se restablece al salir el ratón y al hacer clic.
8. **Biblioteca.** Crear `components/library.tsx` (Client Component) con hero, búsqueda, categorías, cuadrícula y estado "NO HAY RESULTADOS". `app/page.tsx` pasa a renderizarla.
9. **Detalle.** Crear `components/leaderboard.tsx` y `app/games/[id]/page.tsx` como Server Components. La página usa `generateStaticParams` con los 8 ids y llama a `notFound()` si `getGame` no encuentra el juego.
10. **Reproductor: HUD y CRT.** Crear `components/game-player.tsx` (Client Component) y `app/games/[id]/play/page.tsx`, con el mismo `generateStaticParams` y la misma comprobación. El HUD muestra puntuación `0`, vidas `♥ ♥ ♥` y nivel `01`. PAUSA alterna el overlay y SALIR vuelve al detalle.
11. **Reproductor: fin de juego.** Crear `components/game-over-modal.tsx` y abrirlo con el botón FIN. GUARDAR PUNTUACIÓN solo cambia el formulario por "▸ PUNTUACIÓN GUARDADA_". JUGAR DE NUEVO restablece la pantalla y VOLVER AL VAULT lleva a `/`.
12. **Acceso.** Crear `components/auth-form.tsx` (Client Component) y `app/auth/page.tsx`, con las pestañas INICIAR SESIÓN y CREAR CUENTA. Enviar llama a `signIn` y navega a `/`. JUGAR COMO INVITADO llama a `signOut` y navega a `/`. GOOGLE y GITHUB no hacen nada.
13. **Salón de la Fama.** Crear `components/hall-of-fame.tsx` (Client Component) y `app/hall-of-fame/page.tsx`, con pestañas, podio y tabla. Con sesión iniciada, añadir la fila "TU MEJOR MARCA EN {juego}" con las fórmulas del prototipo.
14. **Reinicio de estado.** En `game-player.tsx` y `auth-form.tsx`, restablecer el estado local en la limpieza de un `useLayoutEffect`, como indica `guides/preserving-ui-state.md`. Biblioteca y Salón no se tocan.
15. **Documentación.** Actualizar en `CLAUDE.md` la sección "Project", que hoy dice que solo existe una ruta, y describir las carpetas `components/` y `lib/`.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] Las rutas `/`, `/games/bloque-buster`, `/games/bloque-buster/play`, `/hall-of-fame` y `/auth` cargan sin errores en la consola, tampoco de hidratación.
- [ ] A 1280 px de ancho, cada pantalla muestra los mismos bloques, textos y colores que el prototipo `references/templates/Arcade Vault.html`.
- [ ] A 375 px de ancho, ninguna pantalla tiene desplazamiento horizontal.
- [ ] `/no-existe`, `/games/no-existe` y `/games/no-existe/play` muestran la pantalla 404 con el tema.
- [ ] `package.json` no tiene dependencias nuevas.

**Navegación**

- [ ] "Biblioteca" aparece activo en `/`, `/games/[id]` y `/games/[id]/play`. "Salón de la Fama" aparece activo en `/hall-of-fame`.
- [ ] A 840 px o menos, los enlaces se ocultan y el botón hamburguesa abre el panel lateral.
- [ ] El panel se cierra al elegir un enlace, al pulsar el fondo y con Escape.
- [ ] Solo con el teclado se puede ir de la biblioteca al detalle y del detalle al reproductor.

**Biblioteca y detalle**

- [ ] La biblioteca muestra 8 tarjetas al cargar.
- [ ] Buscar "ro" deja solo ROCAS. Elegir PUZZLE con la búsqueda vacía deja solo CAÍDA.
- [ ] Buscar "zzz" muestra "NO HAY RESULTADOS".
- [ ] Al volver del detalle a la biblioteca con un enlace, la búsqueda y la categoría se conservan.
- [ ] El detalle muestra 10 puntuaciones, idénticas tras recargar la página.

**Reproductor**

- [ ] La puntuación sigue en `0` y el nivel en `01` tras 10 segundos en la pantalla.
- [ ] PAUSA muestra "EN PAUSA" y el botón pasa a decir REANUDAR. Pulsarlo otra vez oculta el overlay.
- [ ] FIN abre el modal, y GUARDAR PUNTUACIÓN muestra "▸ PUNTUACIÓN GUARDADA_".
- [ ] Salir con el modal abierto y volver a entrar muestra el reproductor sin modal y sin pausa.

**Sesión y Salón**

- [ ] Entrar con el usuario "px_kai" lleva a `/` y la barra muestra "PX_KAI ▾".
- [ ] Entrar con el usuario vacío muestra "PLAYER1 ▾".
- [ ] Con sesión, el HUD del reproductor muestra el nombre del usuario. Sin sesión, muestra "INVITADO".
- [ ] Con sesión, el Salón muestra la fila "TU MEJOR MARCA EN {juego}". Sin sesión, no aparece.
- [ ] Pulsar el nombre en la barra cierra la sesión y vuelve a mostrar "Iniciar Sesión".
- [ ] Recargar la página cierra la sesión, y `localStorage` no contiene ninguna clave `av_*`.
- [ ] Volver a `/auth` después de entrar muestra el formulario vacío.
- [ ] El Salón muestra 12 filas, y cambiar de pestaña cambia el podio y la tabla.

## Decisiones

- **Sí:** rutas en inglés (`/games/[id]/play`, `/hall-of-fame`, `/auth`). Coinciden con el idioma del código.
- **No:** rutas en español o navegación con hash como en el prototipo. El hash impide enlaces reales, precarga y renderizado en servidor.
- **Sí:** HUD estático con los valores iniciales del prototipo, más pausa y modal. Permite ver todos los estados visuales.
- **No:** simulación con temporizador. Es código desechable que cada juego tendría que quitar.
- **Sí:** sesión en memoria con un contexto de React. Basta para ver los estados con y sin usuario.
- **No:** sesión en `localStorage`. Obliga a resolver la hidratación para algo que la autenticación real sustituirá.
- **Sí:** guardar la puntuación solo como confirmación visual. Ninguna pantalla leería el dato.
- **Sí:** `components/` y `lib/` en la raíz, con `app/` solo para rutas.
- **No:** organización por funcionalidad (`features/`). Es demasiada estructura para cinco pantallas.
- **Sí:** mismo aspecto con HTML semántico: `<Link>`, etiquetas asociadas a sus campos y `role="dialog"` en el modal.
- **No:** copia literal del marcado. Usa `<div>` con `onClick`, que no funciona con el teclado.
- **Sí:** toda la tarjeta es un único enlace. En el prototipo, la tarjeta y su botón llevan al mismo sitio, y anidar controles es HTML inválido.
- **Sí:** reiniciar reproductor y acceso al salir, y conservar filtros y pestaña. Un modal abierto al volver es un error; perder los filtros es una molestia.
- **Sí:** pantalla 404 propia. Es la única que no está en las plantillas, y usa clases existentes.
- **Sí:** el modal solo se cierra con sus botones, igual que en el prototipo.
- **Sí:** mantener las fórmulas de "Tu mejor marca", aunque el rango y la puntuación no encajen con la tabla. Son datos de ejemplo.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Next.js 16 oculta las rutas en vez de desmontarlas, y el estado reaparece al volver. | El paso 14 lo reinicia donde hace falta, y hay criterios de aceptación que lo comprueban. |
| `usePathname` en el layout puede exigir `<Suspense>` en rutas dinámicas sin parámetros conocidos. | `generateStaticParams` cubre los 8 juegos. Si aun así falla el build, se envuelve la barra en `<Suspense>`. |
| Un juego inexistente puede responder con código 200 si el streaming ya empezó. | Se acepta en este MVP. El criterio comprueba la pantalla, no el código HTTP. |
| El tema (`app/arcade-vault.css`, `app/globals.css`, `app/layout.tsx`) está sin confirmar en git a fecha de esta spec. | Hacer commit de esos cambios antes de ejecutar `/spec-impl`. |

## Lo que **no** entra en esta spec

- Juegos jugables o simulados.
- Autenticación real.
- Persistencia de sesión o puntuaciones.
- Créditos funcionales.
- Metadatos por ruta.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
