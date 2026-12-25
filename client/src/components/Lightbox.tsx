import { useCallback, useEffect, useRef, useState } from "react";
import { WORLDS, IMG } from "../data/worlds";

interface LightboxProps {
  index: number;
  onClose: () => void;
  onStep: (delta: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

export default function Lightbox({ index, onClose, onStep }: LightboxProps) {
  const w = WORLDS[index];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const applyZoom = useCallback((next: number) => {
    const z = clampZoom(next);
    setZoom(z);
    if (z === 1) setPan({ x: 0, y: 0 });
  }, []);

  // Lock page scroll, move focus in, restore it on close.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onStep(-1);
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        onStep(1);
        return;
      }
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom((z) => clampZoom(z * 1.25));
        return;
      }
      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setZoom((z) => {
          const nz = clampZoom(z / 1.25);
          if (nz === 1) setPan({ x: 0, y: 0 });
          return nz;
        });
        return;
      }
      if (e.key === "0") {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }
      if (e.key === "Tab") {
        // Keep focus inside the dialog.
        const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        );
        if (!nodes || nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    },
    [onClose, onStep]
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  // Non-passive wheel zoom on the image wrapper.
  useEffect(() => {
    const wrap = imgWrapRef.current;
    if (!wrap) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.88 : 1.14;
      setZoom((z) => {
        const nz = clampZoom(z * factor);
        if (nz === 1) setPan({ x: 0, y: 0 });
        return nz;
      });
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom > 1) {
      dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    } else {
      swipeRef.current = { x: e.clientX, y: e.clientY };
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* best effort */
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setPan({ x: e.clientX - drag.x, y: e.clientY - drag.y });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    const swipe = swipeRef.current;
    swipeRef.current = null;
    if (!swipe || zoom > 1) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      onStep(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div
      ref={dialogRef}
      className="lightbox open"
      role="dialog"
      aria-modal="true"
      aria-label={`${w.name} — ${w.era}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        ref={closeRef}
        type="button"
        className="lb-close"
        onClick={onClose}
        aria-label="Close lightbox"
      >
        ×
      </button>
      <button
        type="button"
        className="lb-prev"
        onClick={() => onStep(-1)}
        aria-label="Previous world"
      >
        ‹
      </button>
      <button
        type="button"
        className="lb-next"
        onClick={() => onStep(1)}
        aria-label="Next world"
      >
        ›
      </button>

      <div className="lb-content">
        <div
          ref={imgWrapRef}
          className={`lb-imgwrap${zoom > 1 ? " zoomed" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            dragRef.current = null;
            swipeRef.current = null;
          }}
        >
          <img
            key={w.id}
            src={IMG(w.id, "img")}
            alt={`${w.name} — ${w.era}`}
            className="lb-img"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              opacity: loaded ? 1 : 0,
            }}
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
          {!loaded && !failed && (
            <div className="lb-loading" role="status">
              Loading {w.name}…
            </div>
          )}
          {failed && (
            <div className="lb-loading lb-failed" role="alert">
              This world’s image could not load.
            </div>
          )}
        </div>

        <div className="lb-meta">
          <div className="lb-top">
            <span className="lb-era">{w.era}</span>
            <span className="lb-count">
              {String(index + 1).padStart(2, "0")} / {WORLDS.length}
            </span>
          </div>
          <h2 className="lb-name">{w.name}</h2>
          <p className="lb-desc">{w.desc}</p>
          <div className="lb-zoom" role="toolbar" aria-label="Zoom controls">
            <button
              type="button"
              onClick={() => applyZoom(zoom / 1.25)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
            >
              −
            </button>
            <span className="lb-zoom-val" aria-live="polite">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => applyZoom(zoom * 1.25)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
            >
              +
            </button>
            <button type="button" onClick={() => applyZoom(1)} disabled={zoom === 1}>
              Reset
            </button>
            <a
              className="lb-download"
              href={IMG(w.id, "img")}
              download={`ganesh-${String(w.id).padStart(2, "0")}.webp`}
              aria-label={`Download ${w.name} image`}
            >
              ↓ Save
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
