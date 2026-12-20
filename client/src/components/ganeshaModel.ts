// Procedural Ganesha sculpture — one shared geometry, never duplicated.
// Built once at module level from primitives (sphere / tube / cone / torus /
// cylinder), merged into a single BufferGeometry. Every world in the helix
// renders this same geometry with its own accent-tinted material.
import { BufferGeometry } from "three/src/core/BufferGeometry.js";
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
    // ---- lotus base ----
    { geo: new SphereGeometry(2.3, 28, 16), p: [0, 0.5, 0], s: [1, 0.32, 1] },
    { geo: new SphereGeometry(1.8, 24, 14), p: [0, 0.85, 0], s: [1, 0.3, 1] },
    // ---- body + belly ----
    { geo: new SphereGeometry(1.5, 28, 20), p: [0, 2.3, 0], s: [1.05, 1, 0.9] },
    { geo: new SphereGeometry(0.95, 20, 14), p: [0, 2.0, 0.75], s: [1, 0.9, 0.8] },
    // ---- head ----
    { geo: new SphereGeometry(1.25, 30, 22), p: [0, 4.5, 0] },
    // ---- ears (flattened discs) ----
    { geo: new SphereGeometry(1.35, 22, 16), p: [-1.45, 4.6, 0], s: [0.16, 1, 0.85] },
    { geo: new SphereGeometry(1.35, 22, 16), p: [1.45, 4.6, 0], s: [0.16, 1, 0.85] },
    // ---- crown: ring + spire ----
    { geo: new TorusGeometry(0.75, 0.16, 12, 28), p: [0, 5.55, 0], r: [Math.PI / 2, 0, 0] },
    { geo: new ConeGeometry(0.7, 1.3, 22), p: [0, 6.25, 0] },
    // ---- trunk: curled tube ----
    {
      geo: new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(0, 4.15, 0.95),
          new Vector3(0, 3.3, 1.6),
          new Vector3(0, 2.5, 1.85),
          new Vector3(0.35, 2.05, 1.6),
          new Vector3(0.85, 2.15, 1.15),
        ]),
        28,
        0.26,
        12,
        false
      ),
    },
    // ---- four arms ----
    { geo: new CylinderGeometry(0.21, 0.15, 1.6, 12), p: [-1.35, 3.35, 0.15], r: [0, 0, 1.05] },
    { geo: new CylinderGeometry(0.21, 0.15, 1.6, 12), p: [1.35, 3.35, 0.15], r: [0, 0, -1.05] },
    { geo: new CylinderGeometry(0.19, 0.14, 1.4, 12), p: [-1.2, 2.15, 0.75], r: [0.55, 0, 0.7] },
    { geo: new CylinderGeometry(0.19, 0.14, 1.4, 12), p: [1.2, 2.15, 0.75], r: [0.55, 0, -0.7] },
    // ---- modak held in the raised right hand ----
    { geo: new SphereGeometry(0.3, 16, 12), p: [1.85, 4.05, 0.3] },
    // ---- tusks from the mouth ----
    { geo: new ConeGeometry(0.09, 0.5, 10), p: [-0.42, 3.85, 1.0], r: [0.5, 0, 0.25] },
    { geo: new ConeGeometry(0.09, 0.5, 10), p: [0.42, 3.85, 1.0], r: [0.5, 0, -0.25] },
    // ---- crossed legs folded in lotus posture ----
    { geo: new SphereGeometry(0.62, 18, 12), p: [-0.85, 1.35, 0.55], s: [1.3, 0.55, 0.9] },
    { geo: new SphereGeometry(0.62, 18, 12), p: [0.85, 1.35, 0.55], s: [1.3, 0.55, 0.9] },
    // ---- halo disc behind the head ----
    { geo: new TorusGeometry(1.75, 0.07, 10, 48), p: [0, 4.5, -0.9] },
    // ---- lotus petals ringing the base (8) ----
    ...Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * Math.PI * 2;
      return {
        geo: new SphereGeometry(0.5, 12, 8),
        p: [Math.cos(a) * 2.15, 0.42, Math.sin(a) * 2.15] as [number, number, number],
        r: [0, -a, 0.35] as [number, number, number],
        s: [1.5, 0.35, 0.7] as [number, number, number],
      };
    }),
    // ---- Mushika the mouse at the base ----
    { geo: new SphereGeometry(0.36, 16, 12), p: [0.95, 0.5, 1.45], s: [1, 0.8, 1.25] },
    { geo: new SphereGeometry(0.16, 10, 8), p: [0.72, 0.78, 1.35] },
  ];
  return parts.map((p) => transform(p.geo, p));
}

let cached: BufferGeometry | null = null;

/** The one shared Ganesha sculpture geometry (built on first call). */
export function getGaneshaGeometry(): BufferGeometry {
  if (!cached) {
    const merged = mergeGeometries(buildParts(), false);
    if (!merged) throw new Error("Failed to merge Ganesha geometry");
    merged.computeBoundingSphere();
    cached = merged;
  }
  return cached;
}
