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
  const w = WORLDS[currentIndex] ?? WORLDS[0];

  // Build dial segments once
  const segments = useMemo(() => {
    const SEGS = N;
    const SEG_GAP = 5;
    const result: string[] = [];
    for (let i = 0; i < SEGS; i++) {
      const a0 = (i / SEGS) * 360 + 90 + SEG_GAP / 2;
      const a1 = ((i + 1) / SEGS) * 360 + 90 - SEG_GAP / 2;
      const r = 52;
      const p = (deg: number) => {
        const rad = (deg * Math.PI) / 180;
        return `${60 + Math.cos(rad) * r} ${60 + Math.sin(rad) * r}`;
      };
      const large = a1 - a0 > 180 ? 1 : 0;
      result.push(`M ${p(a0)} A ${r} ${r} 0 ${large} 1 ${p(a1)}`);
    }
    return result;
  }, [N]);

  return (
    <div className="hud">
      <svg className="hud-dial" viewBox="0 0 120 120" aria-label="World dial">
        {segments.map((d, i) => (
          <path
            key={i}
            d={d}
            strokeWidth={2.6}
            className={i <= currentIndex ? "dial-seg on" : "dial-seg off"}
            style={{
              stroke: i <= currentIndex ? w.accent : undefined,
              filter: i <= currentIndex ? `drop-shadow(0 0 6px ${w.accent})` : undefined,
            }}
          />
        ))}
        <text
          x="60"
          y="68"
          textAnchor="middle"
          className="dial-num"
          style={{ fill: w.accent }}
        >
          {String(currentIndex + 1).padStart(2, "0")}
        </text>
      </svg>

      <div className="hud-caption">
        <div className="cap-era">{w.era}</div>
        <div className="cap-name">{w.name}</div>
        <div className="cap-desc">{w.desc}</div>
        <div className="cap-fill" style={{ width: `${scrollProgress * 100}%` }} />
      </div>

      <div className="hud-controls">
        <button className="btn btn-ghost" onClick={onPrev} aria-label="Previous world">
          ←
        </button>
        <button
          className="btn btn-ghost"
          onClick={onStoryToggle}
          aria-pressed={storyMode}
        >
          {storyMode ? "Exit Story" : "Enter Story"}
        </button>
        <button className="btn btn-ghost" onClick={onNext} aria-label="Next world">
          →
        </button>
      </div>

      {!inJourney && (
        <div className="journey-hint">Scroll through worlds</div>
      )}
    </div>
  );
}