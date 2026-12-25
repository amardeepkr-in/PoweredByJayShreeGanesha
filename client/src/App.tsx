import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import Nav from "./components/Nav";
import Hero from "./components/Hero";
import Preloader from "./components/Preloader";
import SidesExplorer from "./components/SidesExplorer";
import About from "./components/About";
import Footer from "./components/Footer";
import ErrorBoundary from "./components/ErrorBoundary";
import HUD from "./components/HUD";
import RingCarousel from "./components/RingCarousel";
import Lightbox from "./components/Lightbox";
import FilmPlayer from "./components/FilmPlayer";
import { WORLDS, IMG } from "./data/worlds";
import "./App.css";

// Three.js is only fetched when the journey section mounts.
const HelixLazy = lazy(() => import("./components/Helix3D"));
import SettingsPanel from "./components/SettingsPanel";
const SculptureViewer = lazy(() => import("./components/SculptureViewer"));
import { useSettings } from "./hooks/useSettings";

const N = WORLDS.length;

interface JourneySectionProps {
  onOpenLightbox: (index: number) => void;
  onSculptureClick?: (index: number) => void;
  settings?: {
    motion: boolean;
    bloom: boolean;
    particles: boolean;
    quality: "auto" | "high" | "medium" | "low";
  };
}

function JourneySection({ onOpenLightbox, onSculptureClick, settings }: JourneySectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [inJourney, setInJourney] = useState(false);
  const [storyMode, setStoryMode] = useState(false);
  const [helixFailed, setHelixFailed] = useState(false);

  // rAF-throttled scroll tracking. Owns its own state so the rest of the page
  // does not re-render on scroll.
  useEffect(() => {
    let raf = 0;
    let lastProgress = -1;
    let lastIndex = -1;
    let lastInJourney: boolean | null = null;

    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const range = Math.max(1, rect.height - window.innerHeight);
      const p = Math.min(1, Math.max(0, -rect.top / range));
      const roundedProgress = Math.round(p * 500) / 500;
      if (roundedProgress !== lastProgress) {
        lastProgress = roundedProgress;
        setProgress(roundedProgress);
        el.style.setProperty("--journey-progress", String(roundedProgress));
      }
      const idx = Math.min(N - 1, Math.max(0, Math.round(p * (N - 1))));
      if (idx !== lastIndex) {
        lastIndex = idx;
        setCurrentIndex(idx);
      }
      const inView = rect.top <= window.innerHeight * 0.5 && rect.bottom >= window.innerHeight * 0.35;
      if (inView !== lastInJourney) {
        lastInJourney = inView;
        setInJourney(inView);
      }
    };

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const navigateToWorld = useCallback((i: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const top = window.scrollY + rect.top;
    const range = Math.max(1, rect.height - window.innerHeight);
    const clamped = Math.min(N - 1, Math.max(0, i));
    window.scrollTo({ top: top + (clamped / (N - 1)) * range, behavior: "smooth" });
  }, []);

  const onHelixWorldChange = useCallback((i: number) => {
    setCurrentIndex((prev) => (prev === i ? prev : i));
  }, []);

  // Story mode: glide down the corridor; stops at the end or on user input.
  useEffect(() => {
    if (!storyMode) return;
    const el = sectionRef.current;
    if (!el) return;

    let cancelled = false;
    let raf = 0;
    let last = 0;
    let carry = 0;

    const stop = () => {
      if (cancelled) return;
      cancelled = true;
      setStoryMode(false);
    };
    const onUserScroll = () => stop();
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
        stop();
      }
    };

    window.addEventListener("wheel", onUserScroll, { passive: true });
    window.addEventListener("touchstart", onUserScroll, { passive: true });
    window.addEventListener("keydown", onKey);

    const rect = el.getBoundingClientRect();
    if (rect.top > 0) {
      window.scrollTo({ top: window.scrollY + rect.top, behavior: "auto" });
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = reduced ? 1.4 : 0.55; // px per ms

    const tick = (now: number) => {
      if (cancelled) return;
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      const r2 = el.getBoundingClientRect();
      const limit = window.scrollY + r2.bottom - window.innerHeight;
      if (window.scrollY >= limit - 1) {
        stop();
        return;
      }
      carry += dt * speed;
      const px = Math.floor(carry);
      carry -= px;
      if (px > 0) window.scrollBy(0, px);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchstart", onUserScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, [storyMode]);

  const onHelixFailure = useCallback(() => setHelixFailed(true), []);

  const w = WORLDS[currentIndex] ?? WORLDS[0];

  return (
    <section
      id="journey"
      ref={sectionRef}
      className="section journey-section"
      style={{ "--accent": w.accent } as React.CSSProperties}
    >
      <div className="journey-sticky">
        <ErrorBoundary
          fallback={
            <div className="panel-fallback" role="alert">
              <p>The 3D journey could not load.</p>
              <button className="btn btn-ghost" onClick={() => setHelixFailed(true)}>
                Use static fallback
              </button>
            </div>
          }
        >
          {helixFailed ? (
            <div className="helix-fallback" aria-label="Static world map">
              <div className="helix-fallback-inner">
                {WORLDS.map((world, i) => (
                  <button
                    key={world.id}
                    type="button"
                    className="helix-fallback-card"
                    style={{ "--glow": world.accent } as React.CSSProperties}
                    onClick={() => {
                      onOpenLightbox(i);
                    }}
                    aria-label={`${world.name} — ${world.era}`}
                  >
                    <img src={IMG(world.id, "thumbs")} alt="" loading="lazy" decoding="async" />
                    <span>{world.name}</span>
                  </button>
                ))}
              </div>
              <p className="helix-fallback-note">
                WebGL is not available here — showing the static world map instead.
              </p>
            </div>
          ) : (
            <Suspense fallback={<div className="loading">Loading worlds…</div>}>
              <HelixLazy onWorldChange={onHelixWorldChange} onFailure={onHelixFailure} settings={settings} onSculptureClick={onSculptureClick} />
            </Suspense>
          )}
        </ErrorBoundary>

        <HUD
          currentIndex={currentIndex}
          scrollProgress={progress}
          inJourney={inJourney}
          storyMode={storyMode}
          onStoryToggle={() => setStoryMode((s) => !s)}
          onPrev={() => navigateToWorld(currentIndex - 1)}
          onNext={() => navigateToWorld(currentIndex + 1)}
        />
      </div>
    </section>
  );
}

/** Soft synthesized drone — no audio files, single shared AudioContext. */
function AmbientTone({ enabled, volume }: { enabled: boolean; volume: number }) {
  const volumeRef = useRef(volume);
  const gainRef = useRef<GainNode | null>(null);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  // Live volume changes glide the master gain without restarting the drone.
  useEffect(() => {
    const ctxGain = gainRef.current;
    if (!ctxGain || !enabled) return;
    const target = 0.05 * Math.max(0, Math.min(1, volume));
    ctxGain.gain.cancelScheduledValues(ctxGain.context.currentTime);
    ctxGain.gain.linearRampToValueAtTime(target, ctxGain.context.currentTime + 0.25);
  }, [volume, enabled]);

  useEffect(() => {
    if (!enabled) return;
    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    const oscs: OscillatorNode[] = [];
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      gainRef.current = master;
      const freqs = [110, 165, 220]; // A2, E3, A3 — open fifth drone
      freqs.forEach((f, i) => {
        const o = ctx!.createOscillator();
        o.type = i === 0 ? "sine" : "triangle";
        o.frequency.value = f;
        const g = ctx!.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.18;
        o.connect(g);
        g.connect(master!);
        o.start();
        oscs.push(o);
      });
      // slow swell
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(master.gain);
      lfo.start();
      const peak = 0.05 * Math.max(0, Math.min(1, volumeRef.current));
      master.gain.linearRampToValueAtTime(peak, ctx.currentTime + 2.5);
    } catch {
      /* audio unavailable */
    }
    return () => {
      gainRef.current = null;
      try {
        if (ctx && master) master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
        const closeAt = ctx ? ctx.currentTime + 0.7 : 0;
        setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } }); ctx?.close(); }, 800);
        void closeAt;
      } catch { /* ignore */ }
    };
  }, [enabled]);
  return null;
}

