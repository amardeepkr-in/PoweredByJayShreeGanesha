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
            Twelve sculptures · 3D &amp; 4D
          </p>
          <h1 className="hero-title">
            Jay Shree Ganesha, carved in twelve worlds
          </h1>
          <p className="hero-sub">
            Orbit the cast-bronze idol inside a 4D tesseract, inspect every
            angle of all twelve finishes, and walk down the spiral.
          </p>
          <div className="hero-cta">
            <a href="#journey" className="btn btn-primary">
              Walk the spiral
            </a>
            <a href="#film" className="btn btn-ghost">
              Watch 3D scenes
            </a>
          </div>
          <dl className="hero-stats">
            <div>
              <dt>Sculptures</dt>
              <dd>{String(WORLDS.length).padStart(2, "0")}</dd>
            </div>
            <div>
              <dt>Angles</dt>
              <dd>108</dd>
            </div>
            <div>
              <dt>Camera shots</dt>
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
