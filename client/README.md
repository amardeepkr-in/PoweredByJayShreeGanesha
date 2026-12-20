# client — Mandala Engine

React 19 + Vite + TypeScript rebuild of the site.

## Commands

```bash
bun install
bun run dev      # dev server
bun run build    # build to client/dist (served by ../server)
bun run lint
```

## Layout

- `src/App.tsx` — root layout and state.
- `src/components/` — `Preloader`, `Nav`, `Hero`, `SidesExplorer`, `About`, `FilmPlayer`, `HUD`, `RingCarousel`, `Lightbox`, `Helix3D`, `Footer`, `ErrorBoundary`.
- `src/hooks/` — `useReducedMotion`, `useInView`.
- `src/data/worlds.ts` — world and scene data.
- `public/` — `favicon.svg`, `icons.svg`.
- `index.html` — entry HTML with meta tags and noscript fallback.

The Bun server in `../server` serves `client/dist` together with the root static pages.
