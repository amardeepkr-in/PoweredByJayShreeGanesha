import { useEffect, useState } from "react";
import type { Settings } from "../hooks/useSettings";
import { qualityCap, type Quality } from "../hooks/useSettings";

interface SettingsPanelProps {
  settings: Settings;
  onPatch: (patch: Partial<Settings>) => void;
  onReset: () => void;
}

const QUALITIES: { id: Quality; label: string; hint: string }[] = [
  { id: "auto", label: "Auto", hint: "Match the display, capped at 2x" },
  { id: "high", label: "High", hint: "Crispest — up to 2x resolution" },
  { id: "medium", label: "Medium", hint: "Balanced — up to 1.5x" },
  { id: "low", label: "Low", hint: "Fastest — 1x resolution" },
];

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="settings-row">
      <div className="settings-row-text">
        <span className="settings-label">{label}</span>
        <span className="settings-hint">{hint}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        className={`toggle ${value ? "on" : ""}`}
        onClick={() => onChange(!value)}
      >
        <span className="toggle-knob" />
      </button>
    </div>
  );
}

export default function SettingsPanel({ settings, onPatch, onReset }: SettingsPanelProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`settings-fab ${open ? "active" : ""}`}
        aria-expanded={open}
        aria-label="Site settings"
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            fill="currentColor"
            d="M19.4 13a7.6 7.6 0 0 0 .1-1 7.6 7.6 0 0 0-.1-1l2-1.6a.5.5 0 0 0 .1-.6l-1.9-3.3a.5.5 0 0 0-.6-.2l-2.4 1a7.3 7.3 0 0 0-1.7-1l-.4-2.5a.5.5 0 0 0-.5-.4h-3.8a.5.5 0 0 0-.5.4l-.4 2.5a7.3 7.3 0 0 0-1.7 1l-2.4-1a.5.5 0 0 0-.6.2L2.6 8.8a.5.5 0 0 0 .1.6l2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6a.5.5 0 0 0-.1.6l1.9 3.3c.1.2.4.3.6.2l2.4-1c.5.4 1.1.8 1.7 1l.4 2.5c0 .2.2.4.5.4h3.8c.2 0 .4-.2.5-.4l.4-2.5a7.3 7.3 0 0 0 1.7-1l2.4 1c.2.1.5 0 .6-.2l1.9-3.3a.5.5 0 0 0-.1-.6l-2-1.6ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"
          />
        </svg>
      </button>

      {open && (
        <div className="settings-panel" role="dialog" aria-label="Site settings">
          <div className="settings-head">
            <h3>Settings</h3>
            <button type="button" className="settings-close" aria-label="Close settings" onClick={() => setOpen(false)}>
              ✕
            </button>
          </div>

          <div className="settings-section">
            <span className="settings-section-label">Render quality</span>
            <div className="settings-segs" role="radiogroup" aria-label="Render quality">
              {QUALITIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.quality === q.id}
                  title={q.hint}
                  className={`settings-seg ${settings.quality === q.id ? "on" : ""}`}
                  onClick={() => onPatch({ quality: q.id })}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <span className="settings-hint">
              Resolution cap: {qualityCap(settings.quality)}x pixel ratio
            </span>
          </div>

          <Toggle
            label="Motion"
            hint="Camera easing, particle drift, auto-tour glide"
            value={settings.motion}
            onChange={(v) => onPatch({ motion: v })}
          />
          <Toggle
            label="Glow"
            hint="Beveled frame bloom and additive halos"
            value={settings.bloom}
            onChange={(v) => onPatch({ bloom: v })}
          />
          <Toggle
            label="Auto-tour"
            hint="Film advances by itself when playing"
            value={settings.autoTour}
            onChange={(v) => onPatch({ autoTour: v })}
          />
          <Toggle
            label="Ambient tone"
            hint="Soft synthesized drone (no audio files)"
            value={settings.sound}
            onChange={(v) => onPatch({ sound: v })}
          />

          <button type="button" className="btn btn-ghost settings-reset" onClick={onReset}>
            Reset to defaults
          </button>
        </div>
      )}
    </>
  );
}
