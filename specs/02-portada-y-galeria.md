# SPEC 02 — Portada y galería de juegos en `/games`

> **Estado:** Implementado
> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-17
> **Objetivo:** Estrenar en `/` la portada de `references/templates/home-about/home.jsx` y mover la biblioteca de juegos a `/games`.

## Alcance

**Dentro:**

- Cambio de rutas:

  | Pantalla   | Ruta actual | Ruta nueva |
  | ---------- | ----------- | ---------- |
  | Portada    | No existe   | `/`        |
  | Biblioteca | `/`         | `/games`   |

- Portada con los 7 bloques de `home.jsx`, en este orden:

  | Bloque    | Contenido                                                              |
  | --------- | ---------------------------------------------------------------------- |
  | Hero      | Título, siluetas flotantes, "EXPLORAR JUEGOS" y "CREAR CUENTA"         |
  | Por qué   | "¿POR QUÉ ARCADE VAULT?" con 4 tarjetas                                |
  | Juegos    | "JUEGOS DISPONIBLES AHORA" con los 6 primeros juegos del catálogo      |
  | Cifras    | "12+", "MILES" y "GLOBAL"                                              |
  | Actividad | "ACTIVIDAD EN VIVO" con 7 últimas puntuaciones y los 5 mejores de hoy  |
  | Precios   | "PRECIOS" con el plan único y 3 preguntas frecuentes                   |
  | Cierre    | "¿LISTO PARA JUGAR?" con "INSERTAR MONEDA"                             |

- Enlace "Inicio" en la barra de navegación y en el menú móvil.
- Los enlaces y redirecciones que hoy llevan a la biblioteca en `/` pasan a `/games`.
- `/auth?tab=sign-up` abre el acceso en la pestaña CREAR CUENTA.
- Aparición de las secciones al hacer scroll, igual que en la plantilla.

**Fuera de alcance (para futuras specs):**

- La página "Acerca de" (`about.jsx`), su enlace en la barra y sus estilos.
- Los estilos del mando (`.gp-*`) que trae el nuevo `styles.css`.
- Actividad y ranking reales o actualizados en directo.
- Portada adaptada a la sesión: muestra lo mismo con y sin usuario.
- Alternativa para `prefers-reduced-motion` o para navegadores sin JavaScript.
- Cambios en el aspecto o el funcionamiento de la biblioteca.
- Metadatos propios por ruta.
- Tests automáticos.

## Modelo de datos

La única estructura nueva son los datos de ejemplo de la actividad. Son constantes en código, con los valores exactos de `home.jsx`.

```ts
// lib/activity.ts
import type { GameColor } from "@/lib/games";

export type RecentScore = {
  player: string;
  game: string; // nombre ya formateado: "Bloque Buster"
  score: number;
  time: string; // texto fijo: "hace 2 min"
  color: GameColor; // color del nombre del jugador
};

export type TopPlayer = {
  rank: number;
  player: string;
  score: number;
};

export const RECENT_SCORES: RecentScore[]; // 7 filas
export const TOP_PLAYERS: TopPlayer[]; // 5 filas
```

Convenciones:

- Los juegos de la portada salen de `GAMES.slice(0, 6)`. No se duplican datos del catálogo.
- Los textos de las tarjetas, las cifras y los precios viven en el componente que los muestra.
- Los números se muestran con `toLocaleString("es-ES")`.
- El parámetro `tab` de `/auth` admite `sign-up`. Cualquier otro valor, o su ausencia, abre INICIAR SESIÓN.

## Plan de implementación

Reglas comunes a todos los pasos:

- Los textos se copian literalmente de `home.jsx`.
- Los componentes son Server Components, salvo que se indique lo contrario.
- Los elementos que navegan son `<Link>`, no `<button>` ni `<div>` con `onClick`.
- Los estilos en línea se pasan a utilidades de Tailwind cuando existe una equivalente.

