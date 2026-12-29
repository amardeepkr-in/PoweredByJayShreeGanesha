#!/usr/bin/env python3
"""Convert artwork images into textured 3D relief models (GLB).

Pipeline per image:
  1. Depth Anything V2 (small) estimates a monocular depth map.
  2. The depth map becomes a dense height-field mesh (front surface).
  3. A back plate and side walls close the mesh into a solid slab.
  4. The source image is embedded as a JPEG texture, with smooth vertex
     normals and a plain PBR material (non-metallic, white base color).

Output: <out>/ganesh-XX.glb + <out>/index.json
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
import trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter
from transformers import AutoImageProcessor, AutoModelForDepthEstimation
from trimesh.visual.material import PBRMaterial

MODEL_ID = "depth-anything/Depth-Anything-V2-Small-hf"
WIDTH = 16.0


def estimate_depth(image: Image.Image, processor, model, device: str) -> np.ndarray:
    inputs = processor(images=image, return_tensors="pt").to(device)
    with torch.no_grad():
        depth = model(**inputs).predicted_depth
    return depth.squeeze().cpu().numpy().astype(np.float32)


def image_number(path: Path) -> int:
    return int("".join(ch for ch in path.stem if ch.isdigit()))


def build_relief(image: Image.Image, depth: np.ndarray, args: argparse.Namespace) -> trimesh.Trimesh:
    cols, rows = args.cols, args.rows
    height = WIDTH * image.height / image.width

    # Resample depth to the mesh grid (row 0 = top of the image) and stretch it to 0..1.
    d = np.asarray(
        Image.fromarray(depth).resize((cols, rows), Image.Resampling.BICUBIC),
        dtype=np.float32,
    )
    lo, hi = np.percentile(d, 1.0), np.percentile(d, 99.0)
    d = np.clip((d - lo) / max(hi - lo, 1e-6), 0.0, 1.0)
    if args.smooth > 0:
        d = gaussian_filter(d, sigma=args.smooth)
    z_front = (d ** args.gamma) * args.relief

    xs = np.linspace(-WIDTH / 2, WIDTH / 2, cols, dtype=np.float32)
    ys = np.linspace(height / 2, -height / 2, rows, dtype=np.float32)
    gx, gy = np.meshgrid(xs, ys)

    # Front grid vertices.
    front = np.stack([gx, gy, z_front], axis=-1).reshape(-1, 3)
    n_front = len(front)

    # Perimeter loop, clockwise seen from +Z: top row, right column, bottom row, left column.
    loop_idx = np.concatenate(
        [
            np.arange(cols),
            np.arange(1, rows) * cols + cols - 1,
            (rows - 1) * cols + np.arange(cols - 2, -1, -1),
            np.arange(rows - 2, 0, -1) * cols,
        ]
    )
    n_loop = len(loop_idx)

    # Bottom copies of the perimeter at z = -thickness, plus one center vertex for the back fan.
    bottom_ring = front[loop_idx].copy()
    bottom_ring[:, 2] = -args.thickness
    center = np.array([[0.0, 0.0, -args.thickness]], dtype=np.float32)

    vertices = np.concatenate([front, bottom_ring, center], axis=0)
    bottom_base = n_front
    center_idx = n_front + n_loop

    # UVs: trimesh convention, v = 0 at the bottom of the image. On GLB export
    # trimesh writes v' = 1 - v, which puts v' = 0 at the top (glTF convention).
    gu, gv = np.meshgrid(
        np.linspace(0.0, 1.0, cols, dtype=np.float32),
        np.linspace(1.0, 0.0, rows, dtype=np.float32),
    )
    uv_front = np.stack([gu, gv], axis=-1).reshape(-1, 2)
    uv = np.concatenate([uv_front, uv_front[loop_idx], np.array([[0.5, 0.5]], dtype=np.float32)])

    # Front faces (+Z).
    r = np.arange(rows - 1)[:, None]
    c = np.arange(cols - 1)[None, :]
    v00 = (r * cols + c).ravel()
    v01 = (r * cols + c + 1).ravel()
    v10 = ((r + 1) * cols + c).ravel()
    v11 = ((r + 1) * cols + c + 1).ravel()
    front_faces = np.concatenate(
        [np.stack([v00, v10, v01], axis=1), np.stack([v01, v10, v11], axis=1)]
    )

    # Side walls: quads between the front perimeter and the bottom ring.
    i = np.arange(n_loop)
    j = (i + 1) % n_loop
    p_i, p_j = loop_idx[i], loop_idx[j]
    b_i, b_j = bottom_base + i, bottom_base + j
    wall_faces = np.concatenate(
        [np.stack([p_i, p_j, b_j], axis=1), np.stack([p_i, b_j, b_i], axis=1)]
    )

    # Back plate: triangle fan from the bottom ring to the center vertex.
    back_faces = np.stack([np.full(n_loop, center_idx), b_i, b_j], axis=1)

    faces = np.concatenate([front_faces, wall_faces, back_faces])
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.visual = trimesh.visual.TextureVisuals(uv=uv)
    return mesh


def downscale_texture(image: Image.Image, max_width: int) -> Image.Image:
    if image.width <= max_width:
        return image
    h = round(image.height * max_width / image.width)
    return image.resize((max_width, h), Image.Resampling.LANCZOS)


def process_one(src: Path, dst: Path, args: argparse.Namespace, processor, model, device: str) -> dict:
    t0 = time.time()
    image = Image.open(src).convert("RGB")
    depth = estimate_depth(image, processor, model, device)
    mesh = build_relief(image, depth, args)

    texture = downscale_texture(image, args.texture_width)
    texture.format = "JPEG"  # trimesh keeps JPEG textures as JPEG instead of PNG
    mesh.visual = trimesh.visual.TextureVisuals(
        uv=mesh.visual.uv,
        material=PBRMaterial(
            baseColorFactor=[1.0, 1.0, 1.0, 1.0],
            metallicFactor=0.0,
            roughnessFactor=0.9,
            baseColorTexture=texture,
        ),
    )
    mesh.export(dst, file_type="glb", include_normals=True)

    info = {
        "source": src.name,
        "model": dst.name,
        "mesh_grid": [args.cols, args.rows],
        "vertices": int(len(mesh.vertices)),
        "triangles": int(len(mesh.faces)),
        "texture": [texture.width, texture.height],
        "watertight": bool(mesh.is_watertight),
        "file_mb": round(dst.stat().st_size / 1e6, 2),
        "seconds": round(time.time() - t0, 1),
    }
    print(json.dumps(info), flush=True)
    return info


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default=".", help="folder that holds the GANESHJI*.JPG images")
    ap.add_argument("--out", default="models")
    ap.add_argument("--cols", type=int, default=640)
    ap.add_argument("--rows", type=int, default=360)
    ap.add_argument("--relief", type=float, default=2.0, help="max height of the front surface")
    ap.add_argument("--thickness", type=float, default=0.45, help="slab thickness behind z=0")
    ap.add_argument("--gamma", type=float, default=1.0, help="depth curve (>1 pushes background down)")
    ap.add_argument("--smooth", type=float, default=0.8, help="gaussian sigma on depth grid")
    ap.add_argument("--texture-width", type=int, default=2048)
    ap.add_argument("--model-id", default=MODEL_ID)
    ap.add_argument("--only", nargs="*", type=int, default=None, help="image numbers to process")
    args = ap.parse_args()

    out = Path(args.out)
    sources = sorted(Path(args.input).glob("GANESHJI*.JPG"), key=image_number)
    if args.only:
        keep = set(args.only)
        sources = [p for p in sources if image_number(p) in keep]
    if not sources:
        print(f"no images found in {args.input}", file=sys.stderr)
        return 1

    device = "cuda" if torch.cuda.is_available() else "cpu"
    processor = AutoImageProcessor.from_pretrained(args.model_id)
    model = AutoModelForDepthEstimation.from_pretrained(args.model_id).to(device).eval()

    index_path = out / "index.json"
    index = {}
    if index_path.exists():
        index = {item["model"]: item for item in json.loads(index_path.read_text()).get("models", [])}

    out.mkdir(parents=True, exist_ok=True)
    for src in sources:
        dst = out / f"ganesh-{image_number(src):02d}.glb"
        index[dst.name] = process_one(src, dst, args, processor, model, device)
        payload = {
            "generator": "tools/images_to_3d.py",
            "depth_model": args.model_id,
            "settings": {
                "cols": args.cols,
                "rows": args.rows,
                "width": WIDTH,
                "relief": args.relief,
                "thickness": args.thickness,
                "gamma": args.gamma,
                "smooth": args.smooth,
                "texture_width": args.texture_width,
                "texture_format": "JPEG",
                "normals": True,
                "material": "PBR, baseColorFactor [1,1,1,1], metallic 0, roughness 0.9",
            },
            "models": [index[k] for k in sorted(index)],
        }
        index_path.write_text(json.dumps(payload, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
