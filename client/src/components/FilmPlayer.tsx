import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WORLDS, PROLOGUE, EPILOGUE } from "../data/worlds";
import SculptureStage3D from "./SculptureStage3D";

interface FilmScene {
  type: "prologue" | "wide" | "close" | "epilogue";
  world: number;
  label: string;
  era: string;
  title: string;
  desc: string;
  move: string;
  yaw: number;
  pitch: number;
  zoom: number;
  lookY: number;
  wPhase: number;
}

const SCENE_DURATIONS: Record<FilmScene["type"], number> = {
  prologue: 5400,
  wide: 6200,
  close: 4600,
  epilogue: 6800,
};

function buildScenes(): FilmScene[] {
  const scenes: FilmScene[] = [
    {
      type: "prologue",
      world: 0,
      label: "Prologue",
      era: "Before Time",
      title: "The Cosmic Temple",
      desc: PROLOGUE,
      move: "pull",
      yaw: -0.45,
      pitch: 0.22,
      zoom: 13.8,
      lookY: 3.3,
      wPhase: 0.35,
    },
  ];
  const pad = (n: number) => String(n).padStart(2, "0");
  WORLDS.forEach((w, i) => {
    const baseYaw = ((i % 4) - 1.5) * 0.32;
    scenes.push({
      type: "wide",
      world: i,
      label: `Gate ${pad(i + 1)}`,
      era: w.era,
      title: w.name,
      desc: w.line,
      move: w.move,
      yaw: baseYaw,
      pitch: 0.14,
      zoom: 12.2,
      lookY: 3.3,
      wPhase: (i * Math.PI) / 6,
    });
    scenes.push({
      type: "close",
      world: i,
      label: `Gate ${pad(i + 1)} · Insert`,
      era: w.era,
      title: w.detailLabel,
      desc: w.detailLine,
      move: w.detailMove,
      yaw: baseYaw + (i % 2 === 0 ? 0.52 : -0.52),
      pitch: i % 3 === 0 ? 0.04 : 0.2,
      zoom: 7.4,
      lookY: i % 3 === 0 ? 1.4 : i % 3 === 1 ? 4.8 : 3.2,
      wPhase: (i * Math.PI) / 6 + 0.85,
    });
  });
  scenes.push({
    type: "epilogue",
    world: 0,
    label: "Epilogue",
    era: "Before Time, again",
    title: "The Cosmic Temple",
    desc: EPILOGUE,
    move: "pull",
    yaw: 0.35,
    pitch: 0.18,
    zoom: 14.2,
    lookY: 3.4,
    wPhase: Math.PI,
  });
  return scenes;
}

const FILM_SCENES = buildScenes();
const LAST_SCENE = FILM_SCENES.length - 1;
const DEFAULT_ACCENT = "#e0609a";

interface FilmPlayerProps {
  onOpenLightbox?: (index: number) => void;
  /** When false, playing still advances manually but auto-advance pauses. */
  autoTour?: boolean;
  onAutoTourChange?: (v: boolean) => void;
  /** Initial captions state from the site settings. */
  captionsDefault?: boolean;
}

