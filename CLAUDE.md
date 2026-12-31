# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is a platform for playing games online and competing for the highest score. The project's README is in Spanish.

To look up which games are implemented (ID, title, category and short description), read `references/implemented-games.md`. It is the reference for that list.

The app is an MVP of the screens prototyped in `references/templates/` (specs: `specs/01-mvp-pantallas.md`, `specs/02-portada-y-galeria.md` and `specs/03-acerca-de-y-contacto.md`; `specs/04-conexion-supabase.md` adds the Supabase connection, `specs/06-juegos-y-leaderboard.md` moves the catalog and the scores to it, `specs/12-autenticacion-usuarios.md` adds real accounts and `specs/13-medidas-seguridad.md` adds the security measures):

| Route              | Screen                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                | Home: landing page with seven blocks                                                                                                                                                          |
| `/games`           | Library: search and category filter                                                                                                                                                           |
| `/games/[id]`      | Game detail and top 10 leaderboard                                                                                                                                                            |
| `/games/[id]/play` | Player: `asteroides`, `caida`, `bloque-buster`, `serpentina` and `ranaria` are real games on a canvas; the other games keep the static HUD mock-up. Pause overlay and game over modal for all |
| `/hall-of-fame`    | Podium and top 12 per game, plus the signed-in player's best mark                                                                                                                             |
| `/auth`            | Sign in with email, Google or GitHub, sign up, or play as guest; `?tab=sign-up` opens the sign-up tab. With a session it redirects to `/games`, or to `/auth/username` without a profile      |
| `/auth/username`   | Choose the username of an account that has no profile yet. Without a session it redirects to `/auth`                                                                                          |
| `/auth/confirm`    | Route Handler of the confirmation email: signs in and creates the profile                                                                                                                     |
| `/auth/callback`   | Route Handler where Google and GitHub return to                                                                                                                                               |
| `/about`           | About page and contact form                                                                                                                                                                   |

Five games are playable, three of them TypeScript ports: `asteroides` (`specs/05-juego-asteroides.md`, from `references/started-games/02-asteroids/`), `caida` (`specs/07-caida-game.md`, from `references/started-games/03-tetris/`) and `bloque-buster` (`specs/08-bloque-buster-game.md`, from `references/started-games/04-arkanoid/`; spritesheet by Petraheim, served with its two sounds from `public/games/bloque-buster/`). The fourth, `serpentina` (`specs/09-serpentina-game.md`), is a Snake written from scratch; its fruit sprites come from Google Snake through The Spriters Resource, with no known licence, and are served from `public/games/serpentina/`. The fifth, `ranaria` (`specs/game-jam/ranaria/01-ranaria-game.md`), is an original road and river crossing game drawn entirely on the canvas; it has no sound and no touch buttons yet. The other 4 games, including `rocas`, still show the static mock-up, whose HUD never changes. The scores of the five playable games are saved and ranked for real, and belong to an account: anyone can play as a guest, but only a signed-in player can save (see Authentication). There is no cheat protection: an account can send any score of its own. The home page activity is still sample data.

The contact form on `/about` sends an email through Resend. It needs `RESEND_API_KEY` and `CONTACT_TO_EMAIL` in `.env.local` (git-ignored, never commit them); without them the form shows a generic error and the server logs which variable is missing. The sender is `onboarding@resend.dev`, which only delivers to the email of the Resend account, so `CONTACT_TO_EMAIL` must be that address.

The catalog and the scores live in a remote Supabase project. It needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. **The build needs Supabase too**: pages are prerendered from the database, so a missing variable or a paused project makes `npm run build` fail. There is no local Supabase. Never use the secret or `service_role` key in a `NEXT_PUBLIC_` variable.

## Authentication

Accounts are Supabase Auth: email and password (confirmed by email), Google and GitHub. The session lives in cookies; `proxy.ts` renews it on each request and redirects only on the account routes: `GUEST_ONLY_ROUTES` (`/auth`) sends away whoever has a session, and `SESSION_ROUTES` (`/auth/username`) sends guests to `/auth`. Both match the exact path. To require a session on another page, add its path to `SESSION_ROUTES` (it does not check for a profile). Every other page is open to guests, and whatever needs an account still checks it itself; `auth-form.tsx` also draws nothing when there is a session. A player is identified by the account id and shown by a unique `username` (3 to 10 of `A-Z 0-9 _`) in `profiles`, chosen at sign-up or, with Google or GitHub, on first access. The rule is in `lib/username.ts` and in the table's check.

The panel holds what the code cannot: SMTP (Resend, with a verified domain), email confirmation, a minimum password of 8, the redirect URLs, the "Confirm signup" template pointing to `/auth/confirm` the two OAuth apps and the rate limits per IP (`README.md` has the steps). Only `http://localhost:3000` is set up. There is no password recovery and no account management.

