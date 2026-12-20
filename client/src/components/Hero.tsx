import { WORLDS } from "../data/worlds";

const RING_LAYERS = [52, 44, 36];

export default function Hero() {
  return (
    <header className="hero" id="top">
      <div className="hero-glow" aria-hidden="true" />
      <svg
        className="hero-mandala"
        viewBox="-60 -60 120 120"
        aria-hidden="true"
        focusable="false"
      >
        <g className="hm-spin hm-spin-a">
          {RING_LAYERS.map((r, i) => (
            <circle
              key={r}
              r={r}
              className={`hm-ring hm-ring-${i + 1}`}
              strokeDasharray={i === 1 ? "3 4" : undefined}
            />
          ))}
        </g>
        <g className="hm-spin hm-spin-b">
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const inner = i % 2 === 0 ? 10 : 30;
            return (
              <line
                key={i}
                x1={Math.cos(a) * inner}
                y1={Math.sin(a) * inner}
                x2={Math.cos(a) * 52}
                y2={Math.sin(a) * 52}
                className="hm-spoke"
              />
            );
          })}
        </g>
        <g className="hm-petals">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * 360;
            return (
              <ellipse
                key={i}
                cx="0"
                cy="-24"
                rx="7"
                ry="16"
                className="hm-petal"
                transform={`rotate(${a})`}
              />
            );
          })}
        </g>
        <circle r="5" className="hm-core" />
      </svg>

      <div className="hero-inner">
        <p className="hero-kicker">
          <span className="hero-dot" aria-hidden="true" />
          Twelve worlds · One remover of obstacles
        </p>
        <h1 className="hero-title">
          Powered by <em>Jay Shree Ganesha</em>
        </h1>
        <p className="hero-sub">
          The Mandala Engine — twelve worlds, one remover of obstacles, a small
          mouse who walks through all of them. Watch the film, orbit every side
          of every gate, then take the spiral down.
        </p>
        <div className="hero-cta">
          <a href="#film" className="btn btn-primary">
            Watch the cutscenes
          </a>
          <a href="#journey" className="btn btn-ghost">
            Begin the journey
          </a>
        </div>
        <dl className="hero-stats">
          <div>
            <dt>Gates</dt>
            <dd>{String(WORLDS.length).padStart(2, "0")}</dd>
          </div>
          <div>
            <dt>Sides</dt>
            <dd>108</dd>
          </div>
          <div>
            <dt>Film scenes</dt>
            <dd>26</dd>
          </div>
        </dl>
      </div>

      <a href="#film" className="hero-scroll" aria-label="Scroll to the film">
        <span aria-hidden="true" />
      </a>
    </header>
  );
}
