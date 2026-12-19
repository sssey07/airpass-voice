# -*- coding: utf-8 -*-
"""
web_server.py — 마음On 시니어케어 v4.2 프로 PC 통합패키지 정적 웹 서버
------------------------------------------------------------------
· http://127.0.0.1:8080/ 에서 v4.0 프로 웹앱(통합UI · 리모컨 V2 · 건강체크 ·
  두뇌놀이 · 할머니비서 · 오프라인 MediaPipe 내장 · HDMI/무선/QR 보조 모니터)을
  그대로 서빙합니다.
· file:// 로 열 때 막히는 카메라(getUserMedia)·마이크·Service Worker·ES 모듈(func)
  ·localStorage·오프라인 MediaPipe(WASM/.task) 가 모두 정상 동작하도록 보안 컨텍스트
  (http://127.0.0.1 = localhost 예외)에서 실행합니다.
· v4.0 신규 API
    GET  /api/grandma-memory          → grandma_memory.json (최근 대화 100 + 영구 기억)
    POST /api/grandma-memory          → grandma_memory.json 영구 저장
    POST /api/launch-airpass-original → 에어패스 오리지날 루트(exe·bat·폴더·URL) 실행
    POST /api/open-wireless-display   → (v4.2) Windows 무선 디스플레이 연결 창(Win+K) 자동 실행
                                        1순위 Win+K 단축키 입력(ctypes keybd_event) → 2순위 ms-settings URI
                                        비Windows(리눅스 검증)는 { ok:true, simulated:true, action:... } 안전 응답
· 오프라인 MediaPipe 내장 파일 MIME: .wasm → application/wasm · .task → application/octet-stream
· IR 브릿지(8765)는 bridge_server.py가 따로 담당합니다.

실행:
    python web_server.py --port 8080 --host 127.0.0.1
종료: Ctrl+C
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

APP_VERSION = "4.3.1-PC"

if getattr(sys, "frozen", False):
    BASE_DIR = os.path.dirname(os.path.abspath(sys.executable))
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))

STATIC_MIME = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
    ".task": "application/octet-stream",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
}

NO_CACHE_EXT = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".webmanifest", ".txt"}
USER_LOG_FILE = os.path.join(BASE_DIR, "maeum_on_user_logs.txt")
GRANDMA_MEMORY_FILE = os.path.join(BASE_DIR, "grandma_memory.json")
MEMORY_LOCK = threading.Lock()


def _shutdown_server():
    time.sleep(0.2)
    os._exit(0)


def _load_grandma_memory() -> dict:
    data = {"history": [], "permanent": [], "updatedAt": 0}
    try:
        with open(GRANDMA_MEMORY_FILE, "r", encoding="utf-8") as f:
            saved = json.load(f)
        if isinstance(saved, dict):
            if isinstance(saved.get("history"), list):
                data["history"] = saved["history"][-100:]
            if isinstance(saved.get("permanent"), list):
                data["permanent"] = saved["permanent"]
            data["updatedAt"] = saved.get("updatedAt") or 0
    except Exception:
        pass
    return data


def _save_grandma_memory(payload: dict) -> dict:
    with MEMORY_LOCK:
        cur = _load_grandma_memory()
        history = payload.get("history")
        permanent = payload.get("permanent")
        if isinstance(history, list):
            cur["history"] = history[-100:]
        if isinstance(permanent, list):
            seen = set()
            merged = []
            for p in list(cur.get("permanent") or []) + list(permanent):
                if not isinstance(p, dict) or not p.get("text"):
                    continue
                if p["text"] in seen:
                    continue
                seen.add(p["text"])
                merged.append(p)
            cur["permanent"] = merged
        cur["updatedAt"] = payload.get("updatedAt") or int(time.time() * 1000)
        tmp = GRANDMA_MEMORY_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(cur, f, ensure_ascii=False, indent=1)
        os.replace(tmp, GRANDMA_MEMORY_FILE)
        return cur


def launch_airpass_original(target: str) -> dict:
    """에어패스 오리지날 루트 실행 — URL · exe · bat · 폴더 · html"""
    target = str(target or "").strip().strip('"')
    if not target:
        return {"ok": False, "error": "경로 또는 URL이 비어 있습니다."}
    if re.match(r"^https?://", target, re.I):
        try:
            webbrowser.open(target)
        except Exception:
            pass
        return {"ok": True, "kind": "url", "url": target, "message": "에어패스 오리지날 주소를 열었습니다."}
    if "://" in target:
        return {"ok": False, "error": "딥링크는 안드로이드 앱에서만 바로 열 수 있습니다."}
    path = os.path.expanduser(target)
    if not os.path.isabs(path):
        path = os.path.join(BASE_DIR, path)
    path = os.path.normpath(path)
    if not os.path.exists(path):
        return {"ok": False, "error": "경로를 찾을 수 없습니다: " + path}
    try:
        ext = os.path.splitext(path)[1].lower()
        if os.path.isdir(path):
            cands = sorted(f for f in os.listdir(path) if f.lower().endswith((".exe", ".bat", ".cmd")))
            if cands:
                path = os.path.join(path, cands[0])
                ext = os.path.splitext(path)[1].lower()
            elif sys.platform.startswith("win"):
                os.startfile(path)  # type: ignore[attr-defined]
                return {"ok": True, "kind": "folder", "message": "폴더를 열었습니다: " + path}
            else:
                return {"ok": False, "error": "폴더 안에 실행 파일(.exe/.bat)이 없습니다: " + path}
        if ext in (".html", ".htm"):
            url = "file:///" + path.replace("\\", "/").lstrip("/")
            try:
                webbrowser.open(url)
            except Exception:
                pass
            return {"ok": True, "kind": "html", "url": url, "message": "에어패스 오리지날 페이지를 열었습니다."}
        if sys.platform.startswith("win"):
            os.startfile(path)  # type: ignore[attr-defined]
        else:
            subprocess.Popen([path], cwd=os.path.dirname(path) or None)
        return {"ok": True, "kind": "file", "message": "에어패스 오리지날을 실행했습니다: " + os.path.basename(path)}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}


WIRELESS_DISPLAY_URI = "ms-settings-connectabledevices:devicediscovery"
WIRELESS_DISPLAY_HOTKEY = "Win+K"


def open_wireless_display() -> dict:
    """v4.2: 마음On 테이블(PC)에서 [📡 무선 디스플레이 창 바로 열기 (Win+K)] 버튼 → Windows 무선 디스플레이 연결 창 열기.

    시니어 테이블은 가상키보드만 있어 Win+K 를 직접 누를 수 없으므로 이 API 가 대신 실행한다.
      · Windows 1순위: Win + K 단축키 자동 입력 (ctypes keybd_event VK_LWIN + 'K') — 무선 디스플레이 목록 창이 바로 뜬다
      · Windows 2순위: os.startfile("ms-settings-connectabledevices:devicediscovery") — Windows 10/11 연결 설정 패널
      · Windows 3순위: PowerShell Start-Process 로 같은 ms-settings URI 열기
      · 비Windows(리눅스 검증용): 실제 입력 없이 { ok: True, simulated: True, action: ... } 안전 응답
    """
    if not sys.platform.startswith("win"):
        return {
            "ok": True,
            "simulated": True,
            "platform": sys.platform,
            "action": WIRELESS_DISPLAY_URI,
            "hotkey": WIRELESS_DISPLAY_HOTKEY,
            "method": "simulated",
            "message": "Windows에서만 무선 디스플레이 창을 직접 엽니다. (검증 시뮬레이션 — Win+K)",
        }

    # 1) Win + K 단축키 자동 입력 (VK_LWIN + 'K')
    err1 = ""
    try:
        import ctypes  # noqa: PLC0415
        user32 = ctypes.windll.user32  # type: ignore[attr-defined]
        VK_LWIN, VK_K, KEYUP = 0x5B, 0x4B, 0x0002
        user32.keybd_event(VK_LWIN, 0, 0, 0)
        time.sleep(0.05)
        user32.keybd_event(VK_K, 0, 0, 0)
        time.sleep(0.05)
        user32.keybd_event(VK_K, 0, KEYUP, 0)
        time.sleep(0.03)
        user32.keybd_event(VK_LWIN, 0, KEYUP, 0)
        return {
            "ok": True,
            "simulated": False,
            "platform": "win32",
            "action": WIRELESS_DISPLAY_URI,
            "hotkey": WIRELESS_DISPLAY_HOTKEY,
            "method": "win+k keybd_event",
            "message": "무선 디스플레이 연결 창(Win+K)을 열었습니다. 목록에서 TV를 골라 주세요.",
        }
    except Exception as exc:  # noqa: BLE001
        err1 = str(exc)

    # 2) ms-settings-connectabledevices:devicediscovery URI (Windows 10/11)
    err2 = ""
    try:
        os.startfile(WIRELESS_DISPLAY_URI)  # type: ignore[attr-defined]
        return {
            "ok": True,
            "simulated": False,
            "platform": "win32",
            "action": WIRELESS_DISPLAY_URI,
            "hotkey": WIRELESS_DISPLAY_HOTKEY,
            "method": "ms-settings startfile",
            "message": "무선 디스플레이 연결 설정을 열었습니다. 목록에서 TV를 골라 주세요.",
        }
    except Exception as exc:  # noqa: BLE001
        err2 = str(exc)

    # 3) PowerShell Start-Process
    err3 = ""
    try:
        ps = "Start-Process '" + WIRELESS_DISPLAY_URI + "'"
        subprocess.Popen(
            ["powershell", "-NoProfile", "-Command", ps],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        return {
            "ok": True,
            "simulated": False,
            "platform": "win32",
            "action": WIRELESS_DISPLAY_URI,
            "hotkey": WIRELESS_DISPLAY_HOTKEY,
            "method": "powershell ms-settings",
            "message": "무선 디스플레이 연결 설정을 열었습니다. 목록에서 TV를 골라 주세요.",
        }
    except Exception as exc:  # noqa: BLE001
        err3 = str(exc)

    return {
        "ok": False,
        "platform": "win32",
        "action": WIRELESS_DISPLAY_URI,
        "hotkey": WIRELESS_DISPLAY_HOTKEY,
        "error": "Win+K 단축키·무선 디스플레이 설정 열기에 모두 실패했습니다: " + " / ".join(x for x in (err1, err2, err3) if x),
    }


class WebHandler(BaseHTTPRequestHandler):
    server_version = "MaeumOnWeb/" + APP_VERSION

    def log_message(self, format, *args):  # noqa: A002
        # 콘솔 창을 더럽히지 않도록 조용히 동작합니다.
        pass

    def _send_json(self, code: int, payload: dict):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        try:
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _resolve_path(self, url_path: str):
        rel = unquote(url_path.lstrip("/"))
        parts = [p for p in rel.replace("\\", "/").split("/") if p not in ("", ".")]
        if any(p == ".." for p in parts) or any(":" in p for p in parts):
            return None
        target = os.path.join(BASE_DIR, *parts) if parts else os.path.join(BASE_DIR, "index.html")
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        real_base = os.path.realpath(BASE_DIR)
        real_target = os.path.realpath(target)
        if not (real_target == real_base or real_target.startswith(real_base + os.sep)):
            return None
        return real_target

    def _send_file(self, file_path: str, head_only: bool = False):
        if not os.path.isfile(file_path):
            return self._send_json(404, {"ok": False, "error": "Not found"})
        try:
            stat = os.stat(file_path)
            with open(file_path, "rb") as f:
                raw = f.read()
        except Exception:
            return self._send_json(404, {"ok": False, "error": "Not found"})
        ext = os.path.splitext(file_path)[1].lower()
        mime = STATIC_MIME.get(ext, "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(raw)))
        if ext == ".wasm":
            self.send_header("Cache-Control", "public, max-age=86400")
        elif ext == ".task":
            self.send_header("Cache-Control", "public, max-age=86400")
        elif os.path.basename(file_path).lower() == "sw.js":
            self.send_header("Cache-Control", "no-store")
        elif ext in NO_CACHE_EXT:
            self.send_header("Cache-Control", "no-cache")
        else:
            self.send_header("Cache-Control", "public, max-age=3600")
        self.send_header("Last-Modified", self.date_time_string(stat.st_mtime))
        self.end_headers()
        if not head_only:
            try:
                self.wfile.write(raw)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, POST, OPTIONS")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self):
        path = urlsplit(self.path).path
        if path == "/health":
            return self._send_json(200, {"ok": True, "version": APP_VERSION, "module": "web_server"})
        target = self._resolve_path(path)
        if target is None:
            return self._send_json(403, {"ok": False, "error": "Forbidden"})
        return self._send_file(target, head_only=True)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/health":
            return self._send_json(200, {"ok": True, "version": APP_VERSION, "module": "web_server"})
        if path == "/api/grandma-memory":
            data = _load_grandma_memory()
            return self._send_json(200, {"ok": True, "history": data["history"], "permanent": data["permanent"], "updatedAt": data["updatedAt"]})
        target = self._resolve_path(path)
        if target is None:
            return self._send_json(403, {"ok": False, "error": "Forbidden"})
        return self._send_file(target)

    def do_POST(self):
        path = urlsplit(self.path).path
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length > 20 * 1024 * 1024:
            return self._send_json(413, {"ok": False, "error": "Too large"})
        raw = self.rfile.read(length) if length > 0 else b""
        try:
            if path == "/api/save-log-txt":
                text = raw.decode("utf-8", errors="ignore")
                with open(USER_LOG_FILE, "w", encoding="utf-8") as f:
                    f.write(text)
                return self._send_json(200, {"ok": True, "saved": os.path.basename(USER_LOG_FILE)})
            if path == "/api/grandma-memory":
                try:
                    payload = json.loads(raw.decode("utf-8", errors="ignore") or "{}")
                except Exception:
                    payload = {}
                if not isinstance(payload, dict):
                    payload = {}
                saved = _save_grandma_memory(payload)
                return self._send_json(200, {"ok": True, "saved": os.path.basename(GRANDMA_MEMORY_FILE), "history": len(saved["history"]), "permanent": len(saved["permanent"])})
            if path == "/api/launch-airpass-original":
                try:
                    payload = json.loads(raw.decode("utf-8", errors="ignore") or "{}")
                except Exception:
                    payload = {}
                target = ""
                if isinstance(payload, dict):
                    target = payload.get("path") or payload.get("target") or ""
                res = launch_airpass_original(target)
                return self._send_json(200 if res.get("ok") else 400, res)
            if path == "/api/open-wireless-display":
                res = open_wireless_display()
                return self._send_json(200 if res.get("ok") else 500, res)
            if path == "/api/shutdown":
                self._send_json(200, {"ok": True, "closing": True})
                threading.Thread(target=_shutdown_server, daemon=True).start()
                return
        except Exception as exc:  # noqa: BLE001
            return self._send_json(500, {"ok": False, "error": str(exc)})
        return self._send_json(404, {"ok": False, "error": "Unknown endpoint"})


class WebServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def handle_error(self, request, client_address):
        pass


def main():
    parser = argparse.ArgumentParser(description="마음On v4.2 프로 PC 정적 웹 서버")
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    try:
        server = WebServer((args.host, args.port), WebHandler)
    except OSError as exc:
        print(f"[안내] {args.host}:{args.port} 웹 서버를 시작하지 못했습니다: {exc}", flush=True)
        print("       이미 마음On 웹 서버가 실행 중이면 그대로 사용하시면 됩니다.", flush=True)
        return 0
    print(f"마음On 시니어케어 v{APP_VERSION} 웹 서버 running on http://{args.host}:{args.port}", flush=True)
    print(f"  · 문서 폴더: {BASE_DIR}", flush=True)
    print("  · 종료: Ctrl+C", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