1. **Ruta `/games`.** Crear `app/games/page.tsx`, que renderiza `<Library />`. Durante este paso, `/` y `/games` muestran la biblioteca.
2. **Enlaces a la biblioteca.** Cambiar el destino de `/` a `/games` en `app/games/[id]/page.tsx`, `components/game-over-modal.tsx`, `components/hall-of-fame.tsx`, `app/not-found.tsx` y `components/auth-form.tsx`. En el último hay dos: el `router.push` al enviar y el enlace JUGAR COMO INVITADO.
3. **Barra de navegación.** En `components/nav.tsx`, añadir "Inicio" (`/`) como primer enlace, activo solo en `/`. "Biblioteca" pasa a `/games`, activo en `/games` y `/games/*`. El logo sigue llevando a `/`. Medir la barra a 841 px y, si se desborda, reducir sus espacios.
4. **Estilos.** Copiar a `app/arcade-vault.css` los bloques `HOME PAGE`, `ACTIVITY` y `PRICING` de `references/templates/home-about/styles.css`. No se copian `ABOUT PAGE`, `GAMEPAD`, `Theme variants` ni las reglas que la portada no usa (`.live-led` y `pulse-led`). `@keyframes bounce` se renombra a `home-bounce`, también en `.hero-scroll .arrow`, porque Tailwind ya usa ese nombre. Añadir el cambio al comentario inicial del archivo.
5. **Hero.** Crear `components/floating-silhouettes.tsx` con los 8 SVG y `components/home-hero.tsx`. `app/page.tsx` pasa a renderizar el hero dentro de `<div className="home fade-in">`. "EXPLORAR JUEGOS" lleva a `/games` y "CREAR CUENTA" a `/auth?tab=sign-up`.
6. **Aparición al hacer scroll.** Crear `components/reveal.tsx` (Client Component). Renderiza una `<section>` con la clase `reveal` más las que reciba en `className` (`home-section`, `home-stats` o `home-final`). Le añade `in` una sola vez, con un `IntersectionObserver` de umbral `0.12`, y lo guarda en el estado de React para conservarlo al volver a `/`. Los bloques siguientes lo usan como contenedor.
7. **Por qué.** Crear `components/section-head.tsx` (número, título y línea), `components/feature-icon.tsx` (4 iconos SVG) y `components/home-features.tsx`. Añadir el bloque a `app/page.tsx`.
8. **Juegos.** Crear `components/mini-game-card.tsx`, un único `<Link>` a `/games/[id]`, y `components/home-games.tsx`. "VER TODOS LOS JUEGOS" lleva a `/games`.
9. **Cifras.** Crear `components/home-stats.tsx` con los 3 datos.
10. **Actividad.** Crear `lib/activity.ts` y `components/home-activity.tsx`. "VER SALÓN" lleva a `/hall-of-fame`. Se omite `.tp-bar`, que en la plantilla no se ve.
11. **Precios.** Crear `components/home-pricing.tsx` con el plan y las preguntas. "EMPEZAR GRATIS" lleva a `/auth?tab=sign-up`.
12. **Cierre.** Crear `components/home-final.tsx`. "INSERTAR MONEDA" lleva a `/games`.
13. **Pestaña inicial del acceso.** `components/auth-form.tsx` recibe la prop `initialTab`, que también usa al restablecer el estado al salir. `app/auth/page.tsx` pasa la promesa `searchParams` a un componente asíncrono dentro de `<Suspense fallback={null}>`, que la resuelve, obtiene la pestaña y la usa además como `key` del formulario. Pulsar una pestaña no cambia la URL.
14. **Documentación.** Actualizar en `CLAUDE.md` la tabla de rutas, la lista de componentes con estado y la descripción de `lib/`.

## Criterios de aceptación

**Generales**

