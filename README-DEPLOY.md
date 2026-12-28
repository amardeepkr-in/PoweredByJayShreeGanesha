# Powered by Jay Shree Ganesha — pbjsg.freedev.app

Plain PHP + SQLite. No framework, no build step. Runs on InfinityFree.

## Domain
- Canonical: `https://pbjsg.freedev.app` (forced in `config.php` `SITE_HOST`; short links always use this host, HTTPS 301 on canonical host)
- Pretty links `/CODE`: Admin → Settings toggle. **Default OFF** (`/go.php?c=CODE` always works). Turn ON only on Apache where `.htaccess` rewrites work (InfinityFree).

## Pages
Home (3D hero WebGL + tilt, shortener, stats) · Shortener (`shorten.php` + `result.php` no-JS / `api.php` AJAX) · 3D Darshan gallery (12 forms) · About · Ads (HTML slots editable in Admin) · Admin (links, clicks, ad slots, password, pretty toggle)

## Images
12 JPGs → WebP full/card/thumb in `assets/img/` (17 MB → 2.1 MB). 3D = tilt cards + parallax + WebGL particles (no CDN).

## Deploy to InfinityFree
1. Unzip `PoweredByJayShreeGanesha_htdocs.zip` → upload **contents** to `htdocs/` (FTP `ftpupload.net:21`, user `if0_43792535` — password was shared in chat, rotate it in panel after deploy).
2. Point domain `pbjsg.freedev.app` at the account (InfinityFree → Domains → Add; DNS at registrar if external).
3. Visit `https://pbjsg.freedev.app/install.php` → set admin password (min 10, twice) → **delete install.php**. Page locks itself after first set. (`.htaccess` deliberately does not block it — blocking it was a bug that made first-time setup impossible on Apache.)
4. Admin: `https://pbjsg.freedev.app/admin/` user `admin`. Default `ganesh2026` works only until a real hash is set — change immediately.
5. DB: prefers `../data/links.sqlite` **outside** `htdocs` when writable (never downloadable); falls back to `htdocs/data/` (`.htaccess` Deny). Ensure the folder is writable (chmod 775).
6. Test: shorten on Home → open short link → click appears in Admin.

## Hardening (audit Dec 28 2026, round 2)
CSRF tokens on **all** admin POSTs incl. login + install + POST-only logout · password change requires current password · login throttle (8/10min/IP) · atomic create rate limit (30/min/IP, BEGIN IMMEDIATE) · API real HTTP status codes (400/409/429/405) · install self-lock + confirm field · case-insensitive codes, strict code shape in `go.php` (no silent char-stripping) · shared `create_link()`/`validate_long_url()` for api.php + result.php (no drift; result uses PRG 303, no duplicate-on-refresh) · URL normalization (scheme case, IDN) + own-host loop block · max URL 2048 · array-param safe (`post_str`, no warnings/TypeErrors) · DOM-safe JS (no innerHTML injection), double-submit guard, touch-safe tilt, single-rAF WebGL with DPR scaling · CSP meta + server security headers (mod_headers, HSTS, gzip) · `php_flag` guarded by mod_php (no CGI 500) · per-page canonical/og:url · hero `srcset` (mobile gets 800w card, not 1600w full) · `?v=mtime` asset cache-busting · admin search + pagination (was silent latest-200 cap) · `.tablewrap` mobile tables · hardened session cookie (httponly/samesite/secure) · expired→410 (UTC-consistent) · counting never breaks redirect · cache pruning (rate/login rows + clicks_log cap 5000) · WAL + indexes · `robots.txt` + `sitemap.xml` · `SITE_HOST` env override for staging/local.

Verified (local php -S, PHP 8.5): lint clean ×15 php + node --check ×2 JS, **80-check matrix 0 fail** (pages, API valid/invalid/alias/reserved/self-loop/status codes, redirect 302/404/410, junk-code, result PRG, admin CSRF/login-throttle/logout/pass-change/search/pagination/case-variant-delete-orphan, install flow+lock, rate-limit 429, crawl 36 refs NONE broken), concurrency (20/20 parallel creates, exactly 1 winner on same-alias race), zero PHP warnings in server log, screenshots desktop+mobile ×6 pages clean, fresh-unzip deploy smoke green. Warm page time ~6–8 ms local. Apache-only paths (`.htaccess` pretty links/headers) reviewed but not exercisable under `php -S` — confirm pretty links after enabling on InfinityFree.
