# Project memory — Powered by Jay Shree Ganesha

Durable notes for future sessions (keep short, factual).

## Working policy (user-confirmed 2026-12-17)
- **Work with both sessions.** The user may run a second agent session on this
  project at the same time. Do not stop or fight it: merge both efforts into
  one build, re-read files before editing (they change under you), and verify
  the merged result end-to-end. If a fix of mine got overwritten, re-apply it
  on top of the newer version instead of restoring my older copy wholesale.

## Build state (2026-12-17, merged build)
- One film engine lives in `js/main.js` (`initFilm`/`FILM_SCENES`/CONFIG);
  the standalone `js/film.js` draft was merged in and removed — do not
  recreate a second player.
- Cutscene order: prologue → for each of the 12 gates a wide shot
  (`assets/img/ganesh-XX.webp`) then a close-up insert
  (`assets/cutscene/detail-XX.webp`) → epilogue. Narration lives in
  `js/data.js` (`line`, `detailLine`, `detailLabel`, `move`, `detailMove`).
- Regenerate images with `python3 scripts/make_assets.py`
  (`--all` also rebuilds `assets/img` + `assets/thumbs` from `ganesh-ji*.jpg`;
  `--sides` builds the 96 compass side cuts in `assets/sides/`).
- The every-side explorer (`#sides`, `js/sides.js`) is a standalone module:
  8 compass sides + full frame per world (108 stops), auto-orbit and a
  tour-every-side loop. It opens the main lightbox via
  `window.__MANDALA__.openLightbox` (exported from `js/main.js`).
- WebGL is optional: without it the page must still work (film/ring/lightbox
  are DOM-based, `body.no-gl` static backdrop, preloader failsafe in
  `index.html`). Never reintroduce a bare `new THREE.WebGLRenderer` or a
  global Space/arrow key hijack.
- The 3D planes face outward (`lookAt(x*2, y, z*2)`); facing the axis mirrors
  every artwork. The journey camera gaze interpolates between worlds.
- Serve with `python3 -m http.server <port>` from the project root (ES modules
  + WebGL need http, not `file://`).
