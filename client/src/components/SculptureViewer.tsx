import { useEffect, useRef, useState } from "react";
import { WebGLRenderer } from "three/src/renderers/WebGLRenderer.js";
import { Scene } from "three/src/scenes/Scene.js";
import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera.js";
import { AmbientLight } from "three/src/lights/AmbientLight.js";
import { DirectionalLight } from "three/src/lights/DirectionalLight.js";
import { PointLight } from "three/src/lights/PointLight.js";
import { Mesh } from "three/src/objects/Mesh.js";
import { MeshStandardMaterial } from "three/src/materials/MeshStandardMaterial.js";
import { CylinderGeometry } from "three/src/geometries/CylinderGeometry.js";
import { LineSegments } from "three/src/objects/LineSegments.js";
import { LineBasicMaterial } from "three/src/materials/LineBasicMaterial.js";
import { BufferGeometry } from "three/src/core/BufferGeometry.js";
import { BufferAttribute } from "three/src/core/BufferAttribute.js";
import { Color } from "three/src/math/Color.js";
import { Clock } from "three/src/core/Clock.js";
import { ACESFilmicToneMapping, SRGBColorSpace } from "three/src/constants.js";
import { WORLDS } from "../data/worlds";
import { qualityCap } from "../hooks/useSettings";
import { getGaneshaGeometry } from "./ganeshaModel";
import { buildTesseractData, projectHyperEdges } from "./sculpture4D";

interface SculptureViewerProps {
  worldIndex: number;
  onClose: () => void;
  onStep?: (delta: number) => void;
  motion: boolean;
  quality?: "auto" | "high" | "medium" | "low";
}

/**
 * Full-screen 3D viewer for the sculpted Ganesha model: orbit by drag,
 * zoom by wheel, auto-rotate when motion is on. One shared geometry.
 */