export default function FilmPlayer({
  onOpenLightbox,
  autoTour = true,
  onAutoTourChange,
  captionsDefault = true,
}: FilmPlayerProps) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(captionsDefault);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const remainingRef = useRef(SCENE_DURATIONS[FILM_SCENES[0].type]);
  // Bumped when the user seeks so the timers re-arm from the new budget.
  const [seekTick, setSeekTick] = useState(0);
  // Throttled elapsed-seconds mirror for the a11y slider values.
  const [elapsed, setElapsed] = useState(0);
  const [elapsedScene, setElapsedScene] = useState(0);

  const scene = FILM_SCENES[sceneIndex];
  const dwell = SCENE_DURATIONS[scene.type];
  const accent =
    scene.world >= 0 ? WORLDS[scene.world]?.accent ?? DEFAULT_ACCENT : DEFAULT_ACCENT;

  // Reset the dwell budget whenever the scene changes.
  useEffect(() => {
    remainingRef.current = SCENE_DURATIONS[FILM_SCENES[sceneIndex].type];
    if (progressRef.current) progressRef.current.style.transform = "scaleX(0)";
  }, [sceneIndex]);

  // Autoplay timer: consumes `remainingRef`, pauses and resumes cleanly.
  // Honors the autoTour setting — when off, the timer holds and play state pauses.
  useEffect(() => {
    if (!playing || !autoTour) return;
    const startedAt = performance.now();
    const budget = remainingRef.current;
    const id = window.setTimeout(() => {
      if (sceneIndex >= LAST_SCENE) {
        remainingRef.current = dwell;
        setPlaying(false);
        return;
      }
      setSceneIndex((i) => Math.min(LAST_SCENE, i + 1));
    }, budget);

    return () => {
      window.clearTimeout(id);
      remainingRef.current = Math.max(0, budget - (performance.now() - startedAt));
    };
  }, [playing, sceneIndex, dwell, autoTour, seekTick]);

  // Smooth progress bar: writes the transform directly each frame while the
  // dwell timer runs, so the bar moves continuously instead of per-scene CSS.
  useEffect(() => {
    if (!playing || !autoTour) return;
    const total = dwell;
    const start = performance.now();
    const base = Math.max(0, total - remainingRef.current);
    let raf = 0;
    let lastSync = 0;
    const tick = (now: number) => {
      const e = Math.min(total, base + (now - start));
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${e / total})`;
      }
      if (now - lastSync > 500) {
        lastSync = now;
        setElapsed(e);
        setElapsedScene(sceneIndex);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, autoTour, sceneIndex, dwell, seekTick]);

  // Preload the next scene's image.
  useEffect(() => {
    const next = FILM_SCENES[sceneIndex + 1];
    if (!next && sceneIndex >= LAST_SCENE) return;
    const target = next ?? FILM_SCENES[0];
    const img = new Image();
    img.src = target.img;
    return () => {
      img.src = "";
    };
  }, [sceneIndex]);

  // Track fullscreen state.
  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    onChange();
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const go = useCallback((i: number) => {
    setSceneIndex(Math.max(0, Math.min(LAST_SCENE, i)));
  }, []);

  const toggle = useCallback(() => {
    if (!playing && sceneIndex >= LAST_SCENE) {
      // Replay from the top when the film has finished.
      remainingRef.current = SCENE_DURATIONS[FILM_SCENES[0].type];
      setSceneIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  }, [playing, sceneIndex]);

  const restart = useCallback(() => {
    remainingRef.current = SCENE_DURATIONS[FILM_SCENES[0].type];
    setSceneIndex(0);
    setPlaying(true);
  }, []);

  // Click-to-seek on the progress track: jump within the current scene.
  const seek = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      remainingRef.current = Math.max(0, dwell * (1 - frac));
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${frac})`;
      }
      setSeekTick((t) => t + 1);
    },
    [dwell]
  );

  const toggleFullscreen = useCallback(async () => {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (stage.requestFullscreen) {
        await stage.requestFullscreen();
      }
    } catch {
      /* Fullscreen can be blocked by policy; the film still plays inline. */
    }
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case " ":
      case "k":
      case "K":
        e.preventDefault();
        toggle();
        break;
      case "ArrowLeft":
        e.preventDefault();
        go(sceneIndex - 1);
        break;
      case "ArrowRight":
        e.preventDefault();
        go(sceneIndex + 1);
        break;
      case "Home":
        e.preventDefault();
        go(0);
        break;
      case "f":
      case "F":
        e.preventDefault();
        void toggleFullscreen();
        break;
      case "c":
      case "C":
        e.preventDefault();
        setCaptions((c) => !c);
        break;
      default:
        break;
    }
  };

  const style = useMemo(
    () => ({ "--accent": accent, "--dwell": `${dwell}ms` }) as React.CSSProperties,
    [accent, dwell]
  );

  const finished = sceneIndex >= LAST_SCENE && !playing;
  // Elapsed seconds shown to assistive tech; stale after a scene change.
  const shownElapsed = elapsedScene === sceneIndex ? elapsed : 0;

  return (
    <div className="film-shell" style={style}>
      <div
        ref={stageRef}
        className="film-stage"
        tabIndex={0}
        role="region"
        aria-roledescription="cutscene player"
        aria-label={`Cutscene film: ${scene.label} — ${scene.title}`}
        onKeyDown={onKeyDown}
      >
        <SculptureStage3D
          worldIndex={scene.world >= 0 ? scene.world : 0}
          targetYaw={scene.yaw}
          targetPitch={scene.pitch}
          targetZoom={scene.zoom}
          targetLookY={scene.lookY}
          wPhase={scene.wPhase}
          interactive={false}
          motion={playing}
          ariaLabel={`3D sculptural scene: ${scene.title}`}
        />
        <div className="film-shade" aria-hidden="true" />
        <div className="film-badge">{scene.label}</div>

        {!playing && (
          <button
            type="button"
            className="film-play"
            onClick={toggle}
            aria-label={finished ? "Replay film" : sceneIndex === 0 ? "Play film" : "Resume film"}
          >
            <span className="film-play-icon" aria-hidden="true">
              {finished ? "↻" : "▶"}
            </span>
            <span>{finished ? "Replay" : sceneIndex === 0 ? "Play film" : "Resume"}</span>
          </button>
        )}

        <div
          className={`film-caption${captions ? "" : " hidden"}`}
          aria-hidden={!captions}
        >
          <div className="film-kicker">
            {scene.label} · {scene.era}
          </div>
          <p className="film-line">{scene.desc}</p>
          <div className="film-title">{scene.title}</div>
          {onOpenLightbox && scene.world >= 0 && (
            <button
              type="button"
              className="film-view"
              onClick={() => onOpenLightbox(scene.world)}
            >
              Open this world
            </button>
          )}
        </div>

        <div className="film-counter" aria-live="polite">
          Scene {String(sceneIndex + 1).padStart(2, "0")} / {FILM_SCENES.length}
        </div>

        <div
          className="film-progress"
          role="slider"
          aria-label="Scene progress — click to seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(dwell / 1000)}
          aria-valuenow={Math.round(shownElapsed / 1000)}
          aria-valuetext={`${Math.round(shownElapsed / 1000)} of ${Math.round(dwell / 1000)} seconds`}
          onClick={seek}
        >
          <span ref={progressRef} className="film-progress-fill" />
        </div>

        <div className="film-controls" role="toolbar" aria-label="Film controls">
          <button
            type="button"
            onClick={() => go(sceneIndex - 1)}
            disabled={sceneIndex === 0}
            aria-label="Previous scene"
            title="Previous scene (←)"
          >
            ←
          </button>
          <button
            type="button"
            className="film-btn-main"
            onClick={toggle}
            aria-label={playing ? "Pause film" : "Play film"}
            title="Play / pause (Space)"
          >
            {playing ? "⏸ Pause" : "▶ Play"}
          </button>
          <button
            type="button"
            onClick={() => go(sceneIndex + 1)}
            disabled={sceneIndex >= LAST_SCENE}
            aria-label="Next scene"
            title="Next scene (→)"
          >
            →
          </button>
          <button type="button" onClick={restart} title="Restart film">
            Restart
          </button>
          <button
            type="button"
            className={captions ? "on" : ""}
            onClick={() => setCaptions((c) => !c)}
            aria-pressed={captions}
            title="Captions (C)"
          >
            Captions
          </button>
          <button
            type="button"
            className={autoTour ? "on" : ""}
            onClick={() => onAutoTourChange?.(!autoTour)}
            aria-pressed={autoTour}
            title="Auto-advance through scenes"
          >
            Auto
          </button>
          <button
            type="button"
            className={isFullscreen ? "on" : ""}
            onClick={() => void toggleFullscreen()}
            aria-pressed={isFullscreen}
            title="Full screen (F)"
          >
            {isFullscreen ? "Exit full" : "Full screen"}
          </button>
        </div>
      </div>

      <div className="film-segs" role="tablist" aria-label="Film scenes">
        {FILM_SCENES.map((s, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === sceneIndex}
            aria-label={`${s.label} — ${s.era}`}
            title={`${s.label} · ${s.title}`}
            className={`film-seg${i === sceneIndex ? " active" : ""}${
              i < sceneIndex ? " seen" : ""
            }`}
            onClick={() => go(i)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