## Database

Keep every SQL change in `supabase/migrations/`, named with the version Supabase records, and protect each table with RLS. Supabase grants everything on new tables and views to `anon` and `authenticated` by default, so a migration revokes first and then grants only what is needed. After a schema change, regenerate `lib/supabase/database.types.ts`. `public.rls_auto_enable()`, which turns RLS on for new tables through the `ensure_rls` event trigger, was not created by a migration; `EXECUTE` on it is revoked from `public`, `anon` and `authenticated`.

| Object        | Contents                                                                                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `games`       | Table. The catalog, ordered by `position`; `playable` marks a game with a real player. Read only. Catalog changes go through a migration                       |
| `profiles`    | Table. `id` (the account) and `username`. Anyone can read both; each account inserts only its own row. No update or delete                                     |
| `scores`      | Table. One row per saved game, with `user_id`. Anyone can read; only a signed-in player inserts `game_id` and `score`, for playable games. No update or delete |
| `leaderboard` | View (`security_invoker`). Best mark of each account per game, with `user_id`, `player_name` and `rank`; on a tie the oldest mark wins                         |
| `game_stats`  | View (`security_invoker`). `best` and `plays` (saved scores) per game with scores                                                                              |

## Scope of changes

Do only what was asked. Ask before creating files, adding features or changing things that were not requested.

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

Features are meant to go through `/spec` (write the spec) and then `/spec-impl` (implement it), following https://github.com/Klerith/fernando-skills. A new game starts with `/add-game` instead of `/spec`, and its spec can be implemented with `/spec-impl-game`. Some agents do not follow this flow (see Agents).

`specs/game-jam/<id>/` holds the three specs of a game prepared by the `game-jam` agent (game, content and polish). For `ranaria` only the first is implemented.
Specs live in `specs/NN-slug.md`, written in Spanish, with the state `Borrador` → `Aprobado` → `Implementado` in the header. Only the user marks a spec `Aprobado`, and `/spec-impl` accepts no other state. `specs/.spec-config.yml` makes `/spec-impl` create the `spec-NN-slug` branch without asking (`AutoCreateBranch: true`) and never commit on its own (`AutoCommitSteps: false`).

## Skills

The project skills are checked into `.claude/skills/`:

