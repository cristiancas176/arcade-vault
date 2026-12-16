# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project

Arcade Vault is a platform for playing games online and competing for the highest score. The project's README is in Spanish.

The app is a visual MVP of the screens prototyped in `references/templates/` (spec: `specs/01-mvp-pantallas.md`):

| Route | Screen |
| --- | --- |
| `/` | Library: search and category filter |
| `/games/[id]` | Game detail and leaderboard |
| `/games/[id]/play` | Player: static HUD, pause overlay and game over modal |
| `/hall-of-fame` | Podium and score table per game |
| `/auth` | Sign in, sign up or play as guest |

There are no playable games, real scores, persistence or real auth yet. The player's HUD never changes, saving a score only shows a confirmation, leaderboards are sample data, and the session is simulated in memory and lost on reload.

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

- **`components/`**: one component per file. Screens with state are Client Components rendered by a thin `page.tsx` (`library`, `game-player`, `hall-of-fame`, `auth-form`). `session-provider.tsx` exposes the simulated session through `useSession()` (`user` is `null` for guests).
- **`lib/`**: data without UI. `games.ts` has the catalog (`GAMES`, `CATEGORIES`, `getGame`) and `scores.ts` has `seededScores`, which is deterministic so server and client render the same rows.

`next.config.ts` enables options that change how routes must be written:

- **`cacheComponents: true`**: data fetching is dynamic by default and caching is opt-in through the `use cache` directive with `cacheLife` / `cacheTag`. Routes are prerendered as a static shell with dynamic content streamed in. `export const runtime` is not supported.
- **State survives navigation**: also from `cacheComponents`, routes left through client-side navigation are hidden with React `<Activity>` instead of unmounted. Component state is kept, while effects are cleaned up on hide and re-run on show. This matters for game loops, timers and input listeners. State that must not survive is reset in a `useLayoutEffect` cleanup (see `game-player.tsx` and `auth-form.tsx`); library filters and the hall of fame tab are kept on purpose.
- **`partialPrefetching: true`**: links prefetch one reusable App Shell per route. Content that depends on `params` or `searchParams` resolves after navigation unless the link sets `prefetch={true}`. The `/games/[id]` pages export `instant = false` because everything in them depends on the id; without it, `next dev` logs an error.

The relevant docs are in `node_modules/next/dist/docs/app/`: `api-reference/config/next-config-js/cacheComponents.md`, `api-reference/config/next-config-js/partialPrefetching.md`, `guides/migrating-to-cache-components.md` and `guides/preserving-ui-state.md`.

Tailwind runs through a Turbopack loader rule in `next.config.ts` (`@tailwindcss/turbopack`), not PostCSS. There is no `postcss.config` or `tailwind.config`; theme tokens are CSS variables in `app/globals.css`, exposed as utilities with `@theme inline` (dark only, no light variant). `app/arcade-vault.css` holds the component classes copied from `references/templates/styles.css` (`.btn`, `.card`, `.av-*`...), imported into the `components` layer.
