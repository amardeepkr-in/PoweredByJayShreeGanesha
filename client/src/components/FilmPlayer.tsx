import { useState, useEffect, useRef, useCallback } from "react";
import { WORLDS, IMG, DETAIL, PROLOGUE, EPILOGUE } from "../data/worlds";

interface FilmScene {
  type: string;
  world: number;
  label: string;
  era: string;
  title: string;
  desc: string;
  move: string;
  img: string;
}

const SCENE_DURATIONS: Record<string, number> = {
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
      img: IMG(0, "img"),
    },
  ];
  WORLDS.forEach((w, i) => {
    scenes.push({
      type: "wide",
      world: i,
      label: `Gate ${String(i + 1).padStart(2, "0")}`,
      era: w.era,
      title: w.name,
      desc: w.line,
      move: w.move,
      img: IMG(i, "img"),
    });
    scenes.push({
      type: "close",
      world: i,
      label: `Gate ${String(i + 1).padStart(2, "0")} · Insert`,
      era: w.era,
      title: w.detailLabel,
      desc: w.detailLine,
      move: w.detailMove,
      img: DETAIL(i),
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
    img: IMG(0, "img"),
  });
  return scenes;
}

const FILM_SCENES = buildScenes();

interface FilmPlayerProps {
  onOpenLightbox?: (index: number) => void;
}

export default function FilmPlayer({ onOpenLightbox }: FilmPlayerProps) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const timerRef = useRef<number | null>(null);

  const scene = FILM_SCENES[sceneIndex];

  const stop = useCallback(() => {
    setPlaying(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const go = useCallback((i: number) => {
    setSceneIndex(Math.max(0, Math.min(FILM_SCENES.length - 1, i)));
  }, []);

  const dwell = useCallback(function dwell() {
    if (!playing) return;
    const dur = SCENE_DURATIONS[scene.type] ?? 4000;
    timerRef.current = window.setTimeout(() => {
      if (!playing) return;
      const next = (sceneIndex + 1) % FILM_SCENES.length;
      if (next === 0) {
        go(0);
        stop();
        return;
      }
      go(next);
      dwell();
    }, dur);
  }, [playing, scene, sceneIndex, go, stop]);

  useEffect(() => {
    if (playing) dwell();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [playing, dwell]);

  const start = () => {
    setPlaying(true);
  };

  const toggle = () => {
    if (playing) stop();
    else start();
  };

  return (
    <section id="film" className="film-section">
      <div className="film-shell" style={{ "--accent": scene.world >= 0 ? WORLDS[scene.world].accent : "#e0609a" } as React.CSSProperties}>
        <div className="film-stage">
          <img
            src={scene.img}
            alt={scene.title}
            className="film-img show"
            data-move={scene.move}
          />
          <div className="film-shade" />
          <div className="film-flash" />
          <div className="film-badge">{scene.label}</div>
          <button className="film-play" onClick={start} aria-label="Play film">
            ▶ Play
          </button>
          <div className="film-caption" style={{ opacity: captions ? 1 : 0 }}>
            <div className="film-kicker">
              {scene.label} · {scene.era}
            </div>
            <div className="film-line">{scene.desc}</div>
            <div className="film-title">{scene.title}</div>
            <button
              className="film-view"
              onClick={() => scene.world >= 0 && onOpenLightbox?.(scene.world)}
            >
              Open this world
            </button>
          </div>
          <div className="film-controls">
            <button onClick={() => { stop(); go(sceneIndex - 1); }}>←</button>
            <button onClick={toggle}>{playing ? "⏸ Pause" : "▶ Play"}</button>
            <button onClick={() => { stop(); go(sceneIndex + 1); }}>→</button>
            <button onClick={() => { stop(); go(0); }}>Restart</button>
            <button
              className={captions ? "on" : ""}
              onClick={() => setCaptions((c) => !c)}
              aria-pressed={captions}
            >
              Captions
            </button>
            <button onClick={() => setSceneIndex(0)}>Full screen</button>
          </div>
          <div className="film-counter">
            Scene {String(sceneIndex + 1).padStart(2, "0")} / {FILM_SCENES.length}
          </div>
        </div>
        <div className="film-segs">
          {FILM_SCENES.map((s, i) => (
            <button
              key={i}
              className={`film-seg ${i === sceneIndex ? "active" : ""}`}
              onClick={() => {
                go(i);
                if (playing) {
                  stop();
                  start();
                }
              }}
              aria-label={`${s.label} — ${s.era}`}
            >
              {String(i + 1).padStart(2, "0")}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}