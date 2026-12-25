import path from "path";
import { timingSafeEqual } from "crypto";
import { serve } from "bun";
import * as store from "./store";

const PROJECT_ROOT = path.resolve(import.meta.dir, "..");
const CLIENT_DIST = path.join(PROJECT_ROOT, "client", "dist");
const ASSETS_DIR = path.join(PROJECT_ROOT, "assets");

const DEFAULT_PORT = 4000;
const portFromEnv = Number.parseInt(process.env.PORT ?? "", 10);
const PORT = Number.isFinite(portFromEnv) && portFromEnv > 0 ? portFromEnv : DEFAULT_PORT;

const CACHE_ASSET = "public, max-age=86400";
const CACHE_IMMUTABLE = "public, max-age=31536000, immutable";
const CACHE_NO_CACHE = "no-cache";
const CACHE_NO_STORE = "no-store";

function isFingerprinted(filePath: string): boolean {
  return /-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(path.basename(filePath));
}

function cacheControl(filePath: string, cache: boolean): string {
  if (!cache) return CACHE_NO_CACHE;
  return isFingerprinted(filePath) ? CACHE_IMMUTABLE : CACHE_ASSET;
}

function serveStaticFile(filePath: string, cache = true) {
  return new Response(Bun.file(filePath), {
    headers: { "Cache-Control": cacheControl(filePath, cache) },
  });
}

// True when filePath resolves to root itself or something inside it.
function isInside(root: string, filePath: string): boolean {
  const r = path.resolve(root);
  const f = path.resolve(filePath);
  return f === r || f.startsWith(r + path.sep);
}

function decodePath(p: string): string {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
}

async function safeExists(filePath: string): Promise<boolean> {
  try {
    return await Bun.file(filePath).exists();
  } catch {
    return false;
  }
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
};

function withSecurityHeaders(headers: Record<string, string>): Headers {
  const out = new Headers(headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    out.set(key, value);
  }
  return out;
}

function serveRootStaticFile(filePath: string, cache = true): Response {
  return new Response(Bun.file(filePath), {
    headers: withSecurityHeaders({ "Cache-Control": cacheControl(filePath, cache) }),
  });
}

function notFound(body: string, type: string): Response {
  return new Response(body, {
    status: 404,
    headers: withSecurityHeaders({ "Content-Type": type, "Cache-Control": CACHE_NO_STORE }),
  });
}

const INDEX_HTML = path.join(CLIENT_DIST, "index.html");

// ---------------------------------------------------------------- admin API

// Admin password from the environment; when unset the panel is locked and
// every admin call returns 503 rather than running open.
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const sessions = new Map<string, number>(); // token -> expiry

function bearerToken(req: Request): string | null {
  const h = req.headers.get("Authorization");
  if (!h || !h.startsWith("Bearer ")) return null;
  return h.slice(7).trim() || null;
}

function safeEquals(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function isAdmin(req: Request): boolean {
  const token = bearerToken(req);
  if (!token) return false;
  const exp = sessions.get(token);
  if (!exp) return false;
  if (exp < Date.now()) {
    sessions.delete(token);
    return false;
  }
  sessions.set(token, Date.now() + TOKEN_TTL_MS); // slide
  return true;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: withSecurityHeaders({
      "Content-Type": "application/json",
      "Cache-Control": CACHE_NO_STORE,
    }),
  });
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

