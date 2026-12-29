#!/usr/bin/env python3
"""Batch-convert the GANESHJI images into 360-degree GLB models with the Tripo AI API (v3).

For each image:
  1. Upload the image            POST /v3/files                     -> file_token
  2. Create the image-to-3D task  POST /v3/generation/image-to-model -> task_id
  3. Poll the task                GET  /v3/tasks/{task_id}          -> output.model_url
  4. Download the GLB             output.model_url                  -> <out>/<image stem>.glb

The API key is read from the environment variable TRIPO_API_KEY.
Only the Python standard library is used, so no install step is needed.

Examples:
  TRIPO_API_KEY=tsk_xxx python3 tools/tripo_images_to_3d.py
  TRIPO_API_KEY=tsk_xxx python3 tools/tripo_images_to_3d.py --out models-360 --texture-quality detailed
  python3 tools/tripo_images_to_3d.py --dry-run

Re-running is safe: finished models are skipped, and unfinished tasks are
resumed by their saved task_id instead of paying for a new generation.
Generator outputs from Tripo are kept on their servers for 7 days, so the script
downloads each GLB right away and writes <out>/index.json with the details.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE_URL = "https://openapi.tripo3d.ai/v3"
ENV_KEY = "TRIPO_API_KEY"
BAD_STATUSES = {"failed", "cancelled", "banned", "expired"}
DONE_STATUSES = {"success", "failed", "cancelled", "banned", "expired"}

_print_lock = threading.Lock()


class TripoError(RuntimeError):
    """Raised when the Tripo API or a download fails."""


def log(message: str) -> None:
    stamp = time.strftime("%H:%M:%S")
    with _print_lock:
        print(f"[{stamp}] {message}", flush=True)


def natural_key(text: str):
    return [int(p) if p.isdigit() else p.lower() for p in re.split(r"(\d+)", text)]


def http(method: str, url: str, *, headers: dict | None = None, data: bytes | None = None, timeout: float = 120.0) -> tuple[int, bytes]:
    """Send one HTTP request. Returns (status, body). Raises TripoError on network failure."""
    request = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise TripoError(f"{method} {url}: network error: {exc}") from exc


def api_json(method: str, path: str, key: str, *, body: dict | None = None, raw: bytes | None = None, content_type: str | None = None, timeout: float = 120.0) -> dict:
    """Call the Tripo API and return the `data` object. Raises TripoError on any API error."""
    headers = {"Authorization": f"Bearer {key}", "Accept": "application/json"}
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    elif raw is not None:
        data = raw
        headers["Content-Type"] = content_type or "application/octet-stream"

    status, payload = http(method, BASE_URL + path, headers=headers, data=data, timeout=timeout)
    try:
        parsed = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, ValueError):
        raise TripoError(f"{method} {path}: HTTP {status}, non-JSON reply: {payload[:200]!r}")

    if status >= 400 or parsed.get("code", 0) != 0:
        detail = parsed.get("message") or parsed.get("msg") or parsed
        raise TripoError(f"{method} {path}: HTTP {status}, code={parsed.get('code')}, detail={detail}")
    return parsed.get("data") or {}


def upload_image(path: Path, key: str) -> str:
    """Upload one image with multipart/form-data and return its file_token."""
    suffix = path.suffix.lower()
    content_type = {".png": "image/png", ".webp": "image/webp"}.get(suffix, "image/jpeg")
    boundary = "----tripo" + uuid.uuid4().hex
    body = b"".join(
        [
            f"--{boundary}\r\n".encode(),
            f'Content-Disposition: form-data; name="file"; filename="{path.name}"\r\n'.encode(),
            f"Content-Type: {content_type}\r\n\r\n".encode(),
            path.read_bytes(),
            f"\r\n--{boundary}--\r\n".encode(),
        ]
    )
    last_error: TripoError | None = None
    for attempt in range(1, 4):
        try:
            data = api_json(
                "POST",
                "/files",
                key,
                raw=body,
                content_type=f"multipart/form-data; boundary={boundary}",
                timeout=180.0,
            )
            token = data.get("file_token")
            if not token:
                raise TripoError(f"upload {path.name}: reply has no file_token: {data}")
            return token
        except TripoError as exc:
            last_error = exc
            if "network error" not in str(exc) or attempt == 3:
                raise
            time.sleep(2 * attempt)
    raise last_error or TripoError(f"upload {path.name}: failed")


def create_task(token: str, key: str, args: argparse.Namespace) -> str:
    """Create one image-to-model task and return its task_id."""
    body: dict = {
        "input": token,
        "model": args.model,
        "texture": True,
        "pbr": not args.no_pbr,
        "texture_quality": args.texture_quality,
    }
    if args.geometry_quality != "standard":
        body["geometry_quality"] = args.geometry_quality
    if args.face_limit:
        body["face_limit"] = args.face_limit
    data = api_json("POST", "/generation/image-to-model", key, body=body)
    task_id = data.get("task_id")
    if not task_id:
        raise TripoError(f"create task: reply has no task_id: {data}")
    return task_id


def poll_task(task_id: str, key: str, interval: float, timeout: float) -> dict:
    """Wait for a task to finish. Returns the task object on success, raises on failure."""
    deadline = time.monotonic() + timeout
    last_status = None
    while True:
        try:
            data = api_json("GET", f"/tasks/{task_id}", key, timeout=60.0)
        except TripoError as exc:
            if "network error" not in str(exc) or time.monotonic() > deadline:
                raise
            time.sleep(interval)
            continue

        status = data.get("status")
        if status != last_status:
            log(f"task {task_id}: {status} ({data.get('progress', '?')}%)")
            last_status = status
        if status == "success":
            return data
        if status in BAD_STATUSES:
            code = data.get("error_code")
            message = data.get("error_message") or ""
            raise TripoError(f"task {task_id} {status}: error_code={code} {message}".strip())
        if time.monotonic() > deadline:
            raise TripoError(f"task {task_id}: still '{status}' after {timeout:.0f}s; run again to resume polling")
        time.sleep(interval)


def download_glb(url: str, dest: Path, retries: int = 3) -> int:
    """Download the GLB to dest (atomic), check the GLB header, return byte size."""
    part = dest.with_name(dest.name + ".part")
    last_error: TripoError | None = None
    for attempt in range(1, retries + 1):
        try:
            status, body = http("GET", url, timeout=300.0)
            if status != 200:
                raise TripoError(f"download HTTP {status}: {url}")
            if body[:4] != b"glTF":
                raise TripoError(f"download is not a GLB (starts with {body[:8]!r}): {url}")
            part.write_bytes(body)
            os.replace(part, dest)
            return len(body)
        except TripoError as exc:
            last_error = exc
            part.unlink(missing_ok=True)
            if attempt == retries:
                raise
            time.sleep(2 * attempt)
    raise last_error or TripoError("download failed")


class Manifest:
    """Thread-safe <out>/index.json with one entry per source image."""

    def __init__(self, path: Path, args: argparse.Namespace):
        self.path = path
        self.lock = threading.Lock()
        self.data = {"generator": "tools/tripo_images_to_3d.py", "api_base": BASE_URL, "model": args.model, "images": {}}
        if path.exists():
            try:
                loaded = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(loaded.get("images"), dict):
                    self.data["images"] = loaded["images"]
            except (ValueError, OSError):
                pass
        self.data["model"] = args.model

    def get(self, source: str) -> dict:
        with self.lock:
            return dict(self.data["images"].get(source, {}))

    def set(self, source: str, entry: dict) -> None:
        with self.lock:
            self.data["images"][source] = entry
            self.data["images"] = dict(sorted(self.data["images"].items(), key=lambda kv: natural_key(kv[0])))
            tmp = self.path.with_name(self.path.name + ".tmp")
            tmp.write_text(json.dumps(self.data, indent=2) + "\n", encoding="utf-8")
            os.replace(tmp, self.path)


def process_one(path: Path, args: argparse.Namespace, key: str, manifest: Manifest) -> tuple[str, str]:
    """Run upload -> create -> poll -> download for one image. Returns (source, message)."""
    source = path.name
    out_path = args.out / f"{path.stem}.glb"
    entry = manifest.get(source)

    if not args.force and out_path.exists() and out_path.stat().st_size > 12 and entry.get("status") == "done":
        log(f"[skip] {source}: {out_path} already done")
        return source, "skipped"

    task_id = None
    if not args.force and entry.get("task_id") and entry.get("status") not in DONE_STATUSES:
        task_id = entry["task_id"]
        log(f"[resume] {source}: task {task_id}")
    elif entry.get("status") in BAD_STATUSES and entry.get("task_id"):
        log(f"[retry] {source}: previous task {entry['task_id']} {entry['status']}")

    try:
        if not task_id:
            token = upload_image(path, key)
            task_id = create_task(token, key, args)
            entry = {"source": source, "task_id": task_id, "status": "queued", "output": str(out_path)}
            manifest.set(source, entry)
            log(f"[new] {source}: task {task_id}")

        try:
            data = poll_task(task_id, key, args.poll_interval, args.timeout)
        except TripoError as exc:
            failed = dict(entry, source=source, task_id=task_id, status="failed", error=str(exc))
            manifest.set(source, failed)
            raise

        outputs = data.get("output") or {}
        url = outputs.get("model_url")
        if not url:
            message = f"task {task_id} has no model_url (files_expired={data.get('files_expired')})"
            manifest.set(source, dict(entry, source=source, task_id=task_id, status="failed", error=message))
            raise TripoError(message)

        size = download_glb(url, out_path)
        manifest.set(
            source,
            {
                "source": source,
                "task_id": task_id,
                "status": "done",
                "output": str(out_path),
                "bytes": size,
                "rendered_image_url": outputs.get("rendered_image_url"),
                "credits_consumed": data.get("credits_consumed"),
                "cost_amount": data.get("cost_amount"),
                "completed_at": data.get("completed_at"),
            },
        )
        log(f"[done] {source}: {out_path} ({size / 1e6:.1f} MB)")
        return source, "done"
    except TripoError:
        raise


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Batch-convert GANESHJI images to 360-degree GLB models with the Tripo AI API.")
    parser.add_argument("--src", default=".", help="folder that holds the source images (default: project root)")
    parser.add_argument("--pattern", default="GANESHJI*.JPG", help="glob for the source images (default: GANESHJI*.JPG)")
    parser.add_argument("--out", default="models-360", help="output folder for GLB files and index.json (default: models-360)")
    parser.add_argument("--model", default="v3.5-20261108", help="Tripo model version (default: v3.5-20261108, H3.5)")
    parser.add_argument("--texture-quality", choices=["fast", "standard", "detailed", "extreme"], default="detailed", help="texture quality (default: detailed; extreme costs more)")
    parser.add_argument("--geometry-quality", choices=["standard", "detailed"], default="standard", help="geometry quality (default: standard)")
    parser.add_argument("--face-limit", type=int, default=None, help="maximum triangle count (default: adaptive)")
    parser.add_argument("--no-pbr", action="store_true", help="turn PBR material maps off")
    parser.add_argument("--concurrency", type=int, default=3, help="parallel tasks (default: 3)")
    parser.add_argument("--poll-interval", type=float, default=10.0, help="seconds between status checks (default: 10)")
    parser.add_argument("--timeout", type=float, default=900.0, help="seconds to wait for one task (default: 900)")
    parser.add_argument("--force", action="store_true", help="regenerate images that are already done")
    parser.add_argument("--limit", type=int, default=0, help="only process the first N images (0 = all)")
    parser.add_argument("--dry-run", action="store_true", help="list the images and settings, call no API")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    args.out = Path(args.out)
    src = Path(args.src)

    images = sorted((p for p in src.glob(args.pattern) if p.is_file()), key=lambda p: natural_key(p.stem))
    if args.limit > 0:
        images = images[: args.limit]

    print(f"Source folder : {src.resolve()}")
    print(f"Images found  : {len(images)}")
    for path in images:
        print(f"  - {path.name} ({path.stat().st_size / 1e6:.2f} MB)")
    print(f"Output folder : {args.out.resolve()}")
    print(f"Model         : {args.model}")
    print(f"Texture       : quality={args.texture_quality}, pbr={not args.no_pbr}")
    print(f"Geometry      : quality={args.geometry_quality}, face_limit={args.face_limit or 'adaptive'}")
    print(f"Concurrency   : {args.concurrency}")

    if not images:
        print("No images matched. Check --src and --pattern.", file=sys.stderr)
        return 1
    if args.dry_run:
        print("Dry run: no API calls made.")
        return 0

    key = os.environ.get(ENV_KEY, "").strip()
    if not key:
        print(f"Error: environment variable {ENV_KEY} is not set. Export your Tripo API key first.", file=sys.stderr)
        return 2

    args.out.mkdir(parents=True, exist_ok=True)
    manifest = Manifest(args.out / "index.json", args)

    started = time.monotonic()
    failures: dict[str, str] = {}
    results: dict[str, str] = {}
    workers = max(1, min(args.concurrency, len(images)))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(process_one, path, args, key, manifest): path.name for path in images}
        for future in as_completed(futures):
            name = futures[future]
            try:
                source, status = future.result()
                results[source] = status
            except TripoError as exc:
                failures[name] = str(exc)
                log(f"[FAIL] {name}: {exc}")
            except Exception as exc:  # keep the batch running for the other images
                failures[name] = f"{type(exc).__name__}: {exc}"
                log(f"[FAIL] {name}: {failures[name]}")

    done = sum(1 for s in results.values() if s == "done")
    skipped = sum(1 for s in results.values() if s == "skipped")
    print("\nSummary")
    print(f"  done    : {done}")
    print(f"  skipped : {skipped}")
    print(f"  failed  : {len(failures)}")
    for name, reason in sorted(failures.items(), key=lambda kv: natural_key(kv[0])):
        print(f"  - {name}: {reason}")
    print(f"  elapsed : {time.monotonic() - started:.1f}s")
    print(f"  manifest: {(args.out / 'index.json').resolve()}")
    if failures:
        print("Run the same command again to retry only the failed images.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
