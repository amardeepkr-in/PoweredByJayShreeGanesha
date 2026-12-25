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
import { getGaneshaGeometry, WORLD_SCULPT_MATERIALS } from "./ganeshaModel";
import { buildOrthoplexData, buildTesseractData, projectHyperEdges } from "./sculpture4D";

export interface SculptureStage3DProps {
  worldIndex: number;
  /** Target yaw angle in radians (0 = front, Math.PI = back, etc.). */
  targetYaw?: number;
  /** Target pitch angle in radians. */
  targetPitch?: number;
  /** Target camera distance. */
  targetZoom?: number;
  /** Target lookAt Y height (3.2 = full figure, 5.5 = crown, 1.2 = Mushika/lotus). */
  targetLookY?: number;
  /** Optional 4D W-axis phase override in radians. */
  wPhase?: number;
  /** Allow pointer drag to orbit freely. */
  interactive?: boolean;
  /** Subtle idle drift when motion is enabled. */
  motion?: boolean;
  /** Optional click handler (fires when not dragged). */
  onClick?: () => void;
  ariaLabel?: string;
}

/**
 * Reusable 3D & 4D Sculptural Stage used by FilmPlayer and SidesExplorer.
 * Smoothly interpolates camera yaw, pitch, zoom, lookY, and physical world material
 * so every view is a real 3D sculpture inside a 4D hyper-mandala, never a flat image.
 */
