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
import { Clock } from "three/src/core/Clock.js";
import { ACESFilmicToneMapping, SRGBColorSpace } from "three/src/constants.js";
import { getGaneshaGeometry } from "./ganeshaModel";
import {
  buildOrthoplexData,
  buildTesseractData,
  projectHyperEdges,
} from "./sculpture4D";

interface HeroSculpture3DProps {
  motion?: boolean;
  onInspectSculpture?: () => void;
}

/**
 * Interactive 3D & 4D Hero Sculpture Stage:
 * - Cast-bronze procedural Ganesha on a stepped obsidian plinth
 * - Live 4D Tesseract + 16-cell Hyper-Mandala projected into 3D around the idol
 * - Pointer-drag 3D orbit + interactive W-axis 4D phase slider
 */
export default function HeroSculpture3D({
  motion = true,
  onInspectSculpture,
}: HeroSculpture3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [wDeg, setWDeg] = useState(42);
  const wPhaseRef = useRef((42 * Math.PI) / 180);
  const autoSpinRef = useRef(motion);
  const dragRef = useRef<{ x: number; y: number; rotY: number; rotX: number } | null>(null);
  const rotRef = useRef({ rotY: -0.35, rotX: 0.08 });

  useEffect(() => {
    autoSpinRef.current = motion;
  }, [motion]);

  useEffect(() => {
    wPhaseRef.current = (wDeg * Math.PI) / 180;
  }, [wDeg]);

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
    renderer.toneMappingExposure = 1.05;

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 3.8, 12.2);
    camera.lookAt(0, 3.1, 0);

    // Warm studio directional lighting — no neon/purple washes
    scene.add(new AmbientLight(0x2a2520, 1.1));
    const key = new DirectionalLight(0xffe9c7, 2.6);
    key.position.set(5, 9, 6);
    scene.add(key);

    const rim = new PointLight(0xd49b4b, 22, 30, 1.6);
    rim.position.set(-5.5, 5.5, -4);
    scene.add(rim);

    const fill = new PointLight(0xf3ece0, 8, 25, 2);
    fill.position.set(4, 1.5, 5);
    scene.add(fill);

    // Carved obsidian stepped plinth
    const plinthMat = new MeshStandardMaterial({
      color: 0x161412,
      metalness: 0.25,
      roughness: 0.65,
    });
    const plinthBase = new Mesh(new CylinderGeometry(2.9, 3.15, 0.42, 48), plinthMat);
    plinthBase.position.y = -0.22;
    scene.add(plinthBase);

    const plinthTop = new Mesh(new CylinderGeometry(2.45, 2.65, 0.24, 48), plinthMat);
    plinthTop.position.y = 0.08;
    scene.add(plinthTop);

    // Cast-bronze Ganesha sculpture
    const bronzeMat = new MeshStandardMaterial({
      color: 0xd49b4b,
      vertexColors: true, // carved patina baked into the geometry
      metalness: 0.5,
      roughness: 0.44,
      emissive: 0x261708,
      emissiveIntensity: 0.6,
    });
    const idol = new Mesh(getGaneshaGeometry(), bronzeMat);
    idol.position.y = 0.14;
    scene.add(idol);

    // 4D Tesseract outer cage
    const tessData = buildTesseractData(1);
    const tessPos = new Float32Array(tessData.edges.length * 6);
    const tessGeo = new BufferGeometry();
    tessGeo.setAttribute("position", new BufferAttribute(tessPos, 3));
    const tessMat = new LineBasicMaterial({
      color: 0xd49b4b,
      transparent: true,
      opacity: 0.45,
    });
    const tessLines = new LineSegments(tessGeo, tessMat);
    scene.add(tessLines);

    // 4D Orthoplex (16-cell) inner hyper-mandala
    const orthoData = buildOrthoplexData(1);
    const orthoPos = new Float32Array(orthoData.edges.length * 6);
    const orthoGeo = new BufferGeometry();
    orthoGeo.setAttribute("position", new BufferAttribute(orthoPos, 3));
    const orthoMat = new LineBasicMaterial({
      color: 0xf3ece0,
      transparent: true,
      opacity: 0.24,
    });
    const orthoLines = new LineSegments(orthoGeo, orthoMat);
    scene.add(orthoLines);

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || 520;
      const h = parent?.clientHeight || 520;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (canvas.parentElement) ro?.observe(canvas.parentElement);

    const onDown = (e: PointerEvent) => {
      dragRef.current = {
        x: e.clientX,
        y: e.clientY,
        rotY: rotRef.current.rotY,
        rotX: rotRef.current.rotX,
      };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      rotRef.current.rotY = d.rotY + (e.clientX - d.x) * 0.008;
      rotRef.current.rotX = Math.max(-0.45, Math.min(0.55, d.rotX + (e.clientY - d.y) * 0.005));
    };
    const onUp = () => {
      dragRef.current = null;
    };

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const clock = new Clock();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (autoSpinRef.current && !dragRef.current) {
        elapsed += dt;
        rotRef.current.rotY += dt * 0.18;
      }

      const wAngle = wPhaseRef.current + elapsed * 0.25;

      idol.rotation.y = rotRef.current.rotY;
      idol.rotation.x = rotRef.current.rotX;
      plinthBase.rotation.y = rotRef.current.rotY * 0.3;
      plinthTop.rotation.y = rotRef.current.rotY * 0.3;

      projectHyperEdges(
        tessData,
        tessPos,
        wAngle,
        wAngle * 0.65,
        wAngle * 0.35,
        rotRef.current.rotY * 0.4,
        3.3,
        3.5,
        3.3
      );
      tessGeo.attributes.position.needsUpdate = true;

      projectHyperEdges(
        orthoData,
        orthoPos,
        -wAngle * 0.8,
        wAngle * 0.5,
        wAngle * 0.7,
        -rotRef.current.rotY * 0.5,
        3.1,
        4.2,
        3.3
      );
      orthoGeo.attributes.position.needsUpdate = true;

      tessLines.rotation.x = rotRef.current.rotX * 0.6;
      orthoLines.rotation.x = rotRef.current.rotX * 0.6;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      plinthBase.geometry.dispose();
      plinthTop.geometry.dispose();
      plinthMat.dispose();
      bronzeMat.dispose();
      tessGeo.dispose();
      tessMat.dispose();
      orthoGeo.dispose();
      orthoMat.dispose();
      renderer.dispose();
    };
  }, []);

  if (!webglOk) {
    return (
      <div className="hero-stage-fallback">
        <img src="/assets/img/ganesh-00.webp" alt="Ganesha in The Cosmic Temple" />
      </div>
    );
  }

  return (
    <div className="hero-stage">
      <div className="hero-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="hero-canvas"
          aria-label="Interactive 3D bronze Ganesha sculpture inside a 4D tesseract mandala"
        />
        <span className="hero-stage-meta">4D · XW {wDeg}°</span>
      </div>
      <div className="hero-stage-bar">
        <label className="hero-w-control">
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
        {onInspectSculpture && (
          <button
            type="button"
            className="btn-inline"
            onClick={onInspectSculpture}
          >
            Inspect 3D Idol
          </button>
        )}
      </div>
    </div>
  );
}
