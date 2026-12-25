// Procedural 3D Ganesha sculpture — one shared high-detail BufferGeometry.
// Built once at module level from sculpted primitives (tubes, lathed/tapered
// limbs, lotus petals, multi-tier crown, prabhavali arch, and Mushika).
import { BufferGeometry } from "three/src/core/BufferGeometry.js";
import { BufferAttribute } from "three/src/core/BufferAttribute.js";
import { SphereGeometry } from "three/src/geometries/SphereGeometry.js";
import { CylinderGeometry } from "three/src/geometries/CylinderGeometry.js";
import { ConeGeometry } from "three/src/geometries/ConeGeometry.js";
import { TorusGeometry } from "three/src/geometries/TorusGeometry.js";
import { TubeGeometry } from "three/src/geometries/TubeGeometry.js";
import { CatmullRomCurve3 } from "three/src/extras/curves/CatmullRomCurve3.js";
import { Vector3 } from "three/src/math/Vector3.js";
import { Matrix4 } from "three/src/math/Matrix4.js";
import { Euler } from "three/src/math/Euler.js";
import { Quaternion } from "three/src/math/Quaternion.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Color } from "three/src/math/Color.js";

export interface SculptMaterialSpec {
  name: string;
  color: string;
  metalness: number;
  roughness: number;
  emissive: string;
  emissiveIntensity: number;
}

/** Twelve physical sculptural finishes, one per gate. */
export const WORLD_SCULPT_MATERIALS: SculptMaterialSpec[] = [
  { name: "Cast Bronze", color: "#d49b4b", metalness: 0.78, roughness: 0.28, emissive: "#261708", emissiveIntensity: 0.35 },
  { name: "Patinated Copper", color: "#4aa89c", metalness: 0.68, roughness: 0.34, emissive: "#0d2624", emissiveIntensity: 0.3 },
  { name: "Gilded Sandstone", color: "#d9b066", metalness: 0.25, roughness: 0.62, emissive: "#241908", emissiveIntensity: 0.2 },
  { name: "Frosted Quartz", color: "#b8cee0", metalness: 0.18, roughness: 0.22, emissive: "#162430", emissiveIntensity: 0.25 },
  { name: "Burnished Gold", color: "#e3a84f", metalness: 0.88, roughness: 0.2, emissive: "#2b1905", emissiveIntensity: 0.3 },
  { name: "Raw Gunmetal", color: "#8f96a0", metalness: 0.85, roughness: 0.3, emissive: "#1a1410", emissiveIntensity: 0.25 },
  { name: "Forest Serpentine", color: "#6e8f78", metalness: 0.22, roughness: 0.45, emissive: "#101c15", emissiveIntensity: 0.22 },
  { name: "Rose Alabaster", color: "#d8b4b0", metalness: 0.12, roughness: 0.38, emissive: "#241414", emissiveIntensity: 0.2 },
  { name: "Carved Obsidian", color: "#3d3a38", metalness: 0.55, roughness: 0.18, emissive: "#1c150c", emissiveIntensity: 0.28 },
  { name: "Temple Terracotta", color: "#c26d4a", metalness: 0.15, roughness: 0.68, emissive: "#261108", emissiveIntensity: 0.2 },
  { name: "Smoked Silver", color: "#b5b2ac", metalness: 0.82, roughness: 0.26, emissive: "#181715", emissiveIntensity: 0.22 },
  { name: "Warm Ivory", color: "#dfd5c3", metalness: 0.1, roughness: 0.42, emissive: "#211c14", emissiveIntensity: 0.18 },
];

interface Part {
  geo: BufferGeometry;
  p?: [number, number, number];
  r?: [number, number, number];
  s?: [number, number, number];
}

function transform(geo: BufferGeometry, part: Part): BufferGeometry {
  const mtx = new Matrix4();
  const e = new Euler(...(part.r ?? [0, 0, 0]));
  const q = new Quaternion().setFromEuler(e);
  mtx.compose(
    new Vector3(...(part.p ?? [0, 0, 0])),
    q,
    new Vector3(...(part.s ?? [1, 1, 1]))
  );
  geo.applyMatrix4(mtx);
  return geo;
}

