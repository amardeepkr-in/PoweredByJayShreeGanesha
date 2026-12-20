import path from "path";
import { serve } from "bun";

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

// Root vanilla site pages and their support folders, served from the repo root.
const ROOT_STATIC_FILES: Record<string, string> = {
  "/index.html": "index.html",
  "/url-shortener.html": "url-shortener.html",
  "/ads.html": "ads.html",
};
const ROOT_STATIC_PREFIXES = ["/css/", "/js/", "/vendor/"];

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

    // Any other /api path is unknown: JSON 404, never the SPA html.
    if (p === "/api" || p.startsWith("/api/")) {
      return notFound(JSON.stringify({ error: "not found" }), "application/json");
    }

    // Root vanilla site pages (index.html, url-shortener.html, ads.html).
    const rootStaticFile = ROOT_STATIC_FILES[p];
    if (rootStaticFile) {
      const filePath = path.join(PROJECT_ROOT, rootStaticFile);
      if (isInside(PROJECT_ROOT, filePath) && (await safeExists(filePath))) {
        return serveRootStaticFile(filePath, false);
      }
      return notFound("Not Found", "text/plain; charset=utf-8");
    }

    // Root vanilla site support files (css/, js/, vendor/).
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

    return notFound("Not Found", "text/plain; charset=utf-8");
  },
  ...(process.env.NODE_ENV !== "production"
    ? { development: { hmr: true, console: true } }
    : {}),
});

console.log(`Server running at http://localhost:${PORT}`);
