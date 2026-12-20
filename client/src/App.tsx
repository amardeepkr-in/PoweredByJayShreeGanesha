import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import RingCarousel from "./components/RingCarousel";
import Lightbox from "./components/Lightbox";
import HUD from "./components/HUD";
import FilmPlayer from "./components/FilmPlayer";
import { WORLDS } from "./data/worlds";
import "./App.css";

const FilmLazy = lazy(() => Promise.resolve({ default: FilmPlayer }));
// Separate chunk: three.js is only loaded when the journey section renders.
const HelixLazy = lazy(() => import("./components/Helix3D"));

export default function App() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [storyMode, setStoryMode] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [inJourney, setInJourney] = useState(false);

  // Track scroll progress
  useEffect(() => {
    const onScroll = () => {
      const journeyEl = document.getElementById("journey");
      if (!journeyEl) return;
      const top = journeyEl.offsetTop;
      const range = Math.max(1, journeyEl.offsetHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, (window.scrollY - top) / range));
      setScrollProgress(p);
      setInJourney(window.scrollY >= top - window.innerHeight * 0.5);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const openLightbox = useCallback((i: number) => {
    setLightboxIndex(i);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const stepLightbox = useCallback((delta: number) => {
    setLightboxIndex((prev) => {
      if (prev === null) return null;
      const n = WORLDS.length;
      return (prev + delta + n) % n;
    });
  }, []);

  const onWorldChange = useCallback((i: number) => {
    setCurrentIndex(i);
  }, []);

  const navigateToWorld = useCallback((i: number) => {
    const journeyEl = document.getElementById("journey");
    if (!journeyEl) return;
    const top = journeyEl.offsetTop;
    const range = Math.max(1, journeyEl.offsetHeight - window.innerHeight);
    const target = top + (i / (WORLDS.length - 1)) * range;
    window.scrollTo({ top: target, behavior: "smooth" });
  }, []);

  const prevWorld = useCallback(() => {
    navigateToWorld(Math.max(currentIndex - 1, 0));
  }, [currentIndex, navigateToWorld]);

  const nextWorld = useCallback(() => {
    navigateToWorld(Math.min(currentIndex + 1, WORLDS.length - 1));
  }, [currentIndex, navigateToWorld]);

  return (
    <div className="app">
      <nav className="nav">
        <div className="nav-brand">Jay Shree Ganesha</div>
        <div className="nav-links">
          <a href="#film">Film</a>
          <a href="#journey">Journey</a>
          <a href="#gallery">Gallery</a>
        </div>
      </nav>

      <header className="hero">
        <h1>Powered by Jay Shree Ganesha</h1>
        <p className="hero-sub">
          The Mandala Engine — twelve worlds, one remover of obstacles, a small
          mouse who walks through all of them.
        </p>
        <div className="hero-cta">
          <a href="#film" className="btn btn-primary">
            Watch the cutscenes
          </a>
          <a href="#journey" className="btn btn-ghost">
            Begin the journey
          </a>
        </div>
      </header>

      <section id="film" className="section film-section-wrap">
        <Suspense fallback={<div className="loading">Loading film…</div>}>
          <FilmLazy onOpenLightbox={openLightbox} />
        </Suspense>
      </section>

      <section id="journey" className="section journey-section">
        <div className="journey-sticky">
          <Suspense fallback={<div className="loading">Loading worlds…</div>}>
            <HelixLazy onWorldChange={onWorldChange} />
          </Suspense>
          <HUD
            currentIndex={currentIndex}
            scrollProgress={scrollProgress}
            inJourney={inJourney}
            storyMode={storyMode}
            onStoryToggle={() => setStoryMode((s) => !s)}
            onPrev={prevWorld}
            onNext={nextWorld}
          />
        </div>
        <div className="journey-spacer" aria-hidden="true" />
      </section>

      <section id="gallery" className="section gallery-section">
        <h2>The 3D Ring</h2>
        <p className="section-sub">
          Drag or use ←/→ to spin twelve cards in a circle; Enter/click the
          front card opens it.
        </p>
        <RingCarousel onOpen={openLightbox} />
      </section>

      <footer className="footer">
        <p>Jay Shree Ganesha — every obstacle, already removed.</p>
      </footer>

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