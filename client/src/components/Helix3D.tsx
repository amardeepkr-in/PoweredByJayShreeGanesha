import { useEffect, useRef } from "react";
import { WebGLRenderer } from "three/src/renderers/WebGLRenderer.js";
import { Scene } from "three/src/scenes/Scene.js";
import { FogExp2 } from "three/src/scenes/FogExp2.js";
import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera.js";
import { AmbientLight } from "three/src/lights/AmbientLight.js";
import { DirectionalLight } from "three/src/lights/DirectionalLight.js";
import { PointLight } from "three/src/lights/PointLight.js";
import { Mesh } from "three/src/objects/Mesh.js";
import { Points } from "three/src/objects/Points.js";
import { MeshBasicMaterial } from "three/src/materials/MeshBasicMaterial.js";
import { PointsMaterial } from "three/src/materials/PointsMaterial.js";
import { PlaneGeometry } from "three/src/geometries/PlaneGeometry.js";
import { Shape } from "three/src/extras/core/Shape.js";
import { ExtrudeGeometry } from "three/src/geometries/ExtrudeGeometry.js";
import { MeshStandardMaterial } from "three/src/materials/MeshStandardMaterial.js";
import { InstancedMesh } from "three/src/objects/InstancedMesh.js";
import { Object3D } from "three/src/core/Object3D.js";
import { Raycaster } from "three/src/core/Raycaster.js";
import { Vector2 } from "three/src/math/Vector2.js";
import { getGaneshaGeometry } from "./ganeshaModel";
import { RingGeometry } from "three/src/geometries/RingGeometry.js";
import { CylinderGeometry } from "three/src/geometries/CylinderGeometry.js";
import { BufferGeometry } from "three/src/core/BufferGeometry.js";
import { BufferAttribute } from "three/src/core/BufferAttribute.js";
import { Clock } from "three/src/core/Clock.js";
import { TextureLoader } from "three/src/loaders/TextureLoader.js";
import { MathUtils } from "three/src/math/MathUtils.js";
import { Vector3 } from "three/src/math/Vector3.js";
import { Color } from "three/src/math/Color.js";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  DoubleSide,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from "three/src/constants.js";
import type { Texture } from "three/src/textures/Texture.js";
import { WORLDS, IMG } from "../data/worlds";

interface Helix3DProps {
  onWorldChange?: (index: number) => void;
  /** Called when WebGL cannot start, so the caller can show a static fallback. */
  onFailure?: () => void;
  /** Live settings. Read every frame; changes apply without remounting. */
  settings?: {
    motion: boolean;
    bloom: boolean;
    particles?: boolean;
    quality: "auto" | "high" | "medium" | "low";
  };
  /** Fired when a sculpture is clicked (raycast against the InstancedMesh). */
  onSculptureClick?: (worldIndex: number) => void;
}

const SETTINGS_DEFAULTS = { motion: true, bloom: true, particles: true, quality: "auto" as const };