- [ ] `npm run lint`, `npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] `/`, `/games`, `/auth` y `/auth?tab=sign-up` cargan sin errores en la consola, tampoco de hidratación.
- [ ] A 1280 px de ancho, la portada muestra los mismos bloques, textos y colores que la pantalla de inicio de `references/templates/home-about/arcade-vault-standalone.html`.
- [ ] A 375 px y a 841 px de ancho, `/` y `/games` no tienen desplazamiento horizontal.
- [ ] `package.json` no tiene dependencias nuevas.

**Rutas y navegación**

- [ ] `/` muestra la portada y `/games` muestra la biblioteca con 8 tarjetas.
- [ ] "Inicio" aparece activo solo en `/`. "Biblioteca" aparece activo en `/games`, `/games/[id]` y `/games/[id]/play`.
- [ ] El menú móvil muestra "Inicio", y elegirlo lleva a `/` y cierra el panel.
- [ ] Ni la barra ni el menú móvil muestran "Acerca de", y `/about` muestra la pantalla 404.
- [ ] Llevan a `/games`: VOLVER AL VAULT en el detalle, en el modal de fin de juego y en la 404, y VOLVER A LA BIBLIOTECA en el Salón.
- [ ] Enviar el formulario de acceso y pulsar JUGAR COMO INVITADO llevan a `/games`.
- [ ] Al volver del detalle a `/games` con un enlace, la búsqueda y la categoría se conservan.

**Portada**

- [ ] La portada muestra los 7 bloques en el orden de la tabla del alcance.
- [ ] EXPLORAR JUEGOS, VER TODOS LOS JUEGOS e INSERTAR MONEDA llevan a `/games`.
- [ ] El bloque de juegos muestra 6 tarjetas, de BLOQUE BUSTER a ROCAS, y cada una lleva a su detalle.
- [ ] El bloque de actividad muestra 7 puntuaciones y 5 jugadores. VER SALÓN lleva a `/hall-of-fame`.
- [ ] Cada sección posterior al hero aparece al llegar a ella con el scroll, y sigue visible al subir y volver a bajar.
- [ ] Tras ir a `/games` y volver a `/`, las secciones que ya habían aparecido siguen visibles y las demás aparecen al hacer scroll.
- [ ] Todos los botones y tarjetas de la portada se alcanzan con Tab y se activan con Enter.
- [ ] Con sesión iniciada, la portada muestra los mismos botones que sin sesión.

**Acceso**

- [ ] CREAR CUENTA y EMPEZAR GRATIS abren `/auth` con la pestaña CREAR CUENTA y el campo de correo visible.
- [ ] "Iniciar Sesión" en la barra abre INICIAR SESIÓN, también si se pulsa desde `/auth?tab=sign-up`.
- [ ] `/auth?tab=otro` abre INICIAR SESIÓN.
- [ ] Salir de `/auth?tab=sign-up` con datos escritos y volver desde la portada muestra CREAR CUENTA con los campos vacíos.

## Decisiones

- **Sí:** biblioteca en `/games`. Es la raíz natural de `/games/[id]`, que ya existe.
- **No:** redirección desde `/`. Esa ruta ahora es la portada.
- **Sí:** todos los enlaces que volvían a la biblioteca van a `/games`, incluidos los de la 404 y el acceso. Conserva el comportamiento actual.
- **No:** llevar la 404 o el acceso a la portada. Quien acaba de entrar quiere jugar, no volver a ver la presentación.
- **Sí:** textos literales, aunque "12+ JUEGOS", "Guarda tus puntuaciones" o "Arkanoid, Tetris, Snake" no describan la aplicación actual. Es un MVP visual, como en la SPEC 01.
- **No:** calcular la cifra de juegos con `GAMES.length`.
- **Sí:** `/auth?tab=sign-up`. Un botón que dice CREAR CUENTA debe abrir esa pestaña, aunque la plantilla no lo haga.
- **No:** sincronizar la URL al cambiar de pestaña. Nadie lo necesita todavía.
- **Sí:** `fallback={null}` en `/auth` mientras se resuelve `searchParams`. Se acepta que la tarjeta tarde un instante en aparecer.
- **No:** usar el formulario como `fallback`. Mostraría un momento la pestaña equivocada y podría perder lo ya escrito.
- **Sí:** efecto de scroll igual que en la plantilla, para todos los usuarios. Se descartó atender `prefers-reduced-motion` y el caso sin JavaScript.
- **Sí:** portada igual con y sin sesión. Es fiel a la plantilla y permite que casi todo sean Server Components.
- **Sí:** actividad como constantes en `lib/activity.ts`, con las cifras de la plantilla.
- **Sí:** mostrar las 7 puntuaciones también en móvil. Se quita el límite de altura de la plantilla, que ahí ocultaba cuatro.
- **No:** derivar la actividad de `seededScores`. Se acepta que no coincida con las tablas del Salón.
- **Sí:** un componente por bloque, en `components/` y sin subcarpetas, como el resto del proyecto.
- **No:** copiar entero el nuevo `styles.css`. Más de la mitad de lo que añade es del mando y de "Acerca de".

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Leer `searchParams` fuera de `<Suspense>` puede hacer fallar el build con `cacheComponents`. | El paso 13 lo lee dentro de `<Suspense>`, y los criterios incluyen `npm run build`. |
| Next.js oculta las rutas en vez de desmontarlas: el observador se detiene al salir y vuelve a arrancar al regresar. | `reveal.tsx` crea el observador en un efecto y lo desconecta en su limpieza. Hay un criterio que lo comprueba. |
| Si falla JavaScript, las secciones posteriores al hero no se ven. | Se acepta por decisión. El hero y sus botones no dependen del efecto. |
| Un tercer enlace en la barra puede no caber justo por encima de 840 px: se estima un desborde de unos 10 px a 841 px. | El paso 3 incluye medirla y reducir sus espacios. Hay un criterio a 841 px. |
| `references/templates/home-about/` está sin confirmar en git a fecha de esta spec. | Hacer commit de la carpeta antes de ejecutar `/spec-impl`. |

## Lo que **no** entra en esta spec

- Página "Acerca de".
- Estilos del mando.
- Actividad y ranking reales.
- Portada adaptada a la sesión.
- Movimiento reducido y versión sin JavaScript.
- Cambios en la biblioteca, más allá de su ruta.
- Metadatos por ruta.
- Tests automáticos.

Cada uno de estos puntos, si llega, va en su propia spec.