export default function App() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [settings, patchSettings, resetSettings] = useSettings();
  const [sculptureIndex, setSculptureIndex] = useState<number | null>(null);

  const openLightbox = useCallback((i: number) => setLightboxIndex(i), []);
  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const stepLightbox = useCallback((delta: number) => {
    setLightboxIndex((prev) => (prev === null ? null : (prev + delta + N) % N));
  }, []);
  const onPreloaderDone = useCallback(() => setPreloaderDone(true), []);

  return (
    <div className="app">
      {!preloaderDone && <Preloader onDone={onPreloaderDone} />}
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav />

      <main id="main">
        <Hero
          motion={settings.motion}
          onInspectSculpture={() => setSculptureIndex(0)}
        />

        <section id="film" className="section film-section">
          <div className="section-head">
            <p className="section-kicker">01 · The film</p>
            <h2 className="section-title">
              Twelve sculptures, twenty-six camera shots
            </h2>
            <p className="section-sub">
              A prologue, twelve wide establishing shots with twelve close-up
              details, and an epilogue — choreographed live on the 3D idol.
            </p>
          </div>
          <ErrorBoundary>
            <FilmPlayer
              onOpenLightbox={openLightbox}
              autoTour={settings.autoTour}
              onAutoTourChange={(v) => patchSettings({ autoTour: v })}
              captionsDefault={settings.captions}
            />
          </ErrorBoundary>
        </section>

        <section id="sides" className="section sides-section">
          <div className="section-head">
            <p className="section-kicker">02 · The sides</p>
            <h2 className="section-title">
              Every sculpture, every angle
            </h2>
            <p className="section-sub">
              Orbit eight compass bearings and the front view across twelve
              physical finishes — bronze, copper, quartz, obsidian, and stone.
            </p>
          </div>
          <ErrorBoundary>
            <SidesExplorer onOpenLightbox={openLightbox} />
          </ErrorBoundary>
        </section>

        <section id="journey-intro" className="section journey-intro" aria-hidden="true">
          <div className="journey-intro-inner">
            <p className="section-kicker">03 · The spiral</p>
            <h2 className="section-title">
              Walk the spiral down
            </h2>
            <p className="section-sub">
              Scroll to descend past all twelve pedestals, or click any idol
              to inspect it full-screen.
            </p>
          </div>
        </section>

        <JourneySection
          onOpenLightbox={openLightbox}
          onSculptureClick={setSculptureIndex}
          settings={{
            motion: settings.motion,
            bloom: settings.bloom,
            particles: settings.particles,
            quality: settings.quality,
          }}
        />

        <section id="gallery" className="section gallery-section">
          <div className="section-head">
            <p className="section-kicker">04 · The ring</p>
            <h2 className="section-title">
              Twelve idols in a circle
            </h2>
            <p className="section-sub">
              Drag or use ←/→ to turn the pedestal ring. Press Enter or click
              the front sculpture to inspect it.
            </p>
          </div>
          <ErrorBoundary>
            <RingCarousel onOpen={openLightbox} />
          </ErrorBoundary>
        </section>

        <section id="about" className="section about-section">
          <div className="section-head">
            <p className="section-kicker">05 · About</p>
            <h2 className="section-title">
              Inside the Mandala Engine
            </h2>
          </div>
          <About />
        </section>
      </main>

      <Footer />

      {sculptureIndex !== null && (
        <Suspense fallback={null}>
          <SculptureViewer
            worldIndex={sculptureIndex}
            motion={settings.motion}
            quality={settings.quality}
            onClose={() => setSculptureIndex(null)}
          />
        </Suspense>
      )}

      <SettingsPanel settings={settings} onPatch={patchSettings} onReset={resetSettings} />
      <AmbientTone enabled={settings.sound} volume={settings.volume} />

      {lightboxIndex !== null && (
        <Lightbox
          key={lightboxIndex}
          index={lightboxIndex}
          onClose={closeLightbox}
          onStep={stepLightbox}
        />
      )}
    </div>
  );
}
