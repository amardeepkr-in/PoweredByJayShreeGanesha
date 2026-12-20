#!/usr/bin/env python3
"""Guard against duplicate and orphaned image assets.

Checks, in order:
  1. Every asset file on disk has a unique content hash (no duplicate images,
     even if renamed or split across folders).
  2. Every asset path referenced anywhere in the codebase exists on disk.
  3. Every asset on disk is referenced at least once (no orphans).

Exit code 0 = clean, 1 = problem found (CI-safe).
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
SCAN_DIRS = ["js", "server", "client/src", "client/public", "client/index.html", "index.html"]
SCAN_EXT = {".js", ".ts", ".tsx", ".html", ".css"}

def hashes():
    seen = {}
    dupes = []
    for f in sorted(ASSETS.rglob("*")):
        if not f.is_file():
            continue
        h = hashlib.sha1(f.read_bytes()).hexdigest()
        if h in seen:
            dupes.append((seen[h], str(f.relative_to(ROOT))))
        else:
            seen[h] = str(f.relative_to(ROOT))
    return seen, dupes

def referenced():
    refs = set()
    pattern = re.compile(r"assets/([A-Za-z0-9_\-/\.]+)")
    for d in SCAN_DIRS:
        p = ROOT / d
        files = [p] if p.is_file() else (p.rglob("*") if p.exists() else [])
        for f in files:
            if f.suffix not in SCAN_EXT:
                continue
            try:
                text = f.read_text(errors="ignore")
            except OSError:
                continue
            for m in pattern.finditer(text):
                ref = "assets/" + m.group(1)
                # skip template-literal prefixes (end mid-token or contain XX/DIR)
                if ref.endswith("-") or "XX" in ref or "DIR" in ref:
                    continue
                refs.add(ref)
            # template-literal forms: assets/<folder>/<prefix>${...}
            # e.g. `/assets/${size}/ganesh-XX.webp` or `assets/sides/side-${x}.webp`
            for m in re.finditer(r"assets/\$\{[^}]+\}/([A-Za-z0-9_\-]*)", text):
                prefix = m.group(1)
                for f2 in ASSETS.rglob(prefix + "*.webp"):
                    if f2.is_file():
                        refs.add(str(f2.relative_to(ROOT)))
            for m in re.finditer(r"assets/([a-z]+)/[A-Za-z0-9_\-]*\$\{", text):
                folder = m.group(1)
                for f2 in ASSETS.glob(folder + "/*"):
                    if f2.is_file():
                        refs.add(str(f2.relative_to(ROOT)))
    return refs

def main():
    seen, dupes = hashes()
    refs = referenced()
    on_disk = {str(f.relative_to(ROOT)) for f in ASSETS.rglob("*") if f.is_file()}

    problems = []
    for a, b in dupes:
        problems.append(f"DUPLICATE: {b} is identical to {a}")
    for r in sorted(refs - on_disk):
        problems.append(f"MISSING: {r} is referenced but not on disk")
    for o in sorted(on_disk - refs):
        problems.append(f"ORPHAN: {o} is on disk but never referenced")

    print(f"assets on disk: {len(on_disk)} unique files, {len(seen)} unique hashes")
    if problems:
        print("\n".join(problems))
        return 1
    print("clean: no duplicates, no missing references, no orphans")
    return 0

if __name__ == "__main__":
    sys.exit(main())
