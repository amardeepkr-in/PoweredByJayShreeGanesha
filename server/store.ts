// Server-backed data for the shortener, the ads page and the admin panel.
// SQLite via bun:sqlite; the DB file lives next to the server so it survives
// restarts. All writes go through this module so validation lives in one place.
import path from "path";
import { Database } from "bun:sqlite";

const PROJECT_ROOT = path.resolve(import.meta.dir, "..");
const DB_PATH = process.env.PSG_DB ?? path.join(PROJECT_ROOT, "data", "psg.sqlite");

// Ensure the data directory exists before opening.
const dataDir = path.dirname(path.resolve(DB_PATH));
await Bun.write(path.join(dataDir, ".keep"), "").catch(() => {});

const db = new Database(DB_PATH, { create: true });

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS links (
    code        TEXT PRIMARY KEY,
    url         TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    clicks      INTEGER NOT NULL DEFAULT 0,
    last_click  TEXT
  );

  CREATE TABLE IF NOT EXISTS ads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    url         TEXT NOT NULL DEFAULT '',
    size        TEXT NOT NULL DEFAULT '300×250',
    active      INTEGER NOT NULL DEFAULT 1,
    clicks      INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// ---------------------------------------------------------------- helpers

const now = () => new Date().toISOString();
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // no 0/O/1/I/l

export function generateCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) out += CODE_CHARS[(bytes[i] ?? 0) % CODE_CHARS.length];
  return out;
}

export interface LinkRow {
  code: string;
  url: string;
  created_at: string;
  updated_at: string;
  clicks: number;
  last_click: string | null;
}

export interface AdRow {
  id: number;
  title: string;
  description: string;
  url: string;
  size: string;
  active: number;
  clicks: number;
  created_at: string;
}

export function isSafeUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const u = new URL(trimmed);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- links

const qLinks = db.query<LinkRow, [string]>("SELECT * FROM links WHERE code = ?");
const qAllLinks = db.query<LinkRow, []>("SELECT * FROM links ORDER BY created_at DESC LIMIT 500");
const qCountLinks = db.query<{ n: number }, []>("SELECT COUNT(*) AS n FROM links");
const qSumClicks = db.query<{ n: number }, []>("SELECT COALESCE(SUM(clicks), 0) AS n FROM links");

export function getLink(code: string): LinkRow | null {
  return qLinks.get(code) ?? null;
}

export function listLinks(): LinkRow[] {
  return qAllLinks.all();
}

export function createLink(url: string, code?: string): { link: LinkRow } | { error: string } {
  if (!isSafeUrl(url)) return { error: "Provide a full http(s):// URL." };
  const clean = code?.trim() || generateCode();
  if (!/^[A-Za-z0-9_-]{3,24}$/.test(clean)) {
    return { error: "Code must be 3–24 letters, digits, _ or -." };
  }
  if (getLink(clean)) return { error: `Code “${clean}” is already taken.` };
  const t = now();
  db.run(
    "INSERT INTO links (code, url, created_at, updated_at, clicks) VALUES (?, ?, ?, ?, 0)",
    [clean, url.trim(), t, t]
  );
  return { link: getLink(clean)! };
}

export function updateLink(code: string, patch: { url?: string }): { link?: LinkRow; error?: string } {
  const existing = getLink(code);
  if (!existing) return { error: "Not found." };
  const nextUrl = patch.url !== undefined ? patch.url : existing.url;
  if (!isSafeUrl(nextUrl)) return { error: "Provide a full http(s):// URL." };
  db.run("UPDATE links SET url = ?, updated_at = ? WHERE code = ?", [nextUrl.trim(), now(), code]);
  return { link: getLink(code)! };
}

export function deleteLink(code: string): boolean {
  const before = getLink(code);
  if (!before) return false;
  db.run("DELETE FROM links WHERE code = ?", [code]);
  return true;
}