async function handleApi(req: Request, p: string): Promise<Response | null> {
  const method = req.method;

  // ---- public read APIs
  if (p === "/api/links" && method === "GET") {
    return json({ links: store.listLinks().slice(0, 100) });
  }
  if (p === "/api/links" && method === "POST") {
    const body = await readJson(req);
    const result = store.createLink(
      String(body.url ?? ""),
      typeof body.code === "string" ? body.code : undefined
    );
    if ("error" in result) return json({ error: result.error }, 400);
    return json({ link: result.link }, 201);
  }
  if (p === "/api/ads" && method === "GET") {
    return json({ ads: store.listActiveAds() });
  }
  const adClickMatch = p.match(/^\/api\/ads\/(\d+)\/click$/);
  if (adClickMatch && method === "POST") {
    const id = Number(adClickMatch[1]);
    if (store.getAd(id)) {
      store.recordAdClick(id);
      return json({ ok: true });
    }
    return json({ error: "Not found." }, 404);
  }

  // ---- admin auth
  if (p === "/api/admin/login" && method === "POST") {
    if (!ADMIN_PASSWORD) {
      return json(
        { error: "Admin is not configured. Set ADMIN_PASSWORD to enable it." },
        503
      );
    }
    const body = await readJson(req);
    const password = String(body.password ?? "");
    if (!password || !safeEquals(password, ADMIN_PASSWORD)) {
      return json({ error: "Wrong password." }, 401);
    }
    const token = [...crypto.getRandomValues(new Uint8Array(32))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    sessions.set(token, Date.now() + TOKEN_TTL_MS);
    return json({ token, expiresMs: TOKEN_TTL_MS });
  }
  if (p === "/api/admin/logout" && method === "POST") {
    const token = bearerToken(req);
    if (token) sessions.delete(token);
    return json({ ok: true });
  }

  // Everything below requires a valid session.
  if (!p.startsWith("/api/admin/")) return null;
  if (!isAdmin(req)) return json({ error: "Unauthorized." }, 401);

  if (p === "/api/admin/links" && method === "GET") {
    return json({ links: store.listLinks() });
  }
  const linkMatch = p.match(/^\/api\/admin\/links\/([A-Za-z0-9_-]+)$/);
  if (linkMatch) {
    const code = linkMatch[1]!;
    if (method === "PATCH") {
      const body = await readJson(req);
      const result = store.updateLink(code, { url: String(body.url ?? "") });
      if (result.error) return json({ error: result.error }, 400);
      return json({ link: result.link });
    }
    if (method === "DELETE") {
      if (!store.deleteLink(code)) return json({ error: "Not found." }, 404);
      return json({ ok: true });
    }
  }

  if (p === "/api/admin/ads" && method === "GET") {
    return json({ ads: store.listAds() });
  }
  if (p === "/api/admin/ads" && method === "POST") {
    const body = await readJson(req);
    const result = store.createAd(body as Partial<store.AdRow>);
    if (result.error) return json({ error: result.error }, 400);
    return json({ ad: result.ad }, 201);
  }
  const adMatch = p.match(/^\/api\/admin\/ads\/(\d+)$/);
  if (adMatch) {
    const id = Number(adMatch[1]!);
    if (method === "PATCH") {
      const body = await readJson(req);
      const result = store.updateAd(id, body as Partial<store.AdRow>);
      if (result.error) return json({ error: result.error }, 400);
      return json({ ad: result.ad });
    }
    if (method === "DELETE") {
      if (!store.deleteAd(id)) return json({ error: "Not found." }, 404);
      return json({ ok: true });
    }
  }

  if (p === "/api/admin/stats" && method === "GET") {
    return json(store.stats());
  }

  return json({ error: "Not found." }, 404);
}

// Standalone utility pages (no shared code with the React app).
const ROOT_STATIC_FILES: Record<string, string> = {
  "/url-shortener": "url-shortener.html",
  "/url-shortener.html": "url-shortener.html",
  "/ads": "ads.html",
  "/ads.html": "ads.html",
  "/admin": "admin.html",
  "/admin.html": "admin.html",
};
// Their shared stylesheet + chrome script.
const ROOT_STATIC_PREFIXES = ["/css/"];

serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const p = decodePath(url.pathname);

    // Health check
    if (p === "/api/health") {
      return new Response(
        JSON.stringify({
          status: "ok",
          timestamp: new Date().toISOString(),
        }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Root route
    if (p === "/" || p === "/index.html") {
      return serveStaticFile(INDEX_HTML, false);
    }

    // Short-link redirect (and click counter).
    const shortMatch = p.match(/^\/s\/([A-Za-z0-9_-]{3,24})$/);
    if (shortMatch && req.method === "GET") {
      const link = store.getLink(shortMatch[1]!);
      if (link) {
        store.recordClick(link.code);
        return new Response(null, {
          status: 302,
          headers: withSecurityHeaders({ Location: link.url, "Cache-Control": CACHE_NO_STORE }),
        });
      }
      return notFound("Not Found", "text/plain; charset=utf-8");
    }

    // Any other /api path: served by the API layer or a JSON 404, never the SPA html.
    if (p === "/api" || p.startsWith("/api/")) {
      const api = await handleApi(req, p);
      return api ?? notFound(JSON.stringify({ error: "not found" }), "application/json");
    }

    // Standalone utility pages + their stylesheet.
    const rootStaticFile = ROOT_STATIC_FILES[p];
    if (rootStaticFile) {
      const filePath = path.join(PROJECT_ROOT, rootStaticFile);
      if (isInside(PROJECT_ROOT, filePath) && (await safeExists(filePath))) {
        return serveRootStaticFile(filePath, false);
      }
      return notFound("Not Found", "text/plain; charset=utf-8");
    }

    if (ROOT_STATIC_PREFIXES.some((prefix) => p.startsWith(prefix))) {
      const filePath = path.join(PROJECT_ROOT, p);
      if (isInside(PROJECT_ROOT, filePath) && (await safeExists(filePath))) {
        return serveRootStaticFile(filePath);
      }
      return notFound("Not Found", "text/plain; charset=utf-8");
    }

    // Built client assets first (/assets/index-*.js, /assets/*.css)
    if (p.startsWith("/assets/")) {
      const rest = p.slice("/assets/".length);
      if (rest) {
        const builtFile = path.join(CLIENT_DIST, "assets", rest);
        if (isInside(CLIENT_DIST, builtFile) && (await safeExists(builtFile))) {
          return serveStaticFile(builtFile);
        }

        // Media assets from root assets directory
        const assetFile = path.join(ASSETS_DIR, rest);
        if (isInside(ASSETS_DIR, assetFile) && (await safeExists(assetFile))) {
          return serveStaticFile(assetFile);
        }
      }
      return notFound("Not Found", "text/plain; charset=utf-8");
    }

    // Files the built client references at the root of client/dist
    // (favicon.svg, icons.svg, ...). Only exact containment is served.
    const rootFile = path.join(CLIENT_DIST, p);
    if (isInside(CLIENT_DIST, rootFile) && (await safeExists(rootFile))) {
      return serveStaticFile(rootFile);
    }

    // Unknown extensionless GETs fall back to the SPA shell so deep links
    // and typos land on the app instead of a bare 404.
    if (req.method === "GET" && !p.split("/").pop()?.includes(".")) {
      if (await safeExists(INDEX_HTML)) {
        return serveStaticFile(INDEX_HTML, false);
      }
    }

    return notFound("Not Found", "text/plain; charset=utf-8");
  },
  ...(process.env.NODE_ENV !== "production"
    ? { development: { hmr: true, console: true } }
    : {}),
});

console.log(`Server running at http://localhost:${PORT}`);
