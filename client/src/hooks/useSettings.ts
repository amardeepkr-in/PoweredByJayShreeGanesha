import { useCallback, useEffect, useState } from "react";

export type Quality = "auto" | "high" | "medium" | "low";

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
}

export const DEFAULT_SETTINGS: Settings = {
  quality: "auto",
  motion: true,
  bloom: true,
  autoTour: true,
  sound: false,
};

const KEY = "psg.settings.v1";

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persistent site settings. State lives once at the App level and is passed
 * down; every change is written to localStorage (single source, no duplicates).
 */
export function useSettings(): [Settings, (patch: Partial<Settings>) => void, () => void] {
  const [settings, setSettings] = useState<Settings>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* storage unavailable — settings still work for the session */
    }
  }, [settings]);

  const patch = useCallback((p: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...p }));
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
