// Real 4D geometry & projection helpers (Tesseract + 16-cell Hyper-Mandala).
// Rotates 4D coordinates (x, y, z, w) in the XW, YW, and ZW planes and projects
// them into 3D space via 4D perspective projection without per-frame allocations.

export type Vec4 = [number, number, number, number];

export interface HyperGeometryData {
  vertices: Vec4[];
  edges: [number, number][];
}

/** 16 vertices and 32 edges of a 4D hypercube (tesseract). */
export function buildTesseractData(scale = 1): HyperGeometryData {
  const vertices: Vec4[] = [];
  for (let i = 0; i < 16; i++) {
    vertices.push([
      i & 1 ? scale : -scale,
      i & 2 ? scale : -scale,
      i & 4 ? scale : -scale,
      i & 8 ? scale : -scale,
    ]);
  }
  const edges: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) edges.push([i, j]);
    }
  }
  return { vertices, edges };
}

/** 8 vertices and 24 edges of a 4D orthoplex (16-cell), forming an inner mandala. */
export function buildOrthoplexData(scale = 1): HyperGeometryData {
  const vertices: Vec4[] = [
    [scale, 0, 0, 0],
    [-scale, 0, 0, 0],
    [0, scale, 0, 0],
    [0, -scale, 0, 0],
    [0, 0, scale, 0],
    [0, 0, -scale, 0],
    [0, 0, 0, scale],
    [0, 0, 0, -scale],
  ];
  const edges: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      // Connect all pairs except opposite poles (0^1, 2^3, 4^5, 6^7)
      if ((i ^ 1) !== j) edges.push([i, j]);
    }
  }
  return { vertices, edges };
}

/**
 * Projects rotated 4D vertices into a flat Float32Array of 3D line-segment
 * endpoints (6 floats per edge) in-place.
 */
export function projectHyperEdges(
  data: HyperGeometryData,
  outPositions: Float32Array,
  xw: number,
  yw: number,
  zw: number,
  xy: number,
  wDistance = 3.2,
  scale3D = 1,
  yOffset = 0
): void {
  const cxw = Math.cos(xw);
  const sxw = Math.sin(xw);
  const cyw = Math.cos(yw);
  const syw = Math.sin(yw);
  const czw = Math.cos(zw);
  const szw = Math.sin(zw);
  const cxy = Math.cos(xy);
  const sxy = Math.sin(xy);

  const projX = new Float32Array(data.vertices.length);
  const projY = new Float32Array(data.vertices.length);
  const projZ = new Float32Array(data.vertices.length);

  for (let i = 0; i < data.vertices.length; i++) {
    const v = data.vertices[i];
    let x = v[0];
    let y = v[1];
    let z = v[2];
    let w = v[3];

    // XY rotation
    const x1 = x * cxy - y * sxy;
    const y1 = x * sxy + y * cxy;
    x = x1;
    y = y1;

    // XW rotation
    const x2 = x * cxw - w * sxw;
    const w2 = x * sxw + w * cxw;
    x = x2;
    w = w2;

    // YW rotation
    const y3 = y * cyw - w * syw;
    const w3 = y * syw + w * cyw;
    y = y3;
    w = w3;

    // ZW rotation
    const z4 = z * czw - w * szw;
    const w4 = z * szw + w * czw;
    z = z4;
    w = w4;

    const factor = (wDistance / Math.max(0.65, wDistance - w)) * scale3D;
    projX[i] = x * factor;
    projY[i] = y * factor + yOffset;
    projZ[i] = z * factor;
  }

  let ptr = 0;
  for (let e = 0; e < data.edges.length; e++) {
    const [a, b] = data.edges[e];
    outPositions[ptr++] = projX[a];
    outPositions[ptr++] = projY[a];
    outPositions[ptr++] = projZ[a];
    outPositions[ptr++] = projX[b];
    outPositions[ptr++] = projY[b];
    outPositions[ptr++] = projZ[b];
  }
}