export default function SculptureStage3D({
  worldIndex,
  targetYaw = 0,
  targetPitch = 0.12,
  targetZoom = 12.4,
  targetLookY = 3.4,
  wPhase,
  interactive = false,
  motion = true,
  onClick,
  ariaLabel = "3D Ganesha sculpture",
}: SculptureStage3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglOk, setWebglOk] = useState(true);

  const targetRef = useRef({
    yaw: targetYaw,
    pitch: targetPitch,
    zoom: targetZoom,
    lookY: targetLookY,
    wPhase,
    worldIndex,
    motion,
  });

  useEffect(() => {
    targetRef.current = {
      yaw: targetYaw,
      pitch: targetPitch,
      zoom: targetZoom,
      lookY: targetLookY,
      wPhase,
      worldIndex,
      motion,
    };
  }, [targetYaw, targetPitch, targetZoom, targetLookY, wPhase, worldIndex, motion]);

  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: number } | null>(null);
  const userOffsetRef = useRef({ yaw: 0, pitch: 0 });
  const clickRef = useRef(onClick);
  useEffect(() => {
    clickRef.current = onClick;
  }, [onClick]);

  // Reset manual drag offset whenever explicit targetYaw/world changes
  useEffect(() => {
    userOffsetRef.current = { yaw: 0, pitch: 0 };
  }, [targetYaw, worldIndex]);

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
    const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 100);

    scene.add(new AmbientLight(0x2e2924, 1.15));
    const key = new DirectionalLight(0xfff0d4, 2.5);
    key.position.set(5, 9, 7);
    scene.add(key);

    const rim = new PointLight(0xd49b4b, 26, 36, 1.5);
    rim.position.set(-5.5, 5.8, -4.5);
    scene.add(rim);

    const fill = new PointLight(0xf3ece0, 9, 26, 2);
    fill.position.set(4.5, 1.5, 5.5);
    scene.add(fill);

    const plinthMat = new MeshStandardMaterial({
      color: 0x161412,
      metalness: 0.25,
      roughness: 0.65,
    });
    const plinth = new Mesh(new CylinderGeometry(2.85, 3.1, 0.34, 48), plinthMat);
    plinth.position.y = -0.17;
    scene.add(plinth);

    const initSpec = WORLD_SCULPT_MATERIALS[0];
    const idolMat = new MeshStandardMaterial({
      color: new Color(initSpec.color),
      metalness: initSpec.metalness,
      roughness: initSpec.roughness,
      emissive: new Color(initSpec.emissive),
      emissiveIntensity: initSpec.emissiveIntensity,
    });
    const idol = new Mesh(getGaneshaGeometry(), idolMat);
    scene.add(idol);

    const tessData = buildTesseractData(1);
    const tessPos = new Float32Array(tessData.edges.length * 6);
    const tessGeo = new BufferGeometry();
    tessGeo.setAttribute("position", new BufferAttribute(tessPos, 3));
    const tessMat = new LineBasicMaterial({ color: 0xd49b4b, transparent: true, opacity: 0.38 });
    const tessLines = new LineSegments(tessGeo, tessMat);
    scene.add(tessLines);

    const orthoData = buildOrthoplexData(1);
    const orthoPos = new Float32Array(orthoData.edges.length * 6);
    const orthoGeo = new BufferGeometry();
    orthoGeo.setAttribute("position", new BufferAttribute(orthoPos, 3));
    const orthoMat = new LineBasicMaterial({ color: 0xefe9de, transparent: true, opacity: 0.18 });
    const orthoLines = new LineSegments(orthoGeo, orthoMat);
    scene.add(orthoLines);

    const resize = () => {
      const p = canvas.parentElement;
      const w = p?.clientWidth || 640;
      const h = p?.clientHeight || 360;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (canvas.parentElement) ro?.observe(canvas.parentElement);

    const onDown = (e: PointerEvent) => {
      if (!interactive) return;
      dragRef.current = {
        x: e.clientX,
        y: e.clientY,
        yaw: userOffsetRef.current.yaw,
        pitch: userOffsetRef.current.pitch,
        moved: 0,
      };
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      d.moved = Math.max(d.moved, Math.hypot(dx, dy));
      userOffsetRef.current.yaw = d.yaw - dx * 0.008;
      userOffsetRef.current.pitch = Math.max(-0.35, Math.min(0.65, d.pitch + dy * 0.005));
    };
    const onUp = () => {
      const d = dragRef.current;
      dragRef.current = null;
      if (d && d.moved < 5) clickRef.current?.();
    };

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const state = {
      yaw: targetRef.current.yaw,
      pitch: targetRef.current.pitch,
      zoom: targetRef.current.zoom,
      lookY: targetRef.current.lookY,
    };
    const targetColor = new Color();
    const targetEmissive = new Color();
    const targetRim = new Color();
    const clock = new Clock();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = targetRef.current;
      if (t.motion) elapsed += dt;

      const k = 1 - Math.exp(-dt * 6.5);
      const goalYaw = t.yaw + userOffsetRef.current.yaw;
      const goalPitch = Math.max(-0.35, Math.min(0.75, t.pitch + userOffsetRef.current.pitch));
      state.yaw += (goalYaw - state.yaw) * k;
      state.pitch += (goalPitch - state.pitch) * k;
      state.zoom += (t.zoom - state.zoom) * k;
      state.lookY += (t.lookY - state.lookY) * k;

      const wIdx = ((t.worldIndex % WORLDS.length) + WORLDS.length) % WORLDS.length;
      const spec = WORLD_SCULPT_MATERIALS[wIdx] ?? WORLD_SCULPT_MATERIALS[0];
      const accentHex = WORLDS[wIdx]?.accent ?? "#d49b4b";

      targetColor.set(spec.color);
      targetEmissive.set(spec.emissive);
      targetRim.set(accentHex);
      idolMat.color.lerp(targetColor, k);
      idolMat.emissive.lerp(targetEmissive, k);
      idolMat.metalness += (spec.metalness - idolMat.metalness) * k;
      idolMat.roughness += (spec.roughness - idolMat.roughness) * k;
      idolMat.emissiveIntensity += (spec.emissiveIntensity - idolMat.emissiveIntensity) * k;
      rim.color.lerp(targetRim, k);
      tessMat.color.lerp(targetRim, k);

      const camX = Math.sin(state.yaw) * Math.cos(state.pitch) * state.zoom;
      const camY = state.lookY + Math.sin(state.pitch) * state.zoom;
      const camZ = Math.cos(state.yaw) * Math.cos(state.pitch) * state.zoom;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(0, state.lookY, 0);

      const wAngle = (t.wPhase ?? 0.65) + elapsed * 0.22;
      projectHyperEdges(tessData, tessPos, wAngle, wAngle * 0.6, wAngle * 0.35, state.yaw * 0.2, 3.3, 3.8, 3.4);
      tessGeo.attributes.position.needsUpdate = true;

      projectHyperEdges(orthoData, orthoPos, -wAngle * 0.75, wAngle * 0.5, wAngle * 0.7, -state.yaw * 0.25, 3.1, 4.4, 3.4);
      orthoGeo.attributes.position.needsUpdate = true;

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
      plinth.geometry.dispose();
      plinthMat.dispose();
      idolMat.dispose();
      tessGeo.dispose();
      tessMat.dispose();
      orthoGeo.dispose();
      orthoMat.dispose();
      renderer.dispose();
    };
  }, [interactive]);

  if (!webglOk) {
    return (
      <div className="stage-3d-fallback" role="img" aria-label={ariaLabel}>
        <p>{WORLDS[worldIndex]?.name ?? "Sculpture"} — 3D WebGL unavailable</p>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`stage-3d-canvas${interactive ? " interactive" : ""}`}
      aria-label={ariaLabel}
    />
  );
}
