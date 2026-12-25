import { useCallback, useEffect, useRef, useState } from "react";
import { WebGLRenderer } from "three/src/renderers/WebGLRenderer.js";
import { Scene } from "three/src/scenes/Scene.js";
import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera.js";
import { AmbientLight } from "three/src/lights/AmbientLight.js";
import { DirectionalLight } from "three/src/lights/DirectionalLight.js";
import { PointLight } from "three/src/lights/PointLight.js";
import { Group } from "three/src/objects/Group.js";
import { Mesh } from "three/src/objects/Mesh.js";
import { MeshStandardMaterial } from "three/src/materials/MeshStandardMaterial.js";
import { CylinderGeometry } from "three/src/geometries/CylinderGeometry.js";
import { TorusGeometry } from "three/src/geometries/TorusGeometry.js";
import { Color } from "three/src/math/Color.js";
import { Clock } from "three/src/core/Clock.js";
import { ACESFilmicToneMapping, SRGBColorSpace } from "three/src/constants.js";
import { WORLDS } from "../data/worlds";
import { getGaneshaGeometry, WORLD_SCULPT_MATERIALS } from "./ganeshaModel";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { useInView } from "../hooks/useInView";

interface RingCarouselProps {
  onOpen: (index: number) => void;
}

const N = WORLDS.length;
const STEP_RAD = (Math.PI * 2) / N;
const RING_RADIUS = 13.5;

function normalizeIndex(i: number): number {
  return ((i % N) + N) % N;
}

/**
 * Pure 3D Sculptural Ring Carousel: twelve procedural Ganesha idols in distinct
 * physical finishes arranged on a rotating 3D ring of obsidian pedestals.
 */
