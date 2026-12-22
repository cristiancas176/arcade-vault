# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is a platform for playing games online and competing for the highest score. The project's README is in Spanish.

The app is a visual MVP of the screens prototyped in `references/templates/` (specs: `specs/01-mvp-pantallas.md`, `specs/02-portada-y-galeria.md` and `specs/03-acerca-de-y-contacto.md`; `specs/04-conexion-supabase.md` adds the Supabase connection, with no screen):
The app is a visual MVP of the screens prototyped in `references/templates/` (specs: `specs/01-mvp-pantallas.md`, `specs/02-portada-y-galeria.md` and `specs/03-acerca-de-y-contacto.md`; `specs/04-conexion-supabase.md` adds the Supabase connection, with no screen):

| Route              | Screen                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                | Home: landing page with seven blocks                                                                                                    |
| `/games`           | Library: search and category filter                                                                                                     |
| `/games/[id]`      | Game detail and leaderboard                                                                                                             |
| `/games/[id]/play` | Player: `asteroides` is a real game on a canvas; the other games keep the static HUD mock-up. Pause overlay and game over modal for all |
| `/hall-of-fame`    | Podium and score table per game                                                                                                         |
| `/auth`            | Sign in, sign up or play as guest; `?tab=sign-up` opens the sign-up tab                                                                 |
| `/about`           | About page and contact form                                                                                                             |

Only one game is playable: `asteroides` (`specs/05-juego-asteroides.md`), a TypeScript port of `references/started-games/02-asteroids/`. The other 8 games, including `rocas`, still show the static mock-up, whose HUD never changes. There are no real scores, persistence or real auth yet: the score of `asteroides` is shown in the HUD and the game over modal, but saving it only shows a confirmation, leaderboards are sample data, and the session is simulated in memory and lost on reload.

The one real side effect is the contact form on `/about`: it sends an email through Resend. It needs `RESEND_API_KEY` and `CONTACT_TO_EMAIL` in `.env.local` (git-ignored, never commit them); without them the form shows a generic error and the server logs which variable is missing. The sender is `onboarding@resend.dev`, which only delivers to the email of the Resend account, so `CONTACT_TO_EMAIL` must be that address.

The app is connected to a remote Supabase project, but no screen uses it yet: there are no tables, no migrations and no `proxy.ts` to refresh sessions. It needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. When tables arrive, keep every SQL change in `supabase/migrations/` and protect each table with RLS. Never use the secret or `service_role` key in a `NEXT_PUBLIC_` variable.

The app is connected to a remote Supabase project, but no screen uses it yet: there are no tables, no migrations and no `proxy.ts` to refresh sessions. It needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. When tables arrive, keep every SQL change in `supabase/migrations/` and protect each table with RLS. Never use the secret or `service_role` key in a `NEXT_PUBLIC_` variable.

## Commands

```bash
npm run dev        # dev server (also rewrites the managed blocks in AGENTS.md)
npm run build      # production build
npm run start      # serve the production build
npm run lint       # ESLint over the whole project
npx eslint app/page.tsx   # lint a single file
npx tsc --noEmit   # type check (no npm script for it)
```

No test runner is configured.

## Workflow: Spec Driven Design

Features are meant to go through `/spec` (write the spec) and then `/spec-impl` (implement it), following https://github.com/Klerith/fernando-skills. These skills are not checked into the repo; if they are unavailable, the README installs them with `npx skills@latest add Klerith/fernando-skills`.

## Architecture notes

Next.js 16 App Router, React 19, Tailwind CSS 4, strict TypeScript. The `@/*` import alias maps to the repo root (there is no `src/`).

`app/` holds only routes and styles. The rest of the code is in two root folders:

