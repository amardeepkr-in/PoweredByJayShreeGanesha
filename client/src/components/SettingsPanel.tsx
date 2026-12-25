import { useEffect, useRef, useState } from "react";
import { qualityCap, type Quality, type Settings, type Theme } from "../hooks/useSettings";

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

const THEMES: { id: Theme; label: string; hint: string }[] = [
  { id: "dark", label: "Dark", hint: "The deep corridor" },
  { id: "dim", label: "Dim", hint: "Softer background, less contrast" },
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
  const panelRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        fabRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || fabRef.current?.contains(t)) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const volumePct = Math.round(settings.volume * 100);

  return (
    <>
      <button
        ref={fabRef}
        type="button"
        className={`settings-fab ${open ? "active" : ""}`}
        aria-expanded={open}
        aria-controls="settings-panel"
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
        <div
          ref={panelRef}
          id="settings-panel"
          className="settings-panel"
          role="dialog"
          aria-label="Site settings"
          tabIndex={-1}
        >
          <div className="settings-head">
            <h3>Settings</h3>
            <button
              type="button"
              className="settings-close"
              aria-label="Close settings"
              onClick={() => {
                setOpen(false);
                fabRef.current?.focus();
              }}
            >
              ✕
            </button>
          </div>

          <div className="settings-body">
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

            <div className="settings-section">
              <span className="settings-section-label">Theme</span>
              <div className="settings-segs" role="radiogroup" aria-label="Color theme">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={settings.theme === t.id}
                    title={t.hint}
                    className={`settings-seg ${settings.theme === t.id ? "on" : ""}`}
                    onClick={() => onPatch({ theme: t.id })}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-section settings-volume">
              <div className="settings-row-text">
                <span className="settings-label">Ambient volume</span>
                <span className="settings-hint" aria-live="polite">
                  {settings.sound ? `${volumePct}%` : "Tone is off"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={volumePct}
                disabled={!settings.sound}
                aria-label="Ambient tone volume"
                onChange={(e) =>
                  onPatch({ volume: Math.min(1, Math.max(0, Number(e.target.value) / 100)) })
                }
              />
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
              label="Dust motes"
              hint="Floating particles in the WebGL journey"
              value={settings.particles}
              onChange={(v) => onPatch({ particles: v })}
            />
            <Toggle
              label="Captions"
              hint="Show film subtitles by default"
              value={settings.captions}
              onChange={(v) => onPatch({ captions: v })}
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

            <button
              type="button"
              className="btn btn-ghost settings-reset"
              onClick={onReset}
            >
              Reset to defaults
            </button>
            <p className="settings-note">
              Settings persist on this device and sync across open tabs.
            </p>
          </div>
        </div>
      )}
    </>
  );
}