function buildParts(): BufferGeometry[] {
  const parts: Part[] = [
    // ---- stepped temple pedestal ----
    { geo: new CylinderGeometry(2.55, 2.75, 0.28, 32), p: [0, 0.14, 0] },
    { geo: new CylinderGeometry(2.3, 2.45, 0.22, 32), p: [0, 0.39, 0] },
    { geo: new TorusGeometry(2.22, 0.1, 12, 48), p: [0, 0.52, 0], r: [Math.PI / 2, 0, 0] },
    // ---- lotus cushion ----
    { geo: new SphereGeometry(2.0, 28, 16), p: [0, 0.72, 0], s: [1, 0.28, 1] },
    { geo: new TorusGeometry(1.68, 0.08, 10, 40), p: [0, 0.94, 0], r: [Math.PI / 2, 0, 0] },

    // ---- 12 sculpted lotus petals around the base ----
    ...Array.from({ length: 12 }, (_, k) => {
      const a = (k / 12) * Math.PI * 2;
      return {
        geo: new SphereGeometry(0.48, 14, 10),
        p: [Math.cos(a) * 2.08, 0.58, Math.sin(a) * 2.08] as [number, number, number],
        r: [0, -a, 0.42] as [number, number, number],
        s: [1.45, 0.3, 0.62] as [number, number, number],
      };
    }),

    // ---- torso, belly, and waist ornament ----
    { geo: new SphereGeometry(1.42, 30, 22), p: [0, 2.35, 0], s: [1.04, 1.05, 0.88] },
    { geo: new SphereGeometry(1.02, 24, 16), p: [0, 2.02, 0.68], s: [1.02, 0.88, 0.78] },
    { geo: new TorusGeometry(1.22, 0.09, 10, 36), p: [0, 1.56, 0.05], r: [Math.PI / 2, 0, 0] },
    // sacred thread (yajnopavita) across chest
    {
      geo: new TorusGeometry(1.28, 0.055, 8, 36),
      p: [0.05, 2.55, 0.12],
      r: [0.35, 0.25, 0.65],
      s: [1.02, 1.18, 0.82],
    },

    // ---- shoulders & neck collar ----
    { geo: new TorusGeometry(0.82, 0.11, 10, 32), p: [0, 3.42, 0.05], r: [Math.PI / 2 + 0.12, 0, 0] },

    // ---- sculpted elephant head, brow arches & tilak ----
    { geo: new SphereGeometry(1.2, 32, 24), p: [0, 4.48, 0.04], s: [0.98, 1.04, 1.0] },
    { geo: new SphereGeometry(0.45, 16, 12), p: [-0.42, 4.78, 0.92], s: [0.9, 0.55, 0.5] },
    { geo: new SphereGeometry(0.45, 16, 12), p: [0.42, 4.78, 0.92], s: [0.9, 0.55, 0.5] },
    // eyes
    { geo: new SphereGeometry(0.11, 12, 10), p: [-0.44, 4.55, 1.08] },
    { geo: new SphereGeometry(0.11, 12, 10), p: [0.44, 4.55, 1.08] },
    // tilak crest
    { geo: new CylinderGeometry(0.06, 0.09, 0.42, 10), p: [0, 4.95, 1.12], r: [0.22, 0, 0] },

    // ---- broad sculpted ears with outer rim ----
    { geo: new SphereGeometry(1.38, 24, 18), p: [-1.42, 4.55, -0.05], r: [0, 0.18, -0.1], s: [0.16, 1.05, 0.88] },
    { geo: new SphereGeometry(1.38, 24, 18), p: [1.42, 4.55, -0.05], r: [0, -0.18, 0.1], s: [0.16, 1.05, 0.88] },

    // ---- multi-tiered kiritamukuta crown ----
    { geo: new TorusGeometry(0.82, 0.14, 12, 32), p: [0, 5.45, 0], r: [Math.PI / 2, 0, 0] },
    { geo: new TorusGeometry(0.68, 0.12, 12, 28), p: [0, 5.75, 0], r: [Math.PI / 2, 0, 0] },
    { geo: new CylinderGeometry(0.48, 0.68, 0.65, 24), p: [0, 6.08, 0] },
    { geo: new ConeGeometry(0.48, 0.95, 24), p: [0, 6.82, 0] },
    { geo: new SphereGeometry(0.16, 14, 12), p: [0, 7.36, 0] },

    // ---- gracefully curled trunk ----
    {
      geo: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(0, 4.22, 0.98),
          new Vector3(0, 3.45, 1.58),
          new Vector3(-0.04, 2.65, 1.82),
          new Vector3(0.32, 2.1, 1.62),
          new Vector3(0.88, 2.12, 1.2),
          new Vector3(1.12, 2.38, 0.98),
        ]),
        36,
        0.25,
        14,
        false
      ),
    },

    // ---- tusks (left full, right broken/shorter) ----
    { geo: new ConeGeometry(0.095, 0.62, 12), p: [-0.46, 3.85, 1.05], r: [0.58, 0, 0.28] },
    { geo: new ConeGeometry(0.095, 0.36, 12), p: [0.46, 3.92, 1.02], r: [0.58, 0, -0.28] },

    // ---- four articulated curved arms ----
    // upper left arm (raised holding ankusha)
    {
      geo: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(-1.12, 3.25, 0.0),
          new Vector3(-1.78, 3.42, 0.15),
          new Vector3(-2.05, 4.18, 0.35),
        ]),
        18,
        0.19,
        12,
        false
      ),
    },
    // upper right arm (raised holding pasha/lotus)
    {
      geo: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(1.12, 3.25, 0.0),
          new Vector3(1.78, 3.42, 0.15),
          new Vector3(2.05, 4.18, 0.35),
        ]),
        18,
        0.19,
        12,
        false
      ),
    },
    // lower left arm (holding modak bowl)
    {
      geo: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(-1.1, 2.85, 0.12),
          new Vector3(-1.55, 2.1, 0.48),
          new Vector3(-0.98, 1.85, 1.05),
        ]),
        18,
        0.18,
        12,
        false
      ),
    },
    // lower right arm (abhaya mudra)
    {
      geo: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(1.1, 2.85, 0.12),
          new Vector3(1.55, 2.1, 0.48),
          new Vector3(1.22, 2.02, 1.1),
        ]),
        18,
        0.18,
        12,
        false
      ),
    },

    // ---- attributes in hands: modak, lotus bud, ankusha ----
    { geo: new SphereGeometry(0.28, 16, 12), p: [-0.96, 1.98, 1.14], s: [1, 1.15, 1] },
    { geo: new ConeGeometry(0.18, 0.45, 12), p: [2.08, 4.42, 0.38] },
    { geo: new CylinderGeometry(0.05, 0.05, 1.05, 10), p: [-2.08, 4.45, 0.38], r: [0, 0, 0.12] },

    // ---- crossed legs in padmasana ----
    { geo: new SphereGeometry(0.64, 18, 14), p: [-0.88, 1.32, 0.56], s: [1.35, 0.52, 0.92] },
    { geo: new SphereGeometry(0.64, 18, 14), p: [0.88, 1.32, 0.56], s: [1.35, 0.52, 0.92] },

    // ---- prabhavali arch halo behind the figure ----
    { geo: new TorusGeometry(2.15, 0.09, 12, 56), p: [0, 4.25, -0.82] },
    { geo: new TorusGeometry(1.85, 0.045, 10, 48), p: [0, 4.25, -0.82] },
    ...Array.from({ length: 12 }, (_, k) => {
      const a = (k / 12) * Math.PI * 2;
      return {
        geo: new CylinderGeometry(0.03, 0.03, 0.32, 6),
        p: [Math.cos(a) * 2.0, 4.25 + Math.sin(a) * 2.0, -0.82] as [number, number, number],
        r: [0, 0, a + Math.PI / 2] as [number, number, number],
      };
    }),

    // ---- Mushika the mouse at the lotus base ----
    { geo: new SphereGeometry(0.34, 16, 12), p: [1.05, 0.68, 1.52], s: [1, 0.78, 1.28] },
    { geo: new SphereGeometry(0.16, 12, 10), p: [0.88, 0.9, 1.72] },
    { geo: new SphereGeometry(0.08, 10, 8), p: [0.78, 1.04, 1.66] },
    { geo: new SphereGeometry(0.08, 10, 8), p: [0.98, 1.04, 1.66] },
  ];
  return parts.map((p) => transform(p.geo, p));
}

