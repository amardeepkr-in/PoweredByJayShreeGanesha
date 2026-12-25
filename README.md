# PoweredByJayShreeGanesha

Powered by Jay Shree Ganesha.

## Structure

- `client/` — React 19 + Vite + TypeScript "Mandala Engine" app (scene, film player, sides explorer, 3D helix, lightbox).
- `server/` — Bun server (`server/index.ts` + `server/store.ts`). Serves the built client, the standalone pages (`url-shortener.html`, `ads.html`, `admin.html`) and the JSON API. Data lives in SQLite at `server/data/psg.sqlite`.
- `css/` — shared stylesheet + chrome script for the standalone pages.
- `assets/` — image and cutscene media served under `/assets/`.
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

## Admin panel

- Visit `/admin`. Sign in with the password set via the `ADMIN_PASSWORD` env var:

```bash
ADMIN_PASSWORD=your-secret bun run index.ts
```

- With `ADMIN_PASSWORD` unset the admin API returns `503` and the panel shows a "not configured" notice — it never runs open.
- Sessions are in-memory bearer tokens (12 h, sliding). `PSG_DB` overrides the SQLite file location.
- Admin API: `POST /api/admin/login`, `GET/PATCH/DELETE /api/admin/links/:code`, `GET/POST /api/admin/ads`, `PATCH/DELETE /api/admin/ads/:id`, `GET /api/admin/stats`.
- Public API: `GET/POST /api/links`, `GET /s/:code` (302 redirect + click count), `GET /api/ads`, `POST /api/ads/:id/click`.

## Keeping it up 24/7

Quick supervised loop (restarts on crash, capped 30 s backoff):

```bash
ADMIN_PASSWORD=your-secret ./server/run-24x7.sh
```

Proper system service (survives reboots, hardened):

```bash
sudo cp scripts/mandala-engine.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now mandala-engine
```

Set `ADMIN_PASSWORD` in `/etc/mandala-engine/env` (see the unit file's comments).
Links live in SQLite, so they persist across restarts.