export default function RingCarousel({ onOpen }: RingCarouselProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const indexRef = useRef(0);
  const angleRef = useRef(0);
  const targetRef = useRef(0);
  const dragRef = useRef<{ x: number; startAngle: number; moved: number } | null>(null);

  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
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
    const desired = -idx * STEP_RAD;
    let delta = desired - targetRef.current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    targetRef.current += delta;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let rafId = 0;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => {
        if (!disposed) setWebglOk(false);
      });
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 120);
    camera.position.set(0, 4.8, RING_RADIUS + 11.5);
    camera.lookAt(0, 2.8, RING_RADIUS - 2);

    scene.add(new AmbientLight(0x2a2520, 1.15));
    const key = new DirectionalLight(0xfff0d4, 2.4);
    key.position.set(6, 12, 18);
    scene.add(key);

    const frontRim = new PointLight(0xd49b4b, 32, 34, 1.4);
    frontRim.position.set(-4, 6, RING_RADIUS + 5);
    scene.add(frontRim);

    const ringGroup = new Group();
    scene.add(ringGroup);

    const geo = getGaneshaGeometry();
    const plinthGeo = new CylinderGeometry(2.1, 2.35, 0.35, 32);
    const haloGeo = new TorusGeometry(2.55, 0.04, 8, 48);
    const plinthMat = new MeshStandardMaterial({ color: 0x161412, metalness: 0.25, roughness: 0.65 });

    const idolMats: MeshStandardMaterial[] = [];
    const haloMats: MeshStandardMaterial[] = [];
    const idols: Mesh[] = [];

    for (let i = 0; i < N; i++) {
      const a = i * STEP_RAD;
      const spec = WORLD_SCULPT_MATERIALS[i] ?? WORLD_SCULPT_MATERIALS[0];
      const mat = new MeshStandardMaterial({
        color: new Color(spec.color),
        metalness: spec.metalness,
        roughness: spec.roughness,
        emissive: new Color(spec.emissive),
        emissiveIntensity: spec.emissiveIntensity,
      });
      idolMats.push(mat);

      const hMat = new MeshStandardMaterial({
        color: new Color(WORLDS[i].accent),
        metalness: 0.5,
        roughness: 0.35,
        transparent: true,
        opacity: 0.4,
      });
      haloMats.push(hMat);

      const slot = new Group();
      slot.position.set(Math.sin(a) * RING_RADIUS, 0, Math.cos(a) * RING_RADIUS);
      slot.rotation.y = a;

      const plinth = new Mesh(plinthGeo, plinthMat);
      plinth.position.y = -0.18;
      slot.add(plinth);

      const idol = new Mesh(geo, mat);
      idol.scale.setScalar(0.68);
      slot.add(idol);
      idols.push(idol);

      const halo = new Mesh(haloGeo, hMat);
      halo.position.set(0, 2.9, -0.4);
      slot.add(halo);

      ringGroup.add(slot);
    }

    const resize = () => {
      const p = canvas.parentElement;
      const w = p?.clientWidth || 800;
      const h = p?.clientHeight || 480;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (canvas.parentElement) ro?.observe(canvas.parentElement);

    const onDown = (e: PointerEvent) => {
      dragRef.current = { x: e.clientX, startAngle: angleRef.current, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      d.moved = Math.max(d.moved, Math.abs(dx));
      const nextAngle = d.startAngle + dx * 0.0045;
      angleRef.current = nextAngle;
      targetRef.current = nextAngle;
      const nearest = normalizeIndex(Math.round(-nextAngle / STEP_RAD));
      if (nearest !== indexRef.current) {
        indexRef.current = nearest;
        setIndex(nearest);
      }
    };
    const onUp = () => {
      const d = dragRef.current;
      dragRef.current = null;
      if (!d) return;
      if (d.moved < 6) {
        onOpen(indexRef.current);
      } else {
        const nearest = normalizeIndex(Math.round(-angleRef.current / STEP_RAD));
        goTo(nearest);
      }
    };

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const clock = new Clock();
    const targetAccent = new Color();

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      if (!dragRef.current) {
        const k = reduced ? 1 : 1 - Math.exp(-dt * 7.5);
        angleRef.current += (targetRef.current - angleRef.current) * k;
      }

      ringGroup.rotation.y = angleRef.current;

      const cur = indexRef.current;
      targetAccent.set(WORLDS[cur]?.accent ?? "#d49b4b");
      frontRim.color.lerp(targetAccent, 0.1);

      for (let i = 0; i < N; i++) {
        if (!reduced && visibleRef.current) {
          idols[i].rotation.y += dt * (i === cur ? 0.35 : 0.1);
        }
        haloMats[i].opacity = i === cur ? 0.75 : 0.22;
      }

      if (visibleRef.current) {
        renderer.render(scene, camera);
      }
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      plinthGeo.dispose();
      haloGeo.dispose();
      plinthMat.dispose();
      idolMats.forEach((m) => m.dispose());
      haloMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [goTo, onOpen, reduced]);

  // Auto-spin timer
  useEffect(() => {
    if (!auto || reduced || !inView) return;
    const id = window.setInterval(() => {
      goTo(indexRef.current + 1);
    }, 3200);
    return () => window.clearInterval(id);
  }, [auto, reduced, inView, goTo]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(index - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(index + 1);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpen(index);
      }
    },
    [goTo, index, onOpen]
  );

  const w = WORLDS[index];
  const matName = WORLD_SCULPT_MATERIALS[index]?.name ?? "Cast Bronze";

  return (
    <div
      ref={inViewRef}
      className="ring-wrap"
      tabIndex={0}
      role="region"
      aria-roledescription="3D sculpture ring"
      aria-label={`3D Sculpture Ring: ${w.name}. Use left and right arrow keys to rotate, Enter to inspect.`}
      onKeyDown={onKeyDown}
    >
      <div className="ring-stage ring-stage-3d">
        {webglOk ? (
          <canvas
            ref={canvasRef}
            className="stage-3d-canvas interactive"
            aria-label={`3D ring of twelve sculpted Ganesha idols — ${w.name} in front`}
          />
        ) : (
          <div className="stage-3d-fallback">
            <p>{w.name} — {matName}</p>
          </div>
        )}
      </div>

      <div className="ring-hud">
        <div className="ring-info">
          <span className="ring-count">
            {String(index + 1).padStart(2, "0")} / {N} · {matName}
          </span>
          <strong className="ring-name">{w.name}</strong>
          <span className="ring-era">{w.era}</span>
        </div>

        <div className="ring-controls">
          <button
            type="button"
            className="btn btn-ghost"
            aria-label="Previous sculpture"
            onClick={() => goTo(index - 1)}
          >
            ←
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpen(index)}
          >
            Inspect 3D
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            aria-label="Next sculpture"
            onClick={() => goTo(index + 1)}
          >
            →
          </button>
          <button
            type="button"
            className={`btn btn-soft${auto ? " on" : ""}`}
            aria-pressed={auto}
            onClick={() => setAuto((v) => !v)}
          >
            {auto ? "Spinning" : "Auto-spin"}
          </button>
        </div>
      </div>

      <div className="ring-dots" role="tablist" aria-label="Choose a sculpture">
        {WORLDS.map((world, i) => (
          <button
            key={world.id}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`${world.name} (${matName})`}
            className={`ring-dot${i === index ? " active" : ""}`}
            style={{ "--dot": world.accent } as React.CSSProperties}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
    </div>
  );
}