- **`components/`**: one component per file. Screens with state are Client Components rendered by a thin `page.tsx` (`library`, `game-player`, `hall-of-fame`, `auth-form`). The home page is one Server Component per block (`home-*`); `reveal.tsx` is the Client Component that fades each block in on scroll (a `<section>`, or a `<div>` with `as="div"`). The about page is `about-hero`, `about-divider` and `about-contact`; the last one is a Client Component that remounts `contact-form` with a new `key` to empty it, both on ENVIAR OTRO MENSAJE and when the route is hidden. `session-provider.tsx` exposes the simulated session through `useSession()` (`user` is `null` for guests). `asteroids-game.tsx` holds the whole game in one Client Component: module-level classes (`Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`), the `<canvas>` and a single `useEffect` that creates the game state, the keyboard listeners and the `requestAnimationFrame` loop, and cleans them up. Nothing is global, so two mounts share nothing. `game-player.tsx` renders it when `game.playable` is true, drives it through the `AsteroidsControls` ref (`start`, `restart`, `end`) and the `paused` prop, and receives `onStats`, `onPhase` and `onGameOver`; it also owns the `P` key and the pause on `visibilitychange`. Because of `<Activity>`, hiding the route cleans the effect (the loop is cancelled and the key listeners removed), and `game-player.tsx` resets its state, so the next visit starts at the start screen.
- **`lib/`**: data and server code without UI. `contact.ts` is the `"use server"` action `sendContactMessage` of the contact form, used through `useActionState`; it validates again on the server and treats the hidden `website` field as a honeypot. `games.ts` has the catalog (`GAMES`, `CATEGORIES`, `getGame`; the optional `playable` field marks a game that has a real player, and `asteroides` is the first entry), `scores.ts` has `seededScores`, which is deterministic so server and client render the same rows, and `activity.ts` has the fixed sample scores of the home page (`RECENT_SCORES`, `TOP_PLAYERS`), which do not match the hall of fame on purpose.
  - **`lib/supabase/`**: `createClient()` from `client.ts` for Client Components, and the async `createClient()` from `server.ts` for Server Components, Server Actions and Route Handlers (a new one per request). The server one reads `cookies()`, so with `cacheComponents` any component that uses it goes inside `<Suspense>`. `env.ts` reads both variables and throws naming the missing one.

`next.config.ts` enables options that change how routes must be written:

- **`cacheComponents: true`**: data fetching is dynamic by default and caching is opt-in through the `use cache` directive with `cacheLife` / `cacheTag`. Routes are prerendered as a static shell with dynamic content streamed in. `export const runtime` is not supported.
- **State survives navigation**: also from `cacheComponents`, routes left through client-side navigation are hidden with React `<Activity>` instead of unmounted. Component state is kept, while effects are cleaned up on hide and re-run on show. This matters for game loops, timers and input listeners. State that must not survive is reset in a `useLayoutEffect` cleanup (see `game-player.tsx`, `auth-form.tsx` and `about-contact.tsx`); library filters, the hall of fame tab and the home and about blocks already revealed are kept on purpose.
- **`partialPrefetching: true`**: links prefetch one reusable App Shell per route. Content that depends on `params` or `searchParams` resolves after navigation unless the link sets `prefetch={true}`. The `/games/[id]` pages export `instant = false` because everything in them depends on the id; without it, `next dev` logs an error.

The relevant docs are in `node_modules/next/dist/docs/app/`: `api-reference/config/next-config-js/cacheComponents.md`, `api-reference/config/next-config-js/partialPrefetching.md`, `guides/migrating-to-cache-components.md` and `guides/preserving-ui-state.md`.

Tailwind runs through a Turbopack loader rule in `next.config.ts` (`@tailwindcss/turbopack`), not PostCSS. There is no `postcss.config` or `tailwind.config`; theme tokens are CSS variables in `app/globals.css`, exposed as utilities with `@theme inline` (dark only, no light variant). `app/arcade-vault.css` holds the component classes copied from `references/templates/styles.css` and, for the home and about pages, `references/templates/home-about/styles.css` (`.btn`, `.card`, `.av-*`...), imported into the `components` layer.
