import { useCallback, useEffect, useRef, useState } from "react";

export type Quality = "auto" | "high" | "medium" | "low";
export type Theme = "dark" | "dim";

export interface Settings {
  /** Render resolution scale applied to devicePixelRatio. */
  quality: Quality;
  /** Camera easing, particle drift, auto-tour gliding. */
  motion: boolean;
  /** Glowing frame bloom + additive halos. */
  bloom: boolean;
  /** Film auto-advance. */
  autoTour: boolean;
  /** Ambient tone (WebAudio, no files). */
  sound: boolean;
  /** Master volume for the ambient tone, 0..1. */
  volume: number;
  /** Film captions on by default. */
  captions: boolean;
  /** Dust motes in the WebGL journey. */
  particles: boolean;
  /** Color theme. */
  theme: Theme;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: "auto",
  motion: true,
  bloom: true,
  autoTour: true,
  sound: false,
  volume: 0.5,
  captions: true,
  particles: true,
  theme: "dark",
};

const KEY = "psg.settings.v2";
const LEGACY_KEY = "psg.settings.v1";

function sanitize(parsed: Partial<Settings> | null): Settings {
  if (!parsed || typeof parsed !== "object") return DEFAULT_SETTINGS;
  return {
    quality:
      parsed.quality === "high" || parsed.quality === "medium" || parsed.quality === "low"
        ? parsed.quality
        : "auto",
    motion: typeof parsed.motion === "boolean" ? parsed.motion : DEFAULT_SETTINGS.motion,
    bloom: typeof parsed.bloom === "boolean" ? parsed.bloom : DEFAULT_SETTINGS.bloom,
    autoTour: typeof parsed.autoTour === "boolean" ? parsed.autoTour : DEFAULT_SETTINGS.autoTour,
    sound: typeof parsed.sound === "boolean" ? parsed.sound : DEFAULT_SETTINGS.sound,
    volume:
      typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
        ? Math.min(1, Math.max(0, parsed.volume))
        : DEFAULT_SETTINGS.volume,
    captions: typeof parsed.captions === "boolean" ? parsed.captions : DEFAULT_SETTINGS.captions,
    particles:
      typeof parsed.particles === "boolean" ? parsed.particles : DEFAULT_SETTINGS.particles,
    theme: parsed.theme === "dim" ? "dim" : "dark",
  };
}

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitize(JSON.parse(raw) as Partial<Settings>);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persistent site settings. State lives once at the App level and is passed
 * down; every change is written to localStorage and broadcast to other tabs
 * via the `storage` event, so settings stay in sync across the site.
 */
export function useSettings(): [Settings, (patch: Partial<Settings>) => void, () => void] {
  const [settings, setSettings] = useState<Settings>(load);
  const lastWrite = useRef<string>("");

  useEffect(() => {
    try {
      const serialized = JSON.stringify(settings);
      if (serialized !== lastWrite.current) {
        lastWrite.current = serialized;
        localStorage.setItem(KEY, serialized);
        // Migrate away from the v1 key if a copy is still around.
        if (localStorage.getItem(LEGACY_KEY) !== null) {
          localStorage.removeItem(LEGACY_KEY);
        }
      }
    } catch {
      /* storage unavailable — settings still work for the session */
    }
    // Keep the theme attribute in the DOM in sync.
    document.documentElement.dataset.theme = settings.theme;
  }, [settings]);

  // Cross-tab sync: another tab wrote its settings — adopt them.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      // e.key is null when localStorage was cleared wholesale — adopt defaults.
      if (e.key !== null && e.key !== KEY && e.key !== LEGACY_KEY) return;
      if (e.newValue === null) {
        setSettings(DEFAULT_SETTINGS);
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue) as Partial<Settings>;
        lastWrite.current = e.newValue;
        setSettings(sanitize(parsed));
      } catch {
        /* ignore malformed cross-tab payloads */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const patch = useCallback((p: Partial<Settings>) => {
    setSettings((prev) => sanitize({ ...prev, ...p }));
  }, []);

  const reset = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  return [settings, patch, reset];
}

/** Pixel-ratio cap for a quality tier. */
export function qualityCap(q: Quality): number {
  switch (q) {
    case "high":
      return 2;
    case "medium":
      return 1.5;
    case "low":
      return 1;
    default:
      return 2;
  }
}