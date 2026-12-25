import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  WORLDS,
  SIDE_DIRS,
  ORBIT_ORDER,
  sideLabel,
  type SideDir,
} from "../data/worlds";
import { WORLD_SCULPT_MATERIALS } from "./ganeshaModel";
import SculptureStage3D from "./SculptureStage3D";
import { useInView } from "../hooks/useInView";

interface SidesExplorerProps {
  onOpenLightbox: (index: number) => void;
}

type PlayMode = null | "orbit" | "tour";

const N = WORLDS.length;
const pad = (n: number) => String(n).padStart(2, "0");

const COMPASS_CAMERA: Record<SideDir, { yaw: number; pitch: number; zoom: number }> = {
  C: { yaw: 0, pitch: 0.14, zoom: 11.8 },
  S: { yaw: 0, pitch: 0.04, zoom: 11.2 },
  SE: { yaw: Math.PI * 0.25, pitch: 0.1, zoom: 11.4 },
  E: { yaw: Math.PI * 0.5, pitch: 0.14, zoom: 11.8 },
  NE: { yaw: Math.PI * 0.75, pitch: 0.18, zoom: 12.0 },
  N: { yaw: Math.PI, pitch: 0.2, zoom: 12.2 },
  NW: { yaw: -Math.PI * 0.75, pitch: 0.18, zoom: 12.0 },
  W: { yaw: -Math.PI * 0.5, pitch: 0.14, zoom: 11.8 },
  SW: { yaw: -Math.PI * 0.25, pitch: 0.1, zoom: 11.4 },
};

