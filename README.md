# Ganeshji models

## Files

- `GANESHJI1.JPG` … `GANESHJI12.JPG`: source artwork (project root).
- `models/ganesh-01.glb` … `models/ganesh-12.glb`: one 3D relief model per image.
- `models/index.json`: model list, counts, and the settings used to build them.
- `models/previews/`: two-view PNG previews, one per model.

## Regenerate models

`tools/images_to_3d.py` converts each `GANESHJI*.JPG` into a solid relief slab:

1. Depth Anything V2 (small) estimates a depth map from the image.
2. The depth map becomes a height-field front surface (640×360 grid, 16 units
   wide, up to 2.0 units high).
3. A back plate and side walls close the mesh into a watertight solid.
4. The image becomes a JPEG texture (max width 2048). The GLB stores smooth
   vertex normals and a plain PBR material (white base color, metallic 0,
   roughness 0.9).

Build all 12 models with the defaults:

```bash
python tools/images_to_3d.py --input . --out models
```

Options (default in brackets): `--input [.]`, `--out [models]`, `--cols [640]`,
`--rows [360]`, `--relief [2.0]`, `--thickness [0.45]`, `--gamma [1.0]`,
`--smooth [0.8]`, `--texture-width [2048]`, `--model-id
[depth-anything/Depth-Anything-V2-Small-hf]`, and `--only 1 2` to pick image
numbers. Depth estimation uses CUDA when available, else CPU (about 5 s per
image on CPU). A partial run (`--only`) rebuilds the selected models and keeps
the other `index.json` entries. It needs `torch`, `transformers`, `trimesh`,
`numpy`, `scipy` and `Pillow`.

## Regenerate previews

`tools/render_preview.py` renders a GLB into a horizontal strip: one view per
yaw/pitch pair. It needs `numpy`, `trimesh` and `Pillow`.

Render one model with the defaults (two views, 720×405 each, strip 1440×405):

```bash
python tools/render_preview.py models/ganesh-01.glb models/previews/ganesh-01-preview.png
```

Options:

- `--width`, `--height`: size of one view in pixels. Default 720×405.
  The strip width is the number of views times `--width`.
- `--yaw`, `--pitch`: one angle per view, in degrees. Give the same number of
  values to both. Default `--yaw 0 30 --pitch 0 14` (front, angled).
- The files in `models/previews/` were rendered with
  `--width 512 --height 288` (strip 1024×288).

Render all 12 models with 8 parallel jobs (one per core):

```bash
printf '%s\n' 01 02 03 04 05 06 07 08 09 10 11 12 | xargs -P 8 -I{} python tools/render_preview.py models/ganesh-{}.glb models/previews/ganesh-{}-preview.png --width 512 --height 288
```

To write to another folder, change the output path in the `xargs` command.
Rendering is CPU-heavy: the full batch takes several minutes.