export function recordClick(code: string): void {
  db.run(
    "UPDATE links SET clicks = clicks + 1, last_click = ? WHERE code = ?",
    [now(), code]
  );
}

// ---------------------------------------------------------------- ads

const qActiveAds = db.query<AdRow, []>(
  "SELECT * FROM ads WHERE active = 1 ORDER BY id ASC LIMIT 24"
);
const qAllAds = db.query<AdRow, []>("SELECT * FROM ads ORDER BY id ASC");
const qGetAd = db.query<AdRow, number>("SELECT * FROM ads WHERE id = ?");

export function listActiveAds(): AdRow[] {
  return qActiveAds.all();
}

export function listAds(): AdRow[] {
  return qAllAds.all();
}

export function getAd(id: number): AdRow | null {
  return qGetAd.get(id) ?? null;
}

export function createAd(input: Partial<AdRow>): { ad?: AdRow; error?: string } {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title || title.length > 120) return { error: "Title is required (max 120 chars)." };
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 300) : "";
  let url = typeof input.url === "string" ? input.url.trim() : "";
  if (url && !isSafeUrl(url)) return { error: "Ad URL must be http(s)." };
  if (!url) url = "#";
  const size = typeof input.size === "string" && input.size.trim() ? input.size.trim().slice(0, 40) : "300×250";
  const active = input.active === undefined ? 1 : input.active ? 1 : 0;
  db.run(
    "INSERT INTO ads (title, description, url, size, active, clicks, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
    [title, description, url, size, active, now()]
  );
  const rows = db.query<AdRow, []>("SELECT * FROM ads ORDER BY id DESC LIMIT 1").all();
  return { ad: rows[0] };
}

export function updateAd(
  id: number,
  patch: Partial<Pick<AdRow, "title" | "description" | "url" | "size" | "active">>
): { ad?: AdRow; error?: string } {
  const existing = getAd(id);
  if (!existing) return { error: "Not found." };
  const title = patch.title !== undefined ? patch.title.trim() : existing.title;
  if (!title || title.length > 120) return { error: "Title is required (max 120 chars)." };
  let url = patch.url !== undefined ? patch.url.trim() : existing.url;
  if (url && url !== "#" && !isSafeUrl(url)) return { error: "Ad URL must be http(s)." };
  if (!url) url = "#";
  const description = patch.description !== undefined ? patch.description.trim().slice(0, 300) : existing.description;
  const size = patch.size !== undefined && patch.size.trim() ? patch.size.trim().slice(0, 40) : existing.size;
  const active = patch.active !== undefined ? (patch.active ? 1 : 0) : existing.active;
  db.run(
    "UPDATE ads SET title = ?, description = ?, url = ?, size = ?, active = ? WHERE id = ?",
    [title, description, url, size, active, id]
  );
  return { ad: getAd(id)! };
}

export function deleteAd(id: number): boolean {
  const before = getAd(id);
  if (!before) return false;
  db.run("DELETE FROM ads WHERE id = ?", [id]);
  return true;
}

export function recordAdClick(id: number): void {
  db.run("UPDATE ads SET clicks = clicks + 1 WHERE id = ?", [id]);
}

// ---------------------------------------------------------------- stats

export function stats() {
  const links = qCountLinks.get()!.n;
  const clicks = qSumClicks.get()!.n;
  const adsTotal = db.query<{ n: number }, []>("SELECT COUNT(*) AS n FROM ads").get()!.n;
  const adsActive = db
    .query<{ n: number }, []>("SELECT COUNT(*) AS n FROM ads WHERE active = 1")
    .get()!.n;
  const adClicks = db
    .query<{ n: number }, []>("SELECT COALESCE(SUM(clicks), 0) AS n FROM ads")
    .get()!.n;
  const topLinks = db
    .query<LinkRow, []>("SELECT * FROM links ORDER BY clicks DESC, created_at DESC LIMIT 5")
    .all();
  return { links, clicks, adsTotal, adsActive, adClicks, topLinks };
}

export default db;