export default function SidesExplorer({ onOpenLightbox }: SidesExplorerProps) {
  const [world, setWorld] = useState(0);
  const [dir, setDir] = useState<SideDir>("C");
  const [mode, setMode] = useState<PlayMode>(null);

  const worldRef = useRef(0);
  const dirRef = useRef<SideDir>("C");
  const swallowClick = useRef(false);
  const dragX = useRef<number | null>(null);
  const [shellRef, inView] = useInView<HTMLDivElement>({ threshold: 0.12 });
  const inViewRef = useRef(inView);
  useEffect(() => {
    inViewRef.current = inView;
  }, [inView]);

  const show = useCallback((w: number, d: SideDir) => {
    const nextWorld = ((w % N) + N) % N;
    worldRef.current = nextWorld;
    dirRef.current = d;
    setWorld(nextWorld);
    setDir(d);
  }, []);

  const stepDir = useCallback(
    (step: number) => {
      const i = ORBIT_ORDER.indexOf(dirRef.current);
      const next = ORBIT_ORDER[
        ((i + step) % ORBIT_ORDER.length + ORBIT_ORDER.length) % ORBIT_ORDER.length
      ];
      show(worldRef.current, next);
    },
    [show]
  );

  // Auto-orbit / tour scheduler. Each step changes world or dir, re-arming the timer.
  useEffect(() => {
    if (!mode) return;
    const delay = mode === "tour" ? 2100 : 2600;
    const id = window.setTimeout(() => {
      if (!inViewRef.current) return;
      if (mode === "orbit") {
        stepDir(1);
        return;
      }
      const i = ORBIT_ORDER.indexOf(dirRef.current);
      if (i < ORBIT_ORDER.length - 1) {
        show(worldRef.current, ORBIT_ORDER[i + 1]);
      } else {
        show(worldRef.current + 1, ORBIT_ORDER[0]);
      }
    }, delay);
    return () => window.clearTimeout(id);
  }, [mode, world, dir, show, stepDir]);

  const cam = COMPASS_CAMERA[dir];
  const matName = WORLD_SCULPT_MATERIALS[world]?.name ?? "Cast Bronze";

  const stopPlay = useCallback(() => setMode(null), []);

  const togglePlay = useCallback((m: Exclude<PlayMode, null>) => {
    setMode((prev) => (prev === m ? null : m));
  }, []);

  const shuffle = useCallback(() => {
    stopPlay();
    let w = worldRef.current;
    let d = dirRef.current;
    if (N > 1 || ORBIT_ORDER.length > 1) {
      let guard = 0;
      while (w === worldRef.current && d === dirRef.current && guard++ < 40) {
        w = Math.floor(Math.random() * N);
        d = ORBIT_ORDER[Math.floor(Math.random() * ORBIT_ORDER.length)];
      }
    }
    show(w, d);
  }, [show, stopPlay]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      stopPlay();
      stepDir(1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      stopPlay();
      stepDir(-1);
    } else if (e.key === "Home") {
      e.preventDefault();
      stopPlay();
      show(worldRef.current, "C");
    } else if (e.key === " ") {
      e.preventDefault();
      swallowClick.current = true;
      togglePlay("orbit");
    } else if (e.key === "Enter") {
      e.preventDefault();
      onOpenLightbox(worldRef.current);
    } else if (/^[1-9]$/.test(e.key)) {
      stopPlay();
      const target = SIDE_DIRS[Number(e.key) - 1];
      if (target) show(worldRef.current, target.id);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    dragX.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragX.current === null) return;
    const dx = e.clientX - dragX.current;
    dragX.current = null;
    if (Math.abs(dx) < 44) return;
    swallowClick.current = true;
    stopPlay();
    stepDir(dx < 0 ? 1 : -1);
  };

  const onStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    if (dragX.current !== null) return;
    setMode((prev) => (prev ? null : "orbit"));
  };

  const wat = WORLDS[world];
  const orbitPos = ORBIT_ORDER.indexOf(dir) + 1;

  const style = useMemo(
    () => ({ "--accent": wat.accent }) as React.CSSProperties,
    [wat.accent]
  );

  return (
    <div ref={shellRef} className={`sides-shell${mode ? " playing" : ""}`} style={style}>
      <div className="sides-grid">
        <div
          className="sides-stage"
          tabIndex={0}
          role="group"
          aria-roledescription="3D sculpture viewer"
          aria-label={`3D Side explorer: ${wat.name}. Drag to orbit, arrow keys step sides, 1 to 9 pick a side, Home returns to front.`}
          onKeyDown={onKeyDown}
        >
          <SculptureStage3D
            worldIndex={world}
            targetYaw={cam.yaw}
            targetPitch={cam.pitch}
            targetZoom={cam.zoom}
            wPhase={(world * Math.PI) / 6}
            interactive={true}
            motion={true}
            ariaLabel={`${wat.name} 3D sculpture — ${sideLabel(dir)} side`}
          />
          <div className="sides-shade" aria-hidden="true" />
          <div className="sides-badge">{sideLabel(dir)} · {matName}</div>
          <button
            type="button"
            className="sides-open"
            onClick={() => onOpenLightbox(world)}
            aria-label={`Inspect ${wat.name} sculpture full-screen`}
          >
            Inspect 3D
          </button>
          <div className="sides-caption">
            <span className="sides-dirlabel">
              {wat.tag} — {wat.era}
            </span>
            <strong className="sides-world">{wat.name}</strong>
            <span className="sides-count">
              Gate {pad(world + 1)} / {N} · {sideLabel(dir)} · {orbitPos} / 9
            </span>
          </div>
        </div>

        <aside className="sides-panel">
          <div className="sides-block">
            <h3 className="panel-title">Compass</h3>
            <div className="compass" role="group" aria-label="Compass sides">
              {SIDE_DIRS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`compass-btn${d.id === "C" ? " compass-centre" : ""}`}
                  aria-pressed={d.id === dir}
                  aria-label={`${d.label} side`}
                  title={d.label}
                  onClick={() => {
                    stopPlay();
                    show(worldRef.current, d.id);
                  }}
                >
                  <b aria-hidden="true">{d.arrow}</b>
                  <span>{d.id}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sides-block">
            <h3 className="panel-title">Gates</h3>
            <div className="sides-chips" role="group" aria-label="Choose a gate">
              {WORLDS.map((w, i) => (
                <button
                  key={w.id}
                  type="button"
                  className="sides-chip"
                  aria-pressed={i === world}
                  aria-label={`Gate ${pad(i + 1)}: ${w.name} (${w.era})`}
                  title={`${w.name} — ${w.era}`}
                  style={{ "--chip": w.accent } as React.CSSProperties}
                  onClick={() => {
                    stopPlay();
                    show(i, dirRef.current);
                  }}
                >
                  <i aria-hidden="true" />
                  <span>{pad(i + 1)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sides-controls">
            <button
              type="button"
              className={`btn btn-soft${mode === "orbit" ? " on" : ""}`}
              aria-pressed={mode === "orbit"}
              onClick={() => togglePlay("orbit")}
            >
              {mode === "orbit" ? "Orbiting…" : "Auto-orbit"}
            </button>
            <button
              type="button"
              className={`btn btn-soft${mode === "tour" ? " on" : ""}`}
              aria-pressed={mode === "tour"}
              onClick={() => togglePlay("tour")}
            >
              {mode === "tour" ? "Touring…" : "Tour every side"}
            </button>
          </div>

          <div className="sides-controls sides-controls-mini">
            <button
              type="button"
              className="btn btn-ghost"
              aria-label="Previous side"
              onClick={() => {
                stopPlay();
                stepDir(-1);
              }}
            >
              ‹
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              aria-label="Next side"
              onClick={() => {
                stopPlay();
                stepDir(1);
              }}
            >
              ›
            </button>
            <button type="button" className="btn btn-ghost" onClick={shuffle}>
              Shuffle
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onOpenLightbox(world)}
            >
              Open
            </button>
          </div>

          <p className="sides-hint">
            Click the stage to orbit. Arrow keys step sides. Swipe on touch.
          </p>
        </aside>
      </div>
    </div>
  );
}