| Skill                | Use                                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/spec`              | Asks questions and writes a spec. No code. User-invoked only                                                                                                                                                             |
| `/spec-impl NN`      | Implements an approved spec step by step, pausing after each one. User-invoked only                                                                                                                                      |
| `/add-game`          | Writes the spec of a new canvas game with leaderboard, from a folder of `references/started-games/` or from a description. No code. User-invoked only. Written for this repo; it reads the files of `spec`, so keep both |
| `/frontend-design`   | Visual design guidance for new or reshaped UI                                                                                                                                                                            |
| `/spec-impl-game NN` | `/spec-impl` for a game spec; then, after the user's OK at each point, runs `skin-designer` and `mobile-porter` one after the other. User-invoked only. Written for this repo; it reads the file of `spec-impl`          |

`spec`, `spec-impl` and `frontend-design` come from outside: `skills-lock.json` pins their source and commit (`Klerith/fernando-skills` and `anthropics/skills`), and `.agents/skills/` holds an identical copy for other agents. Update them with the `skills` CLI (`npx skills@latest add <source>`), not by hand. `add-game` and `spec-impl-game` exist only in `.claude/skills/`.

## Agents

The project agents are checked into `.claude/agents/`. They are written for this repo, work in Spanish and cannot ask the user while they run.

| Agent              | Use                                                                                                                                                                  | Writes                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `game-planner`     | Suggests which new game fits: one recommendation and two alternatives                                                                                                | Only `references/game-suggestions-todo.md`                                  |
| `game-jam`         | Writes the three specs of a game the user gives. No code                                                                                                             | `specs/game-jam/<id>/` and the suggestions list                             |
| `skin-designer`    | Audits the `clasico`, `neon` and `retro` skins and adds them to the games named                                                                                      | The skins spec, code, docs and `references/game-with-themes.md`             |
| `mobile-porter`    | Audits the games named on desktop and on an emulated phone, and fixes them                                                                                           | A mobile spec (`specs/NN-mobile-juegos.md`, none yet), code and docs        |
| `game-performance` | Audits one named game per run against 7 performance patterns and applies the missing ones to the code. Measures in the browser only if asked. No commits or branches | The game component and, for `memo` and the HUD, `game-player.tsx`. No specs |

`skin-designer` and `mobile-porter` implement their own spec without waiting for `Aprobado`, and only mark it `Implementado` if lint, type check and build pass. `game-performance` needs no spec; it only consults the game's spec and, if one exists, its performance spec (`specs/NN-rendimiento-<id>.md`, none now). `mobile-porter` and `game-performance` use the Playwright MCP tools, which `.mcp.json` does not declare.

## Tooling

- **Format and lint hook**: `.claude/settings.json` runs `.claude/hooks/format-and-lint.mjs` after every `Write` or `Edit`. It applies `eslint --fix` to JS and TS files and then Prettier to any file it supports, and reports what it could not fix. `.prettierignore` leaves out the installed skills, `references/`, `AGENTS.md` and the lock files.
- **Supabase MCP**: `.mcp.json` points to the remote project; use it to inspect the database and apply migrations.
- **Screenshots**: save Playwright captures in `.playwright-screenshots/` (git-ignored).

## Architecture notes

Next.js 16 App Router, React 19, Tailwind CSS 4, strict TypeScript. The `@/*` import alias maps to the repo root (there is no `src/`).

`app/` holds only routes and styles. The rest of the code is in two root folders:

- **`components/`**: one component per file. Screens with state are Client Components rendered by a thin `page.tsx` (`library`, `game-player`, `hall-of-fame`, `auth-form`). The home page is one Server Component per block (`home-*`); `reveal.tsx` is the Client Component that fades each block in on scroll (a `<section>`, or a `<div>` with `as="div"`). The about page is `about-hero`, `about-divider` and `about-contact`; the last one is a Client Component that remounts `contact-form` with a new `key` to empty it, both on ENVIAR OTRO MENSAJE and when the route is hidden. `session-provider.tsx` exposes the Supabase session through `useSession()`: `status` (`loading`, `guest`, `needs-username` or `ready`), `user` (`{ id, name }`, only when `ready`) and `signOut`. `auth-form.tsx` and `username-form.tsx` talk to Supabase from the browser. Each playable game is one Client Component. `asteroids-game.tsx` holds the whole game: module-level classes (`Bullet`, `Asteroid`, `PowerUp`, `Ship`, `Particle`), the `<canvas>` and a single `useEffect` that creates the game state, the keyboard listeners and the `requestAnimationFrame` loop, and cleans them up. `caida-game.tsx` follows the same shape with pure functions for the board and pieces instead of classes; it draws an 800×600 canvas with the board and a side panel, and handles each key on `keydown`, with the system's key repeat except for Space. `bloque-buster-game.tsx` also uses pure functions, with the 5 levels and the sprite rectangles in the same file; it draws an 800×600 canvas (`object-contain`, so mouse positions are converted to logical coordinates), moves the paddle with held arrows or the mouse, serves with Space or click, does not start until the spritesheet has loaded, and pauses its sounds on cleanup. It draws no game over or victory banner. `serpentina-game.tsx` follows that shape too, with the 22 fruit rectangles in the same file; it draws a 20×15 board on an 800×600 canvas (`object-contain`), moves the snake at a fixed step per level, queues up to two turns, waits for an arrow after losing a life, does not start until `fruits.png` has loaded, and draws no end banner either. `ranaria-game.tsx` keeps its lanes and pure functions in the same file; it draws a 16×12 board on an 800×600 canvas (`object-contain`), derives every vehicle and platform position from the game time, queues one jump, does not repeat a held arrow, and draws the time bar itself. Nothing is global, so two mounts share nothing. `game-contract.ts` types what they share: `GameProps`, the `GameControls` ref (`start`, `restart`, `end`, and `press` / `release` of a `GameKey`), `GamePhase` and `PlayStats` (`score` and `level`, plus optional `lives` or `lines`), plus `GameSkin` (`clasico`, `neon`, `retro`). `game-registry.ts` maps a game `id` to its component and initial figures, and marks with `skins` the games that draw the three skins (`asteroides`, `bloque-buster` and `serpentina`, `specs/10-skins-juegos.md`); `game-player.tsx` imports no game, and renders one only when `game.playable` is true **and** the registry has it (otherwise the mock-up). It drives the game through the ref and the `paused` prop, receives `onStats`, `onPhase` and `onGameOver`, shows the lives and lines tiles only when those figures exist, and owns the `P` key and the pause on `visibilitychange`. For a game with `skins` it shows the selector and passes `skin`; the choice is global, kept in `localStorage` under `arcade-vault:skin` and read with `useSyncExternalStore` (`clasico` on the server). Skins are visual only: each game keeps its `Record<GameSkin, …>` palettes and reads `skin` through a ref, so the loop never restarts (and redraws on a change while paused). Touch devices play with `touch-controls.tsx` (`specs/11-controles-tactiles.md`), mounted below the screen for every registered game and shown only by CSS with `pointer: coarse`. It draws the buttons of the registry's `touch` (`directions` and `actions`; `repeat` sends repeated presses while held, `startOnly` disables the button once the game starts) with Pointer Events, imports no game, and releases everything when the route is hidden or the game over modal opens. Each game handles `press` / `release` with the same function as its keyboard listeners (ignored while paused or after game over, releasing always works), and on a coarse pointer its start screen asks for the button and lists no keys (`ranaria` is still the exception: both its button lists are empty and its start screen asks for Space). To add a game (spec it with `/add-game`): write its component against the contract, register it with its `touch` buttons and set `playable` with a migration, in that order of deployment. Because of `<Activity>`, hiding the route cleans the effect (the loop is cancelled and the key listeners removed), and `game-player.tsx` resets its state, so the next visit starts at the start screen.
- **`lib/`**: data and server code without UI.
  - Server actions: `contact.ts` (`sendContactMessage`, used through `useActionState`; it validates again on the server and treats the hidden `website` field as a honeypot) and `save-score.ts` (`saveScore`, called from `game-over-modal.tsx`; it validates, checks the game is playable and that there is a user, inserts and calls `updateTag("scores")`; the database sets `user_id`).
  - Server queries: `catalog.ts` (`getGames`, `getGame`, and `getGameParams` for `generateStaticParams`) and `score-queries.ts` (`getLeaderboard`, `getGameStats`). Both use `use cache`: the catalog with tag `games` and `cacheLife("hours")`, the scores with tag `scores` and `cacheLife("minutes")`. A catalog change takes up to the revalidation or a deploy to show.
  - Errors: the cached functions throw, so a failure is never cached. Without catalog the page shows `app/error.tsx`. Without scores the caller wraps the query in `orNull` (`or-null.ts`) and the screen shows a dash or a notice.
  - Types and helpers, safe on the client: `games.ts` (`Game`, `CATEGORIES`), `scores.ts` (`ScoreRow`, `GameStats`), `format-date.ts` (`DD/MM/AAAA` in UTC). `activity.ts` has the fixed sample scores of the home page (`RECENT_SCORES`, `TOP_PLAYERS`), which do not match the hall of fame on purpose.
  - The "best mark" row of the hall of fame is the only query made from the browser, because it depends on the session and the page is prerendered without one.
  - **`lib/supabase/`**: `createClient()` from `client.ts` for Client Components, and the async `createClient()` from `server.ts` for Server Components, Server Actions and Route Handlers (a new one per request). The server one reads `cookies()`, so with `cacheComponents` any component that uses it goes inside `<Suspense>`. `public.ts` has a `createClient()` without cookies, the one to use inside `use cache`. `database.types.ts` is generated from the database and types the three clients. `env.ts` reads both variables and throws naming the missing one.

`next.config.ts` enables options that change how routes must be written:

- **`cacheComponents: true`**: data fetching is dynamic by default and caching is opt-in through the `use cache` directive with `cacheLife` / `cacheTag`. Routes are prerendered as a static shell with dynamic content streamed in. `export const runtime` is not supported.
- **State survives navigation**: also from `cacheComponents`, routes left through client-side navigation are hidden with React `<Activity>` instead of unmounted. Component state is kept, while effects are cleaned up on hide and re-run on show. This matters for game loops, timers and input listeners. State that must not survive is reset in a `useLayoutEffect` cleanup (see `game-player.tsx`, `auth-form.tsx` and `about-contact.tsx`); library filters, the hall of fame tab and the home and about blocks already revealed are kept on purpose.
- **`partialPrefetching: true`**: links prefetch one reusable App Shell per route. Content that depends on `params` or `searchParams` resolves after navigation unless the link sets `prefetch={true}`. The `/games/[id]` pages export `instant = false` because everything in them depends on the id; without it, `next dev` logs an error.

Every route sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: strict-origin-when-cross-origin`. It also overrides one header: requests with the `rsc` header get `Cache-Control: public, max-age=0, must-revalidate`. Without it the browser obeys the `stale-while-revalidate` that `next start` sends for prerendered pages, and after saving a score the old leaderboard comes back from its HTTP cache. Keep it, and check this kind of problem against `npm run build` + `npm run start`.

The relevant docs are in `node_modules/next/dist/docs/app/`: `api-reference/config/next-config-js/cacheComponents.md`, `api-reference/config/next-config-js/partialPrefetching.md`, `guides/migrating-to-cache-components.md` and `guides/preserving-ui-state.md`.

Tailwind runs through a Turbopack loader rule in `next.config.ts` (`@tailwindcss/turbopack`), not PostCSS. There is no `postcss.config` or `tailwind.config`; theme tokens are CSS variables in `app/globals.css`, exposed as utilities with `@theme inline` (dark only, no light variant). `app/arcade-vault.css` holds the component classes copied from `references/templates/styles.css` and, for the home and about pages, `references/templates/home-about/styles.css` (`.btn`, `.card`, `.av-*`...), imported into the `components` layer.
