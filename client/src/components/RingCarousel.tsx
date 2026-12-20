import { useCallback, useEffect, useRef, useState } from "react";
import { WORLDS, IMG } from "../data/worlds";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useInView } from "../hooks/useInView";

interface RingCarouselProps {
  onOpen: (index: number) => void;
}

const N = WORLDS.length;
const STEP = 360 / N;

function normalizeIndex(i: number): number {
  return ((i % N) + N) % N;
}

function radiusFor(width: number): number {
  return Math.min(620, Math.max(260, width * 0.4));
}

export default function RingCarousel({ onOpen }: RingCarouselProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const nameRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const indexRef = useRef(0);
  const angleRef = useRef(0);
  const targetRef = useRef(0);
  const radiusRef = useRef(400);
  const dragRef = useRef<{ x: number; moved: number } | null>(null);

  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const reduced = useReducedMotion();
  const [inViewRef, inView] = useInView<HTMLDivElement>({ threshold: 0.05 });
  const visibleRef = useRef(inView);

  useEffect(() => {
    visibleRef.current = inView;
  }, [inView]);

  const goTo = useCallback((i: number) => {
    const idx = normalizeIndex(i);
    indexRef.current = idx;
    setIndex(idx);
    const desired = -idx * STEP;
    let delta = desired - targetRef.current;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    targetRef.current += delta;
  }, []);

  // rAF loop writes card transforms directly to the DOM — no per-frame React state.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    radiusRef.current = radiusFor(stage.clientWidth || 800);

    const apply = (angle: number, current: number) => {
      const r = radiusRef.current;
      for (let i = 0; i < N; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const a = i * STEP + angle;
        const rad = (a * Math.PI) / 180;
        const z = Math.cos(rad) * r;
        card.style.transform = `translate(-50%, -50%) rotateY(${a}deg) translateZ(${r}px)`;
        card.style.opacity = String(
          z > 0 ? 1 : Math.max(0.1, Math.min(0.72, 0.72 + (z / r) * 0.55))
        );
        card.style.zIndex = String(200 + Math.round(z));
        const isFront = i === current;
        card.classList.toggle("front", isFront);
        card.style.setProperty("--ring-glow", isFront ? WORLDS[i].accent : "transparent");
      }
    };

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
      last = now;
      if (!dragRef.current) {
        const target = targetRef.current;
        const k = reduced ? 1 : 1 - Math.exp(-dt * 9);
        let angle = angleRef.current + (target - angleRef.current) * k;
        if (Math.abs(target - angle) < 0.01) angle = target;
        angleRef.current = angle;
        if (angle !== target) {
          const nearest = normalizeIndex(Math.round(-angle / STEP));
          if (nearest !== indexRef.current) {
            indexRef.current = nearest;
            setIndex(nearest);
          }
        }
      }
      if (visibleRef.current) apply(angleRef.current, indexRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            radiusRef.current = radiusFor(stage.clientWidth || 800);
          })
        : null;
    ro?.observe(stage);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [reduced]);

  // Keep caption + accent in sync with the current index.
  useEffect(() => {
    const w = WORLDS[index];
    if (nameRef.current) nameRef.current.textContent = w.name;
    if (countRef.current) {
      countRef.current.textContent = `${String(index + 1).padStart(2, "0")} / ${N}`;
    }
    wrapRef.current?.style.setProperty("--accent", w.accent);
  }, [index]);

  // Auto-spin.
  useEffect(() => {
    if (!auto) return;
    const id = window.setInterval(() => {
      goTo(indexRef.current + 1);
    }, 2800);
    return () => window.clearInterval(id);
  }, [auto, goTo]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragRef.current = { x: e.clientX, moved: 0 };
    setAuto(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture is best effort */
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    if (dx === 0) return;
    const next = angleRef.current + dx * 0.25;
    angleRef.current = next;
    targetRef.current = next;
    const nearest = normalizeIndex(Math.round(-next / STEP));
    if (nearest !== indexRef.current) {
      indexRef.current = nearest;
      setIndex(nearest);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.moved >= 8) {
      goTo(Math.round(-angleRef.current / STEP));
      return;
    }
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const card = hit?.closest?.(".ring-card") as HTMLElement | null;
    if (!card) {
      goTo(indexRef.current);
      return;
    }
    const i = Number(card.dataset.i);
    if (Number.isNaN(i)) {
      goTo(indexRef.current);
      return;
    }
    if (i === indexRef.current) onOpen(i);
    else goTo(i);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setAuto(false);
      goTo(indexRef.current - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setAuto(false);
      goTo(indexRef.current + 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(indexRef.current);
    } else if (e.key === "Home") {
      e.preventDefault();
      goTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      goTo(N - 1);
    }
  };

  return (
    <div ref={wrapRef} className="ring-wrap">
      <div
        ref={(el) => {
          stageRef.current = el;
          inViewRef.current = el;
        }}
        className="ring-stage"
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="3D ring of twelve gates. Use left and right arrows to rotate, Enter to open the front card."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={() => {
          if (dragRef.current) {
            dragRef.current = null;
            goTo(Math.round(-angleRef.current / STEP));
          }
        }}
        onKeyDown={onKeyDown}
      >
        {WORLDS.map((w, i) => (
          <figure
            key={w.id}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className={`ring-card${i === index ? " front" : ""}`}
            data-i={i}
            style={{ "--glow": w.accent } as React.CSSProperties}
          >
            <img
              src={IMG(w.id, "thumbs")}
              alt={`${w.name} — ${w.era}`}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            <figcaption className="rc-cap">
              <b>{w.name}</b>
              <span>{w.tag}</span>
            </figcaption>
            <div className="ring-card-glow" aria-hidden="true" />
          </figure>
        ))}
      </div>

      <div className="ring-controls">
        <button
          type="button"
          className="btn btn-ghost"
          aria-label="Previous card"
          onClick={() => {
            setAuto(false);
            goTo(indexRef.current - 1);
          }}
        >
          ←
        </button>
        <button
          type="button"
          className={`btn btn-soft${auto ? " on" : ""}`}
          aria-pressed={auto}
          onClick={() => setAuto((s) => !s)}
        >
          {auto ? "Stop spin" : "Auto-spin"}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          aria-label="Open front card"
          onClick={() => onOpen(indexRef.current)}
        >
          Open
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          aria-label="Next card"
          onClick={() => {
            setAuto(false);
            goTo(indexRef.current + 1);
          }}
        >
          →
        </button>
      </div>

      <div className="ring-info" aria-live="polite">
        <span ref={nameRef} className="ring-name">
          {WORLDS[0].name}
        </span>
        <span ref={countRef} className="ring-count">
          01 / {N}
        </span>
      </div>
    </div>
  );
}