/**
 * Hand-carved surface treatment: low-frequency noise displaces vertices along
 * their normals (chisel wobble, no uniform primitives), and per-vertex color
 * variation breaks the "one flat material" CG look — cavities read darker,
 * raised surfaces read warmer, like patina settled into carved stone.
 */
function carveSurface(geo: BufferGeometry): BufferGeometry {
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  if (!nor) return geo;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const base = new Color();
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // layered sinusoidal noise — deterministic, cheap, organic
    const n =
      Math.sin(x * 3.1 + y * 1.7) * 0.5 +
      Math.sin(y * 4.3 + z * 2.9) * 0.3 +
      Math.sin(z * 5.7 + x * 2.3) * 0.2;
    const d = n * 0.028;
    pos.setXYZ(i, x + nor.getX(i) * d, y + nor.getY(i) * d, z + nor.getZ(i) * d);
    // patina: darker in crevices (lower n), warmer on raised areas
    const t = (n + 1) / 2; // 0..1
    base.setRGB(0.78 + t * 0.22, 0.72 + t * 0.2, 0.66 + t * 0.16);
    colors[i * 3] = base.r;
    colors[i * 3 + 1] = base.g;
    colors[i * 3 + 2] = base.b;
  }
  pos.needsUpdate = true;
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

let cached: BufferGeometry | null = null;

/** The one shared Ganesha sculpture geometry (built on first call). */
export function getGaneshaGeometry(): BufferGeometry {
  if (!cached) {
    const merged = mergeGeometries(buildParts(), false);
    if (!merged) throw new Error("Failed to merge Ganesha geometry");
    carveSurface(merged);
    merged.computeBoundingSphere();
    merged.computeVertexNormals();
    cached = merged;
  }
  return cached;
}
