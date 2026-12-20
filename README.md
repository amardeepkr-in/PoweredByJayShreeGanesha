# PoweredByJayShreeGanesha

Powered by Jay Shree Ganesha.

## Structure

- `client/` — React 19 + Vite + TypeScript "Mandala Engine" app (scene, film player, sides explorer, 3D helix, lightbox).
- `server/` — Bun server (`server/index.ts`). Serves the built client, the root static pages (`index.html`, `url-shortener.html`, `ads.html`) and `/api/health`.
- Root `index.html`, `css/`, `js/`, `vendor/`, `assets/` — the original vanilla site, kept as-is and served by the Bun server.
- `scripts/make_assets.py` — regenerates image assets.

## Commands

Client:

```bash
cd client
bun install
bun run dev      # dev server
bun run build    # builds to client/dist
bun run lint
```

Server:

```bash
cd server
bun install
bun check        # type check
PORT=4000 bun run index.ts
```

## Notes

- Build the client before starting the server; the server reads `client/dist`.
- `PORT` sets the listen port (default `4000`).
- Health check: `GET /api/health`.
