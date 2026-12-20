import { useEffect, useRef, useState } from "react";
import { WORLDS, IMG } from "../data/worlds";

interface LightboxProps {
  index: number;
  onClose: () => void;
  onStep: (delta: number) => void;
}

export default function Lightbox({ index, onClose, onStep }: LightboxProps) {
  const w = WORLDS[index];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const openedAt = useRef(0);

  useEffect(() => {
    openedAt.current = performance.now();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [index]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onStep(-1);
      if (e.key === "ArrowRight") onStep(1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, onStep]);

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((z) => {
      const nz = Math.min(4, Math.max(1, z * factor));
      if (nz === 1) setPan({ x: 0, y: 0 });
      return nz;
    });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (zoom > 1) {
      dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      (e.target as HTMLElement).style.cursor = "grabbing";
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
  };
  const onPointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
    }
  };

  return (
    <div
      className="lightbox open"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && performance.now() - openedAt.current > 350) {
          onClose();
        }
      }}
    >
      <button
        className="lb-close"
        onClick={(e) => {
          if (e.detail === 0 && performance.now() - openedAt.current < 800) return;
          onClose();
        }}
        aria-label="Close"
      >
        ×
      </button>
      <button className="lb-prev" onClick={() => onStep(-1)} aria-label="Previous">
        ‹
      </button>
      <button className="lb-next" onClick={() => onStep(1)} aria-label="Next">
        ›
      </button>
      <div className="lb-content">
        <img
          src={IMG(w.id, "img")}
          alt={`${w.name} — ${w.era}`}
          className="lb-img"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transition: "opacity 0.3s ease, transform 0.3s ease",
          }}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          draggable={false}
        />
        <div className="lb-meta">
          <div className="lb-era">{w.era}</div>
          <h2 className="lb-name">{w.name}</h2>
          <p className="lb-desc">{w.desc}</p>
          <div className="lb-count">
            {String(index + 1).padStart(2, "0")} / {WORLDS.length}
          </div>
        </div>
      </div>
    </div>
  );
}