#!/usr/bin/env python3
"""MealLens local food-scan analyzer.

Apple Foundation Models do not run on this Linux workstation. This service
is the 3090 stand-in: same JSON contract the Capacitor CloudAnalyzer already
POSTs to (raw image body → {items: FoodItem[]}).

On-device Apple Intelligence stays the iPhone production path
(FoundationModelsAnalyzer plugin). This is the Linux/dev/fallback path.

Does not auto-log meals. The app confirm sheet is the user gate. Every
scan is appended to ~/Docs/meallens-scans/ for Grok review of model quality.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import traceback
import urllib.error
import urllib.request
import uuid
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    from pillow_heif import register_heif_opener

    register_heif_opener()
except Exception:  # noqa: BLE001
    register_heif_opener = None  # type: ignore[assignment]

from PIL import Image

HOST = os.environ.get("MEALLENS_ANALYZE_HOST", "127.0.0.1")
PORT = int(os.environ.get("MEALLENS_ANALYZE_PORT", "18787"))
OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
MODEL = os.environ.get("MEALLENS_VL_MODEL", "qwen2.5vl:7b")
TIMEOUT = int(os.environ.get("MEALLENS_ANALYZE_TIMEOUT", "180"))
LOG_DIR = Path(os.environ.get("MEALLENS_SCAN_LOG", "/home/will/Docs/meallens-scans"))
CT = ZoneInfo("America/Chicago")
APPLE_URL = os.environ.get(
    "MEALLENS_APPLE_URL",
    "http://100.105.245.115:18786/analyze",
).rstrip("/")
APPLE_CONNECT_TIMEOUT = float(os.environ.get("MEALLENS_APPLE_CONNECT_TIMEOUT", "2"))
APPLE_READ_TIMEOUT = float(os.environ.get("MEALLENS_APPLE_READ_TIMEOUT", "90"))
# Phone fallback is the 3090. The Mac Apple hop is weaker on mixed plates
# (missed the chicken on the fixture) and is not on-device iPhone FM.
# Opt in with MEALLENS_PREFER_APPLE=1 for the Mac eval path only.
PREFER_APPLE = os.environ.get("MEALLENS_PREFER_APPLE", "0") == "1"

PROMPT = """You are MealLens. Identify every distinct food item on this plate and estimate nutrition.

Return ONLY a JSON object:
{"items":[{"name":"string","emoji":"one emoji or empty","calories":int,"protein":number,"carbs":number,"fat":number,"confidence":number}]}

