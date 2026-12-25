import { lazy, Suspense } from "react";
import { WORLDS } from "../data/worlds";

const HeroSculpture3D = lazy(() => import("./HeroSculpture3D"));

interface HeroProps {
  motion?: boolean;
  onInspectSculpture?: () => void;
}

export default function Hero({ motion = true, onInspectSculpture }: HeroProps) {
  return (
    <header className="hero" id="top">
      <div className="hero-grid">
        <div className="hero-inner">
          <p className="hero-kicker">
            <span className="hero-dot" aria-hidden="true" />
            The Mandala Engine · 3D &amp; 4D
          </p>
          <h1 className="hero-title">
            Twelve sculpted worlds of Jay Shree Ganesha
          </h1>
          <p className="hero-sub">
            Walk through twelve gates in 4D projection, inspect every side of each
            monolith, and orbit the cast-bronze idol in real time.
          </p>
          <div className="hero-cta">
            <a href="#journey" className="btn btn-primary">
              Enter 4D spiral
            </a>
            <a href="#film" className="btn btn-ghost">
              Watch cutscenes
            </a>
          </div>
          <dl className="hero-stats">
            <div>
              <dt>Gates</dt>
              <dd>{String(WORLDS.length).padStart(2, "0")}</dd>
            </div>
            <div>
              <dt>Views</dt>
              <dd>108</dd>
            </div>
            <div>
              <dt>Film scenes</dt>
              <dd>26</dd>
            </div>
          </dl>
        </div>

        <div className="hero-visual">
          <Suspense
            fallback={
              <div className="hero-stage-fallback">
                <img src="/assets/img/ganesh-00.webp" alt="Ganesha in The Cosmic Temple" />
              </div>
            }
          >
            <HeroSculpture3D
              motion={motion}
              onInspectSculpture={onInspectSculpture}
            />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