export default function SculptureViewer({ worldIndex, onClose, onStep, motion, quality = "auto" }: SculptureViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; rotY: number; rotX: number } | null>(null);
  const pinchRef = useRef<number | null>(null);
  const rotRef = useRef({ rotY: 0.4, rotX: 0.1 });
  const zoomRef = useRef(13);
  const [wDeg, setWDeg] = useState(45);
  const wPhaseRef = useRef((45 * Math.PI) / 180);
  useEffect(() => {
    wPhaseRef.current = (wDeg * Math.PI) / 180;
  }, [wDeg]);

  // Lock page scroll while open; restore focus on close.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let rafId: number | null = null;

    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityCap(quality)));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new Scene();
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 3.6, zoomRef.current);
    camera.lookAt(0, 3.2, 0);

    scene.add(new AmbientLight(0x404050, 0.9));
    const key = new DirectionalLight(0xfff2dd, 2.2);
    key.position.set(6, 8, 6);
    scene.add(key);
    const rim = new PointLight(new Color(WORLDS[worldIndex]?.accent ?? "#ffd98a"), 30, 40, 1.6);
    rim.position.set(-5, 5, -4);
    scene.add(rim);
    const fill = new PointLight(0xffd98a, 12, 30, 2);
    fill.position.set(3, 1.5, 5);
    scene.add(fill);

    const mat = new MeshStandardMaterial({
      color: new Color(WORLDS[worldIndex]?.accent ?? "#d49b4b"),
      vertexColors: true, // carved patina from the shared geometry
      metalness: 0.42,
      roughness: 0.45,
      emissive: new Color(WORLDS[worldIndex]?.accent ?? "#d49b4b").multiplyScalar(0.06),
    });
    const mesh = new Mesh(getGaneshaGeometry(), mat);
    mesh.position.y = 0.15;
    scene.add(mesh);

    const plinthMat = new MeshStandardMaterial({
      color: 0x161412,
      metalness: 0.25,
      roughness: 0.65,
    });
    const plinth = new Mesh(new CylinderGeometry(2.7, 2.95, 0.36, 48), plinthMat);
    plinth.position.y = -0.18;
    scene.add(plinth);

    const tessData = buildTesseractData(1);
    const tessPos = new Float32Array(tessData.edges.length * 6);
    const tessGeo = new BufferGeometry();
    tessGeo.setAttribute("position", new BufferAttribute(tessPos, 3));
    const tessMat = new LineBasicMaterial({
      color: new Color(WORLDS[worldIndex]?.accent ?? "#d49b4b"),
      transparent: true,
      opacity: 0.4,
    });
    const tessLines = new LineSegments(tessGeo, tessMat);
    scene.add(tessLines);

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);

    // drag to orbit; two-finger pinch to zoom on touch
    const onDown = (e: PointerEvent) => {
      dragRef.current = { x: e.clientX, y: e.clientY, rotY: rotRef.current.rotY, rotX: rotRef.current.rotX };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      rotRef.current.rotY = d.rotY + (e.clientX - d.x) * 0.008;
      rotRef.current.rotX = Math.max(-0.9, Math.min(0.9, d.rotX + (e.clientY - d.y) * 0.006));
    };
    const onUp = () => { dragRef.current = null; };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinchRef.current !== null) {
        const scale = pinchRef.current / Math.max(1, dist);
        zoomRef.current = Math.max(7, Math.min(24, zoomRef.current * scale));
      }
      pinchRef.current = dist;
    };
    const onTouchEnd = () => { pinchRef.current = null; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current = Math.max(7, Math.min(24, zoomRef.current + e.deltaY * 0.01));
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd);
    canvas.addEventListener("touchcancel", onTouchEnd);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") rotRef.current.rotY -= 0.25;
      if (e.key === "ArrowRight") rotRef.current.rotY += 0.25;
      if (e.key === "+" || e.key === "=") zoomRef.current = Math.max(7, zoomRef.current - 1);
      if (e.key === "-" || e.key === "_") zoomRef.current = Math.min(24, zoomRef.current + 1);
    };
    window.addEventListener("keydown", onKey);

    const clock = new Clock();
    let elapsed = 0;
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (motion && !dragRef.current) {
        rotRef.current.rotY += dt * 0.45;
        elapsed += dt;
      }
      mesh.rotation.y = rotRef.current.rotY;
      mesh.rotation.x = rotRef.current.rotX;
      plinth.rotation.y = rotRef.current.rotY * 0.3;

      const wAngle = wPhaseRef.current + elapsed * 0.25;
      projectHyperEdges(tessData, tessPos, wAngle, wAngle * 0.6, wAngle * 0.3, rotRef.current.rotY * 0.4, 3.3, 3.6, 3.2);
      tessGeo.attributes.position.needsUpdate = true;
      tessLines.rotation.x = rotRef.current.rotX * 0.6;

      camera.position.z += (zoomRef.current - camera.position.z) * (1 - Math.exp(-dt * 8));
      camera.lookAt(0, 3.2, 0);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", onTouchEnd);
      canvas.removeEventListener("touchcancel", onTouchEnd);
      canvas.removeEventListener("wheel", onWheel);
      mat.dispose();
      plinth.geometry.dispose();
      plinthMat.dispose();
      tessGeo.dispose();
      tessMat.dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [worldIndex, motion, quality, onClose]);

  const w = WORLDS[worldIndex];

  return (
    <div
      className="sculpt-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`3D sculpture viewer: ${w?.name ?? "Ganesha"}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sculpt-head">
        <div>
          <p className="sculpt-era">{w?.era}</p>
          <h3>{w?.name}</h3>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {onStep && (
            <>
              <button type="button" className="btn-inline" aria-label="Previous world" onClick={() => onStep(-1)}>← Prev</button>
              <button type="button" className="btn-inline" aria-label="Next world" onClick={() => onStep(1)}>Next →</button>
            </>
          )}
          <button type="button" className="sculpt-close" aria-label="Close viewer" onClick={onClose} autoFocus>✕</button>
        </div>
      </div>
      <canvas ref={canvasRef} className="sculpt-canvas" />
      <div className="sculpt-footer">
        <label className="hero-w-control" style={{ maxWidth: 320 }}>
          <span>4D W-Axis</span>
          <input
            type="range"
            min={0}
            max={360}
            value={wDeg}
            onChange={(e) => setWDeg(Number(e.target.value))}
            aria-label="4D W-axis projection angle"
          />
          <code>{String(wDeg).padStart(3, "0")}°</code>
        </label>
        <p className="sculpt-hint">Drag to orbit · scroll or pinch to zoom · ← → rotate · + − zoom · Esc to close</p>
      </div>
    </div>
  );
}