Rules:
- calories are kcal for the visible portion, integer.
- protein, carbs, fat are grams, >= 0.
- confidence is 0..1.
- 1 to 8 items. Skip utensils, plates, napkins, drinks unless they are clearly caloric (soda, juice, beer, latte).
- If the photo is not food, return {"items":[]}.
- Do not invent brands. Prefer generic names ("grilled chicken breast", "white rice").
- Numbers must be physically plausible for the visible serving.
"""


def _now() -> str:
    return datetime.now(CT).strftime("%Y-%m-%d %H:%M CT")


def log_scan(record: dict) -> None:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    day = datetime.now(CT).strftime("%Y-%m-%d")
    path = LOG_DIR / f"{day}.jsonl"
    with path.open("a") as fh:
        fh.write(json.dumps(record) + "\n")
    queue = LOG_DIR / "QUEUE.md"
    if not queue.exists():
        queue.write_text("# MealLens 3090 scan log. User already confirms in-app. Review quality here.\n")
    items = record.get("items") or []
    names = ", ".join(i.get("name", "?") for i in items) or "(none)"
    with queue.open("a") as fh:
        fh.write(
            f"\n## {record.get('ts')} — {record.get('model')} {record.get('latency_ms')}ms\n"
            f"- items: {names}\n"
            f"- kcal: {sum(int(i.get('calories') or 0) for i in items)}\n"
            f"- ok: {record.get('ok')}\n"
        )


def clamp_item(raw: object, idx: int) -> dict | None:
    if not isinstance(raw, dict):
        return None
    name = str(raw.get("name") or "").strip()
    if not name:
        return None
    def num(key: str, default: float = 0.0) -> float:
        try:
            return float(raw.get(key, default))
        except (TypeError, ValueError):
            return default
    calories = max(0, int(round(num("calories"))))
    protein = max(0.0, num("protein"))
    carbs = max(0.0, num("carbs"))
    fat = max(0.0, num("fat"))
    conf = num("confidence", 0.5)
    conf = 0.0 if conf < 0 else 1.0 if conf > 1 else conf
    emoji = str(raw.get("emoji") or "").strip()
    item = {
        "id": str(raw.get("id") or f"local-vl-{uuid.uuid4().hex[:10]}-{idx}"),
        "name": name[:80],
        "calories": calories,
        "protein": round(protein, 1),
        "carbs": round(carbs, 1),
        "fat": round(fat, 1),
        "confidence": round(conf, 2),
    }
    if emoji:
        item["emoji"] = emoji[:4]
    return item


def parse_items(text: str) -> list[dict]:
    blob = text.strip()
    if blob.startswith("```"):
        blob = re.sub(r"^```(?:json)?\s*", "", blob)
        blob = re.sub(r"\s*```$", "", blob)
    try:
        data = json.loads(blob)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", blob, re.DOTALL)
        if not m:
            raise ValueError("model did not return JSON")
        data = json.loads(m.group(0))
    raw_items = data.get("items") if isinstance(data, dict) else data
    if not isinstance(raw_items, list):
        raise ValueError("JSON missing items[]")
    out = []
    for i, raw in enumerate(raw_items[:8]):
        item = clamp_item(raw, i)
        if item:
            out.append(item)
    return out


def sniff_kind(raw: bytes) -> str:
    if raw[:3] == b"\xff\xd8\xff":
        return "jpeg"
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "webp"
    if len(raw) > 12 and raw[4:8] == b"ftyp" and raw[8:12] in (
        b"heic", b"heix", b"heif", b"mif1", b"msf1", b"avif",
    ):
        return "heic"
    return "unknown"


def prepare_jpeg(raw: bytes, max_edge: int = 1280) -> tuple[bytes, dict]:
    """Decode any common phone format and emit a JPEG Ollama will accept.

    iPhone camera/library files are often HEIC (~3MB). Ollama 400s on those.
    """
    kind = sniff_kind(raw)
    im = Image.open(BytesIO(raw))
    im = im.convert("RGB")
    w, h = im.size
    im.thumbnail((max_edge, max_edge))
    out = BytesIO()
    im.save(out, format="JPEG", quality=85, optimize=True)
    jpeg = out.getvalue()
    return jpeg, {
        "in_kind": kind,
        "in_bytes": len(raw),
        "in_px": f"{w}x{h}",
        "out_bytes": len(jpeg),
        "out_px": f"{im.size[0]}x{im.size[1]}",
    }


def save_failed_body(raw: bytes, rec: dict) -> None:
    fail_dir = LOG_DIR / "failed"
    fail_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(CT).strftime("%Y%m%d-%H%M%S")
    path = fail_dir / f"{stamp}.bin"
    path.write_bytes(raw[:12_000_000])
    rec["failed_path"] = str(path)
    rec["in_kind"] = sniff_kind(raw)


def apple_reachable() -> bool:
    if not APPLE_URL:
        return False
    health = APPLE_URL.rsplit("/", 1)[0] + "/health"
    try:
        req = urllib.request.Request(health, method="GET")
        with urllib.request.urlopen(req, timeout=APPLE_CONNECT_TIMEOUT) as resp:
            data = json.loads(resp.read())
        return bool(data.get("ok"))
    except Exception:
        return False


def apple_analyze(image_bytes: bytes, content_type: str) -> dict:
    req = urllib.request.Request(
        APPLE_URL,
        data=image_bytes,
        headers={"Content-Type": content_type or "application/octet-stream"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=APPLE_READ_TIMEOUT) as resp:
        payload = json.loads(resp.read())
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        raise ValueError("apple analyzer returned malformed JSON")
    items = []
    for i, raw in enumerate(payload["items"][:8]):
        item = clamp_item(raw, i)
        if item:
            items.append(item)
    return {
        "items": items,
        "modelId": payload.get("modelId") or "apple-mac-v1",
        "latencyMs": payload.get("latencyMs"),
    }


def ollama_analyze(image_b64: str) -> tuple[list[dict], str]:
    body = json.dumps({
        "model": MODEL,
        "messages": [{
            "role": "user",
            "content": PROMPT,
            "images": [image_b64],
        }],
        "stream": False,
        "format": "json",
        "options": {"temperature": 0.1, "num_ctx": 4096},
    }).encode()
    req = urllib.request.Request(
        f"{OLLAMA}/api/chat",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            payload = json.loads(resp.read())
    except urllib.error.HTTPError as e:
        detail = e.read()[:400].decode("utf-8", "replace")
        raise RuntimeError(f"ollama HTTP {e.code}: {detail}") from e
    raw = (payload.get("message") or {}).get("content") or payload.get("response") or ""
    return parse_items(raw), raw


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: object) -> None:
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _json(self, code: int, obj: dict) -> None:
        data = json.dumps(obj).encode()
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        if self.path.split("?")[0] in ("/health", "/"):
            apple = apple_reachable()
            self._json(200, {
                "ok": True,
                "model": MODEL,
                "id": "apple-mac-v1" if apple and PREFER_APPLE else "local-vl-v1",
                "apple": apple,
                "prefer_apple": PREFER_APPLE,
                "apple_url": APPLE_URL,
            })
            return
        self._json(404, {"error": "not found"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path.split("?")[0] != "/analyze":
            self._json(404, {"error": "not found"})
            return
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 12_000_000:
            self._json(400, {"error": "image body required (max 12MB)"})
            return
        raw = self.rfile.read(length)
        ctype = self.headers.get("Content-Type") or "application/octet-stream"
        started = time.monotonic()
        used = None
        rec_prep: dict = {"in_kind": sniff_kind(raw), "in_bytes": length}
        try:
            if PREFER_APPLE and apple_reachable():
                used = "apple-mac-v1"
                result = apple_analyze(raw, ctype)
                items = result["items"]
                model_id = result["modelId"]
            else:
                used = MODEL
                import base64
                jpeg, rec_prep = prepare_jpeg(raw)
                b64 = base64.b64encode(jpeg).decode("ascii")
                items, _model_raw = ollama_analyze(b64)
                model_id = "local-vl-v1"
            latency = int((time.monotonic() - started) * 1000)
            rec = {
                "ts": _now(),
                "ok": True,
                "model": used,
                "latency_ms": latency,
                "items": items,
                "bytes": length,
                **rec_prep,
            }
            log_scan(rec)
            self._json(200, {"items": items, "modelId": model_id, "latencyMs": latency})
        except Exception as e:  # noqa: BLE001
            if used == "apple-mac-v1":
                try:
                    import base64
                    jpeg, rec_prep = prepare_jpeg(raw)
                    b64 = base64.b64encode(jpeg).decode("ascii")
                    items, _model_raw = ollama_analyze(b64)
                    latency = int((time.monotonic() - started) * 1000)
                    rec = {
                        "ts": _now(),
                        "ok": True,
                        "model": MODEL,
                        "via": "apple-failed-then-3090",
                        "apple_error": str(e),
                        "latency_ms": latency,
                        "items": items,
                        "bytes": length,
                        **rec_prep,
                    }
                    log_scan(rec)
                    self._json(200, {"items": items, "modelId": "local-vl-v1", "latencyMs": latency})
                    return
                except Exception as e2:  # noqa: BLE001
                    e = e2
            latency = int((time.monotonic() - started) * 1000)
            rec = {
                "ts": _now(),
                "ok": False,
                "model": used or "none",
                "latency_ms": latency,
                "error": str(e),
                "trace": traceback.format_exc()[-800:],
                "bytes": length,
                **rec_prep,
            }
            save_failed_body(raw, rec)
            log_scan(rec)
            self._json(503, {"error": str(e), "items": None})


def main() -> int:
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"meallens-analyze listening on http://{HOST}:{PORT}/analyze model={MODEL}", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
