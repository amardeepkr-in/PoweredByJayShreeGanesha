import { useEffect, useRef, useState, useCallback } from "react";
import { WORLDS, IMG } from "../data/worlds";

interface RingCarouselProps {
  onOpen: (index: number) => void;
}

export default function RingCarousel({ onOpen }: RingCarouselProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [ringIndex, setRingIndex] = useState(0);
  const [ringAngle, setRingAngle] = useState(0);
  const [ringTarget, setRingTarget] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const dragRef = useRef<{ x: number; moved: number } | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const lastRef = useRef(0);

  const N = WORLDS.length;
  const STEP = 360 / N;
  const RING_R = useCallback(() => {
    const w = stageRef.current?.clientWidth ?? 800;
    return Math.min(620, Math.max(300, w * 0.42));
  }, []);

  const goToRing = useCallback(
    (i: number) => {
      const idx = ((i % N) + N) % N;
      setRingIndex(idx);
      const desired = -idx * STEP;
      setRingTarget((prev) => {
        let delta = desired - prev;
        while (delta > 180) delta -= 360;
        while (delta < -180) delta += 360;
        return prev + delta;
      });
    },
    [N, STEP]
  );

  // Auto spin
  useEffect(() => {
    if (!autoSpin) {
      if (autoTimerRef.current) clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
      return;
    }
    autoTimerRef.current = window.setInterval(() => {
      setRingIndex((prev) => {
        const next = (prev + 1) % N;
        goToRing(next);
        return next;
      });
    }, 3000);
    return () => {
      if (autoTimerRef.current) clearInterval(autoTimerRef.current);
    };
  }, [autoSpin, N, goToRing]);

  // Animation loop for smooth ring rotation
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min((now - lastRef.current) / 1000, 0.1);
      lastRef.current = now;
      setRingAngle((prev) => {
        if (dragRef.current) return prev;
        if (Math.abs(prev - ringTarget) < 0.02) return ringTarget;
        const k = 1 - Math.exp(-dt * 8);
        return prev + (ringTarget - prev) * k;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ringTarget]);

  // Layout
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const r = RING_R();
    const cards = stage.querySelectorAll<HTMLElement>(".ring-card");
    cards.forEach((card, i) => {
      const a = i * STEP + ringAngle;
      const rad = (a * Math.PI) / 180;
      const z = Math.cos(rad) * r;
      card.style.transform = `translate(-50%, -50%) rotateY(${a}deg) translateZ(${r}px)`;
      card.style.opacity = String(z > 0 ? 1 : Math.max(0.12, Math.min(0.72, 0.72 + (z / r) * 0.55)));
      card.style.zIndex = String(200 + Math.round(z));
      card.classList.toggle("front", i === ringIndex);
      if (i === ringIndex) {
        card.style.filter = `drop-shadow(0 0 30px ${WORLDS[i].accent}) brightness(1.1)`;
      } else {
        card.style.filter = "";
      }
    });
    const w0 = WORLDS[ringIndex];
    const nameEl = document.getElementById("ring-name");
    const countEl = document.getElementById("ring-count");
    if (nameEl) nameEl.textContent = w0.name;
    if (countEl) countEl.textContent = `${String(ringIndex + 1).padStart(2, "0")} / ${N}`;
    document.documentElement.style.setProperty("--accent", w0.accent);
  }, [ringAngle, ringIndex, N, STEP, RING_R]);

  // Pointer handlers
  const onPointerDown = (e: React.PointerEvent) => {
    dragRef.current = { x: e.clientX, moved: 0 };
    setAutoSpin(false);
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      /* noop */
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    dragRef.current.moved += Math.abs(dx);
    if (Math.abs(dx) < 4) return;
    setRingAngle((prev) => prev + dx * 0.22);
    dragRef.current.x = e.clientX;
    setRingTarget((prev) => prev + dx * 0.22);
    setRingIndex(() => {
      const newAngle = ringAngle + dx * 0.22;
      return ((Math.round(-newAngle / STEP) % N) + N) % N;
    });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const moved = Math.abs(dragRef.current.moved);
    dragRef.current = null;
    if (moved >= 6) {
      goToRing(ringIndex);
      return;
    }
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const card = hit?.closest?.(".ring-card") as HTMLElement | null;
    if (!card) return;
    const i = Number(card.dataset.i);
    if (i === ringIndex) onOpen(i);
    else goToRing(i);
  };

  // Keyboard
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        goToRing(ringIndex - 1);
        e.preventDefault();
      }
      if (e.key === "ArrowRight") {
        goToRing(ringIndex + 1);
        e.preventDefault();
      }
      if (e.key === "Enter") onOpen(ringIndex);
    };
    stage.addEventListener("keydown", handler);
    return () => stage.removeEventListener("keydown", handler);
  }, [ringIndex, goToRing, onOpen]);

  useEffect(() => {
    window.addEventListener("resize", () => {
      // trigger re-layout by updating angle (no-op value change)
      setRingAngle((a) => a);
    });
    return () => {};
  }, []);

  return (
    <div className="ring-wrap">
      <div
        ref={stageRef}
        className="ring-stage"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        {WORLDS.map((w, i) => (
          <figure key={w.id} className="ring-card" data-i={i}>
            <img
              src={IMG(w.id, "thumbs")}
              alt={`${w.name} — ${w.era}`}
              loading="lazy"
              decoding="async"
            />
            <figcaption className="rc-cap">
              <b>{w.name}</b>
              <span>{w.tag}</span>
            </figcaption>
            <div className="ring-card-glow" style={{ "--glow": w.accent } as React.CSSProperties} />
          </figure>
        ))}
      </div>
      <div className="ring-controls">
        <button className="btn btn-ghost" onClick={() => goToRing(ringIndex - 1)}>
          ←
        </button>
        <button
          className={`btn btn-ghost ${autoSpin ? "on" : ""}`}
          onClick={() => setAutoSpin((s) => !s)}
          aria-pressed={autoSpin}
        >
          {autoSpin ? "Stop spin" : "Auto-spin"}
        </button>
        <button className="btn btn-ghost" onClick={() => goToRing(ringIndex + 1)}>
          →
        </button>
      </div>
      <div className="ring-info">
        <span id="ring-name">{WORLDS[0].name}</span>
        <span id="ring-count">01 / {N}</span>
      </div>
    </div>
  );
}