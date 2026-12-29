#!/usr/bin/env python3
"""Software renderer for GLB previews (orthographic, textured, z-buffered).

Renders one or more views of a GLB into a horizontal contact strip.
Usage: render_preview.py model.glb out.png [--yaw 0 30] [--pitch 0 14]
"""
from __future__ import annotations

import argparse

import numpy as np
import trimesh
from PIL import Image

LIGHT = np.array([0.35, 0.5, 0.8], dtype=np.float32)
BACKGROUND = 18


def rotation(yaw_deg: float, pitch_deg: float) -> np.ndarray:
    y = np.radians(yaw_deg)
    p = np.radians(pitch_deg)
    ry = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    rx = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
    return rx @ ry


def render_view(
    vertices: np.ndarray,
    faces: np.ndarray,
    uv: np.ndarray,
    texture: np.ndarray,
    yaw_deg: float,
    pitch_deg: float,
    width: int,
    height: int,
    light_dir: np.ndarray,
) -> np.ndarray:
    v = vertices @ rotation(yaw_deg, pitch_deg).T

    # Orthographic projection: fit the rotated x/y extents into the viewport.
    extent_x = max(np.abs(v[:, 0]).max(), 1e-6)
    extent_y = max(np.abs(v[:, 1]).max(), 1e-6)
    scale = 0.94 * min(width / 2 / extent_x, height / 2 / extent_y)

    sx = v[:, 0] * scale + width / 2
    sy = height / 2 - v[:, 1] * scale
    sz = v[:, 2]

    # Per-vertex lambert shading from a directional light.
    f0, f1, f2 = faces.T
    fn = np.cross(v[f1] - v[f0], v[f2] - v[f0])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9)
    vn = np.zeros_like(v)
    for k in range(3):
        np.add.at(vn, faces[:, k], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
    ld = light_dir / np.linalg.norm(light_dir)
    lambert = np.clip((vn @ ld) * 0.65 + 0.45, 0.25, 1.15)

    img = np.full((height, width, 3), BACKGROUND, dtype=np.float32)
    zbuf = np.full((height, width), -1e9, dtype=np.float32)

    th, tw = texture.shape[:2]
    for i0, i1, i2 in faces:
        x0, y0, x1, y1, x2, y2 = sx[i0], sy[i0], sx[i1], sy[i1], sx[i2], sy[i2]
        minx = int(max(np.floor(min(x0, x1, x2)), 0))
        maxx = int(min(np.ceil(max(x0, x1, x2)), width - 1))
        miny = int(max(np.floor(min(y0, y1, y2)), 0))
        maxy = int(min(np.ceil(max(y0, y1, y2)), height - 1))
        if minx > maxx or miny > maxy:
            continue
        area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        # Screen Y is flipped, so front-facing (CCW in 3D) triangles have negative area.
        if area >= -1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(minx, maxx + 1) + 0.5, np.arange(miny, maxy + 1) + 0.5)
        w0 = ((x1 - gx) * (y2 - gy) - (x2 - gx) * (y1 - gy)) / area
        w1 = ((x2 - gx) * (y0 - gy) - (x0 - gx) * (y2 - gy)) / area
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        depth = w0 * sz[i0] + w1 * sz[i1] + w2 * sz[i2]
        sub = zbuf[miny : maxy + 1, minx : maxx + 1]
        mask = inside & (depth > sub)
        if not mask.any():
            continue
        u = w0 * uv[i0, 0] + w1 * uv[i1, 0] + w2 * uv[i2, 0]
        vv = w0 * uv[i0, 1] + w1 * uv[i1, 1] + w2 * uv[i2, 1]
        tx = np.clip((u * tw).astype(np.int32), 0, tw - 1)
        # trimesh UVs have v = 0 at the bottom; image row 0 is the top.
        ty = np.clip(((1.0 - vv) * th).astype(np.int32), 0, th - 1)
        shade = w0 * lambert[i0] + w1 * lambert[i1] + w2 * lambert[i2]
        color = texture[ty, tx].astype(np.float32) * shade[..., None]
        region = img[miny : maxy + 1, minx : maxx + 1]
        region[mask] = color[mask]
        sub[mask] = depth[mask]

    return np.clip(img, 0, 255).astype(np.uint8)


def load_glb(path: str):
    mesh = trimesh.load(path, force="mesh")
    material = mesh.visual.material
    texture = getattr(material, "baseColorTexture", None) or getattr(material, "image", None)
    if texture is None:
        raise SystemExit("GLB has no embedded texture")
    return (
        np.asarray(mesh.vertices, dtype=np.float32),
        np.asarray(mesh.faces, dtype=np.int64),
        np.asarray(mesh.visual.uv, dtype=np.float32),
        np.asarray(texture.convert("RGB"), dtype=np.uint8),
    )


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("glb")
    ap.add_argument("out")
    ap.add_argument("--yaw", type=float, nargs="+", default=[0.0, 30.0])
    ap.add_argument("--pitch", type=float, nargs="+", default=[0.0, 14.0])
    ap.add_argument("--width", type=int, default=720)
    ap.add_argument("--height", type=int, default=405)
    args = ap.parse_args()

    vertices, faces, uv, texture = load_glb(args.glb)
    views = [
        render_view(vertices, faces, uv, texture, yaw, pitch, args.width, args.height, LIGHT)
        for yaw, pitch in zip(args.yaw, args.pitch)
    ]
    strip = np.concatenate(views, axis=1)
    Image.fromarray(strip).save(args.out)
    print(f"wrote {args.out} {strip.shape[1]}x{strip.shape[0]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
