#!/usr/bin/env python3
"""Generate the cutscene insert shots (and, with --all, the web optimisations).

Source artwork: ganesh-ji0.jpg … ganesh-ji11.jpg (project root, up to 3840px).
Outputs:
  assets/img/ganesh-XX.webp       1920x1080 wide shots        (--all)
  assets/thumbs/ganesh-XX.webp     640x360 ring thumbnails     (--all)
  assets/cutscene/detail-XX.webp  1600x900 close-up inserts   (default)
  assets/sides/side-XX-DIR.webp    1280x720 compass side cuts  (--sides)

The side cuts are a 3x3 compass grid over each source (side width = 55% of
the source width) — NW/N/NE/W/E/SW/S/SE. Re-running with a smaller width
fraction in SIDES gives a second, tighter ring of sides: the grid is the
pattern, so new sides are just more crops of the same originals.

Each insert is a 16:9 crop centred on a story detail in the artwork
(FOCUS below: x/y fractions of the source, and the crop width as a
fraction of the source width). Re-run after replacing any source image.
"""
import argparse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent

# (focus_x, focus_y, crop_width_fraction) per world — story details:
FOCUS = [
    (0.64, 0.82, 0.46),  # 00 Mushika the mouse bowed at the glowing lotus
    (0.50, 0.58, 0.52),  # 01 twin decks under four hands
    (0.50, 0.38, 0.44),  # 02 the knitted face, mid-stitch
    (0.68, 0.52, 0.42),  # 03 the glowing rune stone in hand
    (0.53, 0.20, 0.40),  # 04 the skull crown
    (0.50, 0.27, 0.38),  # 05 Mushika piloting the mech
    (0.82, 0.48, 0.44),  # 06 the hand trailing violet light
    (0.60, 0.62, 0.36),  # 07 the nest cradled in the palm
    (0.50, 0.36, 0.48),  # 08 the blue core in the stone chest
    (0.64, 0.50, 0.44),  # 09 the molten sphere
    (0.72, 0.46, 0.48),  # 10 the bowl of blue berries by the turtle
    (0.32, 0.18, 0.40),  # 11 the flaming disc blade
]


# Compass side cuts: direction -> (focus_x, focus_y) fractions, clock order.
SIDES = {
    "N": (0.50, 0.22),
    "NE": (0.72, 0.28),
    "E": (0.78, 0.50),
    "SE": (0.72, 0.72),
    "S": (0.50, 0.78),
    "SW": (0.28, 0.72),
    "W": (0.22, 0.50),
    "NW": (0.28, 0.28),
}
SIDE_WIDTH_FRAC = 0.55


def source(i: int) -> Path:
    p = ROOT / f"ganesh-ji{i}.jpg"
    if not p.exists():
        raise SystemExit(f"missing source image: {p}")
    return p


def crop_16x9(img: Image.Image, fx: float, fy: float, width_frac: float) -> Image.Image:
    w, h = img.size
    cw = width_frac * w
    ch = cw * 9 / 16
    if ch > h:  # keep the full height, widen instead
        ch = float(h)
        cw = ch * 16 / 9
    x0 = min(max(fx * w - cw / 2, 0), w - cw)
    y0 = min(max(fy * h - ch / 2, 0), h - ch)
    return img.crop((round(x0), round(y0), round(x0 + cw), round(y0 + ch)))


def save(img: Image.Image, dest: Path, size: tuple[int, int], quality: int = 82) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").resize(size, Image.LANCZOS).save(dest, "WEBP", quality=quality)
    print(f"{dest.relative_to(ROOT)}  {size[0]}x{size[1]}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="also regenerate img/ and thumbs/")
    ap.add_argument("--sides", action="store_true", help="also generate compass side cuts")
    args = ap.parse_args()

    for i in range(12):
        img = Image.open(source(i))
        fx, fy, wf = FOCUS[i]
        save(crop_16x9(img, fx, fy, wf), ROOT / "assets/cutscene" / f"detail-{i:02d}.webp", (1600, 900))
        if args.sides:
            for name, (sx, sy) in SIDES.items():
                save(
                    crop_16x9(img, sx, sy, SIDE_WIDTH_FRAC),
                    ROOT / "assets/sides" / f"side-{i:02d}-{name}.webp",
                    (1280, 720),
                    quality=78,
                )
        if args.all:
            save(img, ROOT / "assets/img" / f"ganesh-{i:02d}.webp", (1920, 1080))
            save(img, ROOT / "assets/thumbs" / f"ganesh-{i:02d}.webp", (640, 360), quality=80)


if __name__ == "__main__":
    main()
