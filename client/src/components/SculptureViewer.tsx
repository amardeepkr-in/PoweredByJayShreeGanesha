import { useEffect, useRef } from "react";
import { WebGLRenderer } from "three/src/renderers/WebGLRenderer.js";
import { Scene } from "three/src/scenes/Scene.js";
import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera.js";
import { AmbientLight } from "three/src/lights/AmbientLight.js";
import { DirectionalLight } from "three/src/lights/DirectionalLight.js";
import { PointLight } from "three/src/lights/PointLight.js";
import { Mesh } from "three/src/objects/Mesh.js";
import { MeshStandardMaterial } from "three/src/materials/MeshStandardMaterial.js";
import { Color } from "three/src/math/Color.js";
import { Clock } from "three/src/core/Clock.js";
import { SRGBColorSpace } from "three/src/constants.js";
import { WORLDS } from "../data/worlds";
import { getGaneshaGeometry } from "./ganeshaModel";

interface SculptureViewerProps {
  worldIndex: number;
  onClose: () => void;
  motion: boolean;
}

/**
 * Full-screen 3D viewer for the sculpted Ganesha model: orbit by drag,
 * zoom by wheel, auto-rotate when motion is on. One shared geometry.
 */
export default function SculptureViewer({ worldIndex, onClose, motion }: SculptureViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; rotY: number; rotX: number } | null>(null);
  const rotRef = useRef({ rotY: 0.4, rotX: 0.1 });
  const zoomRef = useRef(13);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let rafId: number | null = null;

    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = SRGBColorSpace;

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
      color: new Color(WORLDS[worldIndex]?.accent ?? "#e8b04b"),
      metalness: 0.6,
      roughness: 0.28,
      emissive: new Color(WORLDS[worldIndex]?.accent ?? "#e8b04b").multiplyScalar(0.12),
    });
    const mesh = new Mesh(getGaneshaGeometry(), mat);
    scene.add(mesh);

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

    // drag to orbit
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
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current = Math.max(7, Math.min(24, zoomRef.current + e.deltaY * 0.01));
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") rotRef.current.rotY -= 0.25;
      if (e.key === "ArrowRight") rotRef.current.rotY += 0.25;
    };
    window.addEventListener("keydown", onKey);

    const clock = new Clock();
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (motion && !dragRef.current) rotRef.current.rotY += dt * 0.45;
      mesh.rotation.y = rotRef.current.rotY;
      mesh.rotation.x = rotRef.current.rotX;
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
      canvas.removeEventListener("wheel", onWheel);
      mat.dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [worldIndex, motion, onClose]);

  const w = WORLDS[worldIndex];

  return (
    <div className="sculpt-viewer" role="dialog" aria-modal="true" aria-label={`3D sculpture viewer: ${w?.name ?? "Ganesha"}`}>
      <div className="sculpt-head">
        <div>
          <p className="sculpt-era">{w?.era}</p>
          <h3>{w?.name}: the sculpture</h3>
        </div>
        <button type="button" className="sculpt-close" aria-label="Close viewer" onClick={onClose}>✕</button>
      </div>
      <canvas ref={canvasRef} className="sculpt-canvas" />
      <p className="sculpt-hint">Drag to orbit · scroll to zoom · ← → to rotate · Esc to close</p>
    </div>
  );
}
