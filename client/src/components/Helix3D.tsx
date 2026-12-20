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

export default function Helix3D({ onWorldChange }: Helix3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const reducedMotion = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    let animationFrameId: number | null = null;
    const N = WORLDS.length;
    const STEP = (Math.PI * 2 * CONFIG.TURNS) / (N - 1);

    // Scene
    const scene = new Scene();
    scene.background = new Color(0x06050f);
    scene.fog = new FogExp2(0x06050f, 0.011);

    // Camera
    const camera = new PerspectiveCamera(
      CONFIG.FOV,
      canvas.clientWidth / canvas.clientHeight,
      CONFIG.NEAR,
      CONFIG.FAR
    );

    // Renderer
    const renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.MAX_PIXEL_RATIO));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    // Lights
    scene.add(new AmbientLight(0x404040, 0.6));
    const dir = new DirectionalLight(0xffffff, 0.8);
    dir.position.set(10, 10, 10);
    scene.add(dir);

    // Planes
    const planes: Mesh[] = [];
    const halos: Mesh[] = [];
    const worldLights: PointLight[] = [];
    const textures: (Texture | null)[] = new Array(N).fill(null);

    WORLDS.forEach((w, i) => {
      const a = -i * STEP;
      const x = Math.cos(a) * CONFIG.RADIUS;
      const z = Math.sin(a) * CONFIG.RADIUS;
      const y = -i * CONFIG.DROP;

      const mat = new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
        fog: true,
      });

      const mesh = new Mesh(
        new PlaneGeometry(CONFIG.PLANE_W, CONFIG.PLANE_H),
        mat
      );
      mesh.position.set(x, y, z);
      mesh.lookAt(x * 2, y, z * 2);
      mesh.userData = { worldIndex: i, accent: w.accent };
      scene.add(mesh);
      planes.push(mesh);

      // Halo ring
      const halo = new Mesh(
        new RingGeometry(5.4, 5.5, 96),
        new MeshBasicMaterial({
          color: new Color(w.accent),
          transparent: true,
          opacity: 0,
          side: DoubleSide,
          depthWrite: false,
          blending: AdditiveBlending,
        })
      );
      halo.position.copy(mesh.position);
      halo.quaternion.copy(mesh.quaternion);
      halo.translateZ(-0.06);
      halo.userData = { worldIndex: i };
      scene.add(halo);
      halos.push(halo);

      // Point light
      const pl = new PointLight(w.accent, 0, 25, 2);
      pl.position.set(x, y, z);
      pl.userData = { worldIndex: i };
      scene.add(pl);
      worldLights.push(pl);
    });

    // Central axis
    const axisGeo = new CylinderGeometry(
      0.035,
      0.035,
      CONFIG.DROP * (N - 1) + 30,
      8,
      1,
      true
    );
    const axisMat = new MeshBasicMaterial({
      color: 0xffd98a,
      transparent: true,
      opacity: 0.28,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const axis = new Mesh(axisGeo, axisMat);
    axis.position.y = -(CONFIG.DROP * (N - 1)) / 2 + 8;
    scene.add(axis);

    // Particles (motes)
    function makeMotes(count: number, radius: number, size: number, colorA: number, colorB: number, yBase: number) {
      const geo = new BufferGeometry();
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const cA = new Color(colorA);
      const cB = new Color(colorB);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = radius * (0.82 + Math.random() * 0.36);
        const y = yBase - Math.random() * CONFIG.DROP * (N - 1);
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = Math.sin(a) * r;
        const c = cA.clone().lerp(cB, Math.random());
        const b = 0.4 + Math.random() * 0.6;
        col[i * 3] = c.r * b;
        col[i * 3 + 1] = c.g * b;
        col[i * 3 + 2] = c.b * b;
        sizes[i] = size * (0.5 + Math.random() * 0.5);
      }
      geo.setAttribute("position", new BufferAttribute(pos, 3));
      geo.setAttribute("color", new BufferAttribute(col, 3));
      geo.setAttribute("size", new BufferAttribute(sizes, 1));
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
      return new Points(geo, mat);
    }

    const motesA = makeMotes(1400, CONFIG.RADIUS + 3.2, 0.14, 0xffd98a, 0xff5e3a, 6);
    const motesB = makeMotes(900, CONFIG.RADIUS + 8.5, 0.1, 0x2ec4a6, 0x8a7cff, 6);
    scene.add(motesA, motesB);

    // Texture loading (lazy)
    const loader = new TextureLoader();
    WORLDS.forEach((w, i) => {
      loader.load(
        IMG(w.id, "img"),
        (tex) => {
          tex.colorSpace = SRGBColorSpace;
          tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
          tex.minFilter = LinearMipmapLinearFilter;
          tex.generateMipmaps = true;
          textures[i] = tex;
        },
        undefined,
        () => {
          textures[i] = null;
        }
      );
    });

    // Pointer parallax
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Scroll state
    let scrollY = window.scrollY;
    const onScroll = () => {
      scrollY = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Journey measurement
    function measure() {
      const journeyEl = document.getElementById("journey");
      if (!journeyEl) return { top: 0, range: 1 };
      return {
        top: journeyEl.offsetTop,
        range: Math.max(1, journeyEl.offsetHeight - window.innerHeight),
      };
    }

    // Clock
    const clock = new Clock();
    let currentIndex = -1;

    const animate = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const { top: journeyTop, range: journeyRange } = measure();
      const p = Math.min(1, Math.max(0, (scrollY - journeyTop) / journeyRange));
      const inJourney = scrollY >= journeyTop - window.innerHeight * 0.5;

      const totalAngle = Math.PI * 2 * CONFIG.TURNS;
      const targetAngle = p * totalAngle;
      const targetY = p * CONFIG.DROP * (N - 1);

      const camAngle = -targetAngle;
      const camR = CONFIG.RADIUS + CONFIG.HELIX_OFFSET;
      const camX = Math.cos(camAngle) * camR;
      const camZ = Math.sin(camAngle) * camR;
      const camY = -targetY + 2.2;

      const follow = reducedMotion.current ? 1 : 1 - Math.exp(-dt * 9);
      camera.position.x = MathUtils.lerp(camera.position.x, camX, follow);
      camera.position.y = MathUtils.lerp(camera.position.y, camY, follow);
      camera.position.z = MathUtils.lerp(camera.position.z, camZ, follow);

      // Interpolated gaze
      const fIdx = Math.min(N - 1, Math.max(0, p * (N - 1)));
      const i0 = Math.min(N - 2, Math.floor(fIdx));
      const frac = fIdx - i0;
      const posAt = (k: number) =>
        new Vector3(
          Math.cos(-k * STEP) * CONFIG.RADIUS,
          -k * CONFIG.DROP + 0.4,
          Math.sin(-k * STEP) * CONFIG.RADIUS
        );
      const lookTarget = posAt(i0).lerp(posAt(i0 + 1), frac);
      camera.lookAt(lookTarget);

      // Parallax
      pointer.x = MathUtils.lerp(pointer.x, pointer.tx, 0.06);
      pointer.y = MathUtils.lerp(pointer.y, pointer.ty, 0.06);
      camera.rotateZ(pointer.x * -0.02);
      camera.rotateX(pointer.y * 0.015);

      // Hero orbit when not in journey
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

      // Planes opacity
      planes.forEach((mesh, i) => {
        const d = camera.position.distanceTo(mesh.position);
        let op = MathUtils.clamp(1 - (d - 13) / (26 - 13), 0, 1);
        op *= 1 - MathUtils.clamp((5.2 - d) / (5.2 - 2.4), 0, 1) * 0.55;
        if (!inJourney) op *= 0.12;
        (mesh.material as MeshBasicMaterial).opacity = op;
        mesh.visible = op > 0.004;

        const mat = mesh.material as MeshBasicMaterial;
        if (mat.map === null && textures[i]) {
          mat.map = textures[i];
          mat.needsUpdate = true;
        }

        const worldProgress = i / (N - 1);
        const proximity = 1 - Math.abs(p - worldProgress) * (N - 1);
        const scale =
          1 + Math.sin(t * 0.5 + i) * 0.008 + Math.max(0, proximity) * 0.05;
        mesh.scale.setScalar(scale);

        (halos[i].material as MeshBasicMaterial).opacity = op * 0.5;
        halos[i].scale.setScalar(scale);

        const light = worldLights[i];
        if (light) light.intensity = op * 2.5;
      });

      motesA.rotation.y = t * 0.05;
      motesB.rotation.y = -t * 0.035;
      motesA.position.y = Math.sin(t * 0.3) * 0.6;
      axisMat.opacity = 0.22 + Math.sin(t * 1.4) * 0.06;

      renderer.render(scene, camera);

      // Notify world change
      if (inJourney) {
        const idx = Math.round(p * (N - 1));
        if (idx !== currentIndex) {
          currentIndex = idx;
          onWorldChange?.(idx);
        }
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    // Resize
    const handleResize = () => {
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    };
    window.addEventListener("resize", handleResize);

    // Cleanup
    return () => {
      disposed = true;
      if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      renderer.forceContextLoss();
      scene.clear();
    };
  }, [onWorldChange]);

  return (
    <div ref={containerRef} className="helix-container">
      <canvas ref={canvasRef} className="helix-canvas" />
    </div>
  );
}