function roundedRectShape(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

const CONFIG = {
  TURNS: 3,
  RADIUS: 7.2,
  DROP: 7.5,
  PLANE_W: 12.8,
  PLANE_H: 7.2,
  FOV: 55,
  NEAR: 0.1,
  FAR: 400,
  HELIX_OFFSET: 10.5,
  HERO_ORBIT_RADIUS: 25.5,
  HERO_HEIGHT: 6,
  MAX_PIXEL_RATIO: 2,
};

const BG = 0x0f0e0d;

const QUALITY_CAP = {
  high: 2,
  medium: 1.5,
  low: 1,
  auto: 2,
} as const;

function capFor(quality: string): number {
  return QUALITY_CAP[quality as keyof typeof QUALITY_CAP] ?? 2;
}

function glowScale(bloom: boolean): number {
  return bloom ? 1 : 0.35;
}

export default function Helix3D({ onWorldChange, onFailure, settings, onSculptureClick }: Helix3DProps) {
  const sculptClickRef = useRef(onSculptureClick);
  useEffect(() => {
    sculptClickRef.current = onSculptureClick;
  }, [onSculptureClick]);
  const settingsRef = useRef(settings ?? SETTINGS_DEFAULTS);
  useEffect(() => {
    settingsRef.current = settings ?? SETTINGS_DEFAULTS;
  }, [settings]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    let rafId: number | null = null;
    let renderer: WebGLRenderer | null = null;
    const N = WORLDS.length;
    const STEP = (Math.PI * 2 * CONFIG.TURNS) / (N - 1);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const width = canvas.clientWidth || container.clientWidth || 1;
    const height = canvas.clientHeight || container.clientHeight || 1;

    const scene = new Scene();
    scene.background = new Color(BG);
    scene.fog = new FogExp2(BG, 0.011);

    const camera = new PerspectiveCamera(CONFIG.FOV, width / height, CONFIG.NEAR, CONFIG.FAR);

    try {
      renderer = new WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch (error) {
      console.warn("WebGL unavailable, using static fallback:", error);
      renderer = null;
      onFailure?.();
      return;
    }

    const r = renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, capFor(settingsRef.current.quality)));
    r.setSize(width, height, false);
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;

    scene.add(new AmbientLight(0x404040, 0.6));
    const dir = new DirectionalLight(0xffffff, 0.8);
    dir.position.set(10, 10, 10);
    scene.add(dir);

    const planes: Mesh[] = [];
    const frames: Mesh[] = [];
    const sculptureOpacities = new Array<number>(N).fill(0);
    const halos: Mesh[] = [];
    let sculptures: InstancedMesh | null = null;
    const worldLights: PointLight[] = [];
    const textures: (Texture | null)[] = new Array(N).fill(null);
    const geometrySet = new Set<BufferGeometry>();
    const materialSet = new Set<MeshBasicMaterial | PointsMaterial | MeshStandardMaterial>();

    // One shared beveled 3D frame geometry for all twelve worlds — never duplicated.
    const FW = CONFIG.PLANE_W + 0.68;
    const FH = CONFIG.PLANE_H + 0.68;
    const frameGeo = new ExtrudeGeometry(roundedRectShape(FW, FH, 0.67), {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.11,
      bevelSegments: 3,
      curveSegments: 8,
    });
    geometrySet.add(frameGeo);

    const sculptureXforms: { pos: Vector3; rotY: number; accent: Color }[] = [];

    const frameBaseMat = new MeshBasicMaterial({
      color: 0xffd98a,
      transparent: true,
      opacity: 0,
      side: DoubleSide,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    materialSet.add(frameBaseMat);

    WORLDS.forEach((w, i) => {
      const a = -i * STEP;
      const x = Math.cos(a) * CONFIG.RADIUS;
      const z = Math.sin(a) * CONFIG.RADIUS;
      const y = -i * CONFIG.DROP;

      const planeGeo = new PlaneGeometry(CONFIG.PLANE_W, CONFIG.PLANE_H);
      const planeMat = new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
        fog: true,
      });
      geometrySet.add(planeGeo);
      materialSet.add(planeMat);

      const mesh = new Mesh(planeGeo, planeMat);
      mesh.position.set(x, y, z);
      mesh.lookAt(x * 2, y, z * 2);
      mesh.userData = { worldIndex: i, accent: w.accent };
      scene.add(mesh);
      planes.push(mesh);

      // beveled 3D frame slab behind each world, tinted to the world accent
      const frame = new Mesh(frameGeo, frameBaseMat.clone());
      (frame.material as MeshBasicMaterial).color.set(w.accent);
      materialSet.add(frame.material as MeshBasicMaterial);
      frame.position.copy(mesh.position);
      frame.quaternion.copy(mesh.quaternion);
      frame.translateZ(-0.24);
      frame.userData = { worldIndex: i };
      scene.add(frame);
      frames.push(frame);

      // sculpture placement: a lotus pedestal just outside the frame,
      // facing the helix axis so the camera meets it head-on.
      sculptureXforms.push({
        pos: new Vector3(Math.cos(a) * (CONFIG.RADIUS + 2.2), y - CONFIG.PLANE_H / 2 - 1.3, Math.sin(a) * (CONFIG.RADIUS + 2.2)),
        rotY: -a + Math.PI / 2,
        accent: new Color(w.accent),
      });

      const haloGeo = new RingGeometry(5.4, 5.5, 96);
      const haloMat = new MeshBasicMaterial({
        color: new Color(w.accent),
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
        blending: AdditiveBlending,
      });
      geometrySet.add(haloGeo);
      materialSet.add(haloMat);
      const halo = new Mesh(haloGeo, haloMat);
      halo.position.copy(mesh.position);
      halo.quaternion.copy(mesh.quaternion);
      halo.translateZ(-0.06);
      halo.userData = { worldIndex: i };
      scene.add(halo);
      halos.push(halo);

      const pl = new PointLight(w.accent, 0, 25, 2);
      pl.position.set(x, y, z);
      pl.userData = { worldIndex: i };
      scene.add(pl);
      worldLights.push(pl);
    });

    // One InstancedMesh = one draw call for all twelve sculptures,
    // one shared geometry, per-instance accent colors. Never duplicated.
    const ganeshaGeo = getGaneshaGeometry();
    geometrySet.add(ganeshaGeo);
    const ganeshaMat = new MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true, // carved patina baked into the geometry
      metalness: 0.35,
      roughness: 0.52,
      emissive: 0x1a1030,
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0,
    });
    materialSet.add(ganeshaMat);
    sculptures = new InstancedMesh(ganeshaGeo, ganeshaMat, N);
    sculptures.frustumCulled = false;
    const dummy = new Object3D();
    sculptureXforms.forEach((xf, i) => {
      dummy.position.copy(xf.pos);
      dummy.rotation.set(0, xf.rotY, 0);
      dummy.scale.setScalar(0.5);
      dummy.updateMatrix();
      sculptures!.setMatrixAt(i, dummy.matrix);
      sculptures!.setColorAt(i, xf.accent);
    });
    sculptures.instanceMatrix.needsUpdate = true;
    if (sculptures.instanceColor) sculptures.instanceColor.needsUpdate = true;
    scene.add(sculptures);

    // click a sculpture -> open the 3D viewer for that world
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const onCanvasClick = (e: MouseEvent) => {
      if (!sculptClickRef.current || !sculptures || !sculptures.visible) return;
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(sculptures, false);
      if (hits.length && hits[0].instanceId !== undefined) {
        sculptClickRef.current(hits[0].instanceId);
      }
    };
    canvas.addEventListener("click", onCanvasClick);

    const axisGeo = new CylinderGeometry(0.035, 0.035, CONFIG.DROP * (N - 1) + 30, 8, 1, true);
    const axisMat = new MeshBasicMaterial({
      color: 0xffd98a,
      transparent: true,
      opacity: 0.28,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    geometrySet.add(axisGeo);
    materialSet.add(axisMat);
    const axis = new Mesh(axisGeo, axisMat);
    axis.position.y = -(CONFIG.DROP * (N - 1)) / 2 + 8;
    scene.add(axis);

    function makeMotes(
      count: number,
      radius: number,
      size: number,
      colorA: number,
      colorB: number,
      yBase: number
    ): Points {
      const geo = new BufferGeometry();
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const cA = new Color(colorA);
      const cB = new Color(colorB);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const rr = radius * (0.82 + Math.random() * 0.36);
        const y = yBase - Math.random() * CONFIG.DROP * (N - 1);
        pos[i * 3] = Math.cos(a) * rr;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = Math.sin(a) * rr;
        const c = cA.clone().lerp(cB, Math.random());
        const b = 0.4 + Math.random() * 0.6;
        col[i * 3] = c.r * b;
        col[i * 3 + 1] = c.g * b;
        col[i * 3 + 2] = c.b * b;
      }
      geo.setAttribute("position", new BufferAttribute(pos, 3));
      geo.setAttribute("color", new BufferAttribute(col, 3));
      const mat = new PointsMaterial({
        size,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      });
      geometrySet.add(geo);
      materialSet.add(mat);
      return new Points(geo, mat);
    }

    const motesA = makeMotes(1400, CONFIG.RADIUS + 3.2, 0.14, 0xffd98a, 0xff5e3a, 6);
    const motesB = makeMotes(900, CONFIG.RADIUS + 8.5, 0.1, 0x2ec4a6, 0x8a7cff, 6);
    scene.add(motesA, motesB);

    let texturesLoaded = false;
    const loader = new TextureLoader();
    WORLDS.forEach((w, i) => {
      loader.load(
        IMG(w.id, "img"),
        (tex) => {
          if (disposed) {
            tex.dispose();
            return;
          }
          tex.colorSpace = SRGBColorSpace;
          tex.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy() || 4);
          tex.minFilter = LinearMipmapLinearFilter;
          tex.generateMipmaps = true;
          textures[i] = tex;
          texturesLoaded = true;
        },
        undefined,
        () => {
          textures[i] = null;
        }
      );
    });

    // Pointer parallax.
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Cached journey measurement: recomputed on resize/layout changes, not per frame.
    const journeyEl = document.getElementById("journey");
    const metrics = { top: 0, range: 1, limit: 1 };
    const measure = () => {
      if (!journeyEl) {
        metrics.top = 0;
        metrics.range = 1;
      } else {
        metrics.top = journeyEl.offsetTop;
        metrics.range = Math.max(1, journeyEl.offsetHeight - window.innerHeight);
      }
      metrics.limit = metrics.top + metrics.range;
    };
    measure();
    window.addEventListener("resize", measure);
    let layoutObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      layoutObserver = new ResizeObserver(measure);
      if (journeyEl) layoutObserver.observe(journeyEl);
      layoutObserver.observe(document.body);
    }
    window.addEventListener("load", measure);

    // Pause rendering while off-screen.
    let visible = true;
    let onScreenObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      onScreenObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) visible = entry.isIntersecting;
        },
        { rootMargin: "120px 0px" }
      );
      onScreenObserver.observe(container);
    }

    const clock = new Clock();
    let currentIndex = -1;
    const posA = new Vector3();
    const posB = new Vector3();
    const lookTarget = new Vector3();

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      if (!visible) {
        clock.getDelta();
        return;
      }

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const scrollY = window.scrollY;
      const p = MathUtils.clamp((scrollY - metrics.top) / metrics.range, 0, 1);
      const inJourney = scrollY >= metrics.top - window.innerHeight * 0.5;

      const totalAngle = Math.PI * 2 * CONFIG.TURNS;
      const targetAngle = p * totalAngle;
      const targetY = p * CONFIG.DROP * (N - 1);

      const camAngle = -targetAngle;
      const camR = CONFIG.RADIUS + CONFIG.HELIX_OFFSET;
      const camX = Math.cos(camAngle) * camR;
      const camZ = Math.sin(camAngle) * camR;
      const camY = -targetY + 2.2;

      const still = reducedMotion.matches || !settingsRef.current.motion;
      const follow = still ? 1 : 1 - Math.exp(-dt * 9);
      camera.position.x = MathUtils.lerp(camera.position.x, camX, follow);
      camera.position.y = MathUtils.lerp(camera.position.y, camY, follow);
      camera.position.z = MathUtils.lerp(camera.position.z, camZ, follow);

      const fIdx = MathUtils.clamp(p * (N - 1), 0, N - 1);
      const i0 = Math.min(N - 2, Math.floor(fIdx));
      const frac = fIdx - i0;
      const a0 = -i0 * STEP;
      const a1 = -(i0 + 1) * STEP;
      posA.set(Math.cos(a0) * CONFIG.RADIUS, -i0 * CONFIG.DROP + 0.4, Math.sin(a0) * CONFIG.RADIUS);
      posB.set(
        Math.cos(a1) * CONFIG.RADIUS,
        -(i0 + 1) * CONFIG.DROP + 0.4,
        Math.sin(a1) * CONFIG.RADIUS
      );
      lookTarget.copy(posA).lerp(posB, frac);
      camera.lookAt(lookTarget);

      pointer.x = MathUtils.lerp(pointer.x, pointer.tx, still ? 1 : 0.06);
      pointer.y = MathUtils.lerp(pointer.y, pointer.ty, still ? 1 : 0.06);
      camera.rotateZ(pointer.x * -0.02);
      camera.rotateX(pointer.y * 0.015);

      if (!inJourney) {
        const heroA = t * 0.06;
        camera.position.x = MathUtils.lerp(
          camera.position.x,
          Math.cos(heroA) * CONFIG.HERO_ORBIT_RADIUS,
          follow * 0.4
        );
        camera.position.z = MathUtils.lerp(
          camera.position.z,
          Math.sin(heroA) * CONFIG.HERO_ORBIT_RADIUS,
          follow * 0.4
        );
        camera.position.y = MathUtils.lerp(
          camera.position.y,
          CONFIG.HERO_HEIGHT + Math.sin(t * 0.2) * 0.8,
          follow * 0.4
        );
        camera.lookAt(0, -4, 0);
      }

      for (let i = 0; i < N; i++) {
        const mesh = planes[i];
        const mat = mesh.material as MeshBasicMaterial;
        const d = camera.position.distanceTo(mesh.position);
        let op = MathUtils.clamp(1 - (d - 13) / (26 - 13), 0, 1);
        op *= 1 - MathUtils.clamp((5.2 - d) / (5.2 - 2.4), 0, 1) * 0.55;
        if (!inJourney) op *= 0.12;
        mat.opacity = op;
        mesh.visible = op > 0.004;

        if (texturesLoaded && mat.map === null && textures[i]) {
          mat.map = textures[i];
          mat.needsUpdate = true;
        }

        const worldProgress = i / (N - 1);
        const proximity = 1 - Math.abs(p - worldProgress) * (N - 1);
        const scale = 1 + Math.sin(t * 0.5 + i) * 0.008 + Math.max(0, proximity) * 0.05;
        mesh.scale.setScalar(scale);

        const frameMat = frames[i].material as MeshBasicMaterial;
        frameMat.opacity = op * 0.4 * glowScale(settingsRef.current.bloom);
        frames[i].visible = op > 0.01;
        frames[i].scale.setScalar(scale);

        const haloMat = halos[i].material as MeshBasicMaterial;
        haloMat.opacity = op * 0.5 * glowScale(settingsRef.current.bloom);
        halos[i].scale.setScalar(scale);

        const light = worldLights[i];
        if (light) light.intensity = op * 2.5;

        // per-instance sculpture opacity: fade with its world, keep a floor
        // of 0.25 so nearby worlds keep their sculptures visible.
        if (sculptures) {
          const opArr = sculptures.instanceColor;
          void opArr;
          sculptureOpacities[i] = op;
        }
      }
      // one material opacity for the shared sculpture mesh = max of all worlds
      if (sculptures) {
        const mat = sculptures.material as MeshStandardMaterial;
        let strongest = 0;
        for (let i = 0; i < N; i++) strongest = Math.max(strongest, sculptureOpacities[i] ?? 0);
        mat.opacity = strongest * (inJourney ? 1 : 0.12);
        sculptures.visible = mat.opacity > 0.01;
      }
      texturesLoaded = false;

      const glow = settingsRef.current.bloom ? 1 : 0.35;
      const motesOn = settingsRef.current.particles !== false;
      motesA.visible = motesOn;
      motesB.visible = motesOn;
      motesA.rotation.y = t * 0.05 * (settingsRef.current.motion ? 1 : 0);
      motesB.rotation.y = -t * 0.035 * (settingsRef.current.motion ? 1 : 0);
      motesA.position.y = motesOn ? Math.sin(t * 0.3) * 0.6 : 0;
      axisMat.opacity = (0.22 + Math.sin(t * 1.4) * 0.06) * glow;

      r.render(scene, camera);

      if (inJourney) {
        const idx = Math.round(p * (N - 1));
        if (idx !== currentIndex) {
          currentIndex = idx;
          onWorldChange?.(idx);
        }
      }
    };
    rafId = requestAnimationFrame(animate);

    const handleResize = () => {
      const w = canvas.clientWidth || container.clientWidth || 1;
      const h = canvas.clientHeight || container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, capFor(settingsRef.current.quality)));
      r.setSize(w, h, false);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("click", onCanvasClick);
      window.removeEventListener("resize", measure);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("load", measure);
      layoutObserver?.disconnect();
      onScreenObserver?.disconnect();
      geometrySet.forEach((g) => g.dispose());
      materialSet.forEach((m) => m.dispose());
      textures.forEach((tex) => tex?.dispose());
      scene.clear();
      r.dispose();
      r.forceContextLoss();
    };
  }, [onWorldChange, onFailure]);

  return (
    <div ref={containerRef} className="helix-container">
      <canvas ref={canvasRef} className="helix-canvas" aria-hidden="true" />
    </div>
  );
}
