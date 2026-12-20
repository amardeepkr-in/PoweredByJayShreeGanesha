import { useMemo } from "react";
import { WORLDS } from "../data/worlds";

interface HUDProps {
  currentIndex: number;
  scrollProgress: number;
  inJourney: boolean;
  storyMode: boolean;
  onStoryToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const R = 52;
const CENTER = 60;
const GAP = 5;

function polar(deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [CENTER + Math.cos(rad) * R, CENTER + Math.sin(rad) * R];
}

export default function HUD({
  currentIndex,
  scrollProgress,
  inJourney,
  storyMode,
  onStoryToggle,
  onPrev,
  onNext,
}: HUDProps) {
  const N = WORLDS.length;
  const index = Math.min(N - 1, Math.max(0, currentIndex));
  const w = WORLDS[index] ?? WORLDS[0];

  const segments = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * 360 + 90 + GAP / 2;
      const a1 = ((i + 1) / N) * 360 + 90 - GAP / 2;
      const [x0, y0] = polar(a0);
      const [x1, y1] = polar(a1);
      const large = a1 - a0 > 180 ? 1 : 0;
      out.push(`M ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1}`);
    }
    return out;
  }, [N]);

  const progress = Math.round(Math.min(1, Math.max(0, scrollProgress)) * 1000) / 10;

  return (
    <div
      className={`hud${inJourney ? " in" : ""}`}
      style={{ "--accent": w.accent } as React.CSSProperties}
    >
      <div className="hud-top">
        <svg
          className="hud-dial"
          viewBox="0 0 120 120"
          role="img"
          aria-label={`World ${index + 1} of ${N}: ${w.name}`}
        >
          {segments.map((d, i) => (
            <path
              key={i}
              d={d}
              strokeWidth={i === index ? 4 : 2.4}
              className={`dial-seg ${i <= index ? "on" : "off"}${i === index ? " current" : ""}`}
            />
          ))}
          <text x="60" y="67" textAnchor="middle" className="dial-num">
            {String(index + 1).padStart(2, "0")}
          </text>
        </svg>

        <div className="hud-caption" aria-live="polite">
          <div className="cap-top">
            <span className="cap-era">{w.era}</span>
            <span className="cap-count">
              {String(index + 1).padStart(2, "0")} / {N}
            </span>
          </div>
          <div className="cap-name">{w.name}</div>
          <p className="cap-desc">{w.desc}</p>
        </div>
      </div>

      <div className="hud-bar" aria-hidden="true">
        <span
          className="hud-bar-fill"
          style={{ transform: `scaleX(${Math.min(1, Math.max(0, scrollProgress))})` }}
        />
      </div>

      <div className="hud-controls">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onPrev}
          disabled={index === 0}
          aria-label="Previous world"
        >
          ←
        </button>
        <button
          type="button"
          className={`btn btn-soft${storyMode ? " on" : ""}`}
          onClick={onStoryToggle}
          aria-pressed={storyMode}
        >
          {storyMode ? "Exit story" : "Enter story"}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onNext}
          disabled={index === N - 1}
          aria-label="Next world"
        >
          →
        </button>
        <span className="hud-percent" aria-hidden="true">
          {progress.toFixed(0)}%
        </span>
      </div>

      {!inJourney && <div className="journey-hint">Scroll through worlds</div>}
    </div>
  );
}
