# -*- coding: utf-8 -*-
"""
bridge_server.py (v2.3-pwa) — 마음온 큰 글씨 통합 TV 리모컨 + 안드로이드 PWA 서버
NT-IRTX Ver 7.0 USB 전용 + 설정/로그 JSON 영구 저장 + SmartThings 중계 + PWA 정적 파일 제공
실행: python bridge_server.py --port 8765
  · 기본으로 0.0.0.0(같은 와이파이의 폰·태블릿)에 열립니다. PC에서만 쓰려면 --host 127.0.0.1
  · 안드로이드에서 http://<PC_IP>:8765 로 접속하면 PWA 화면과 IR 브릿지를 한 번에 쓸 수 있습니다.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

try:
    import serial  # type: ignore
except ImportError:
    serial = None


APP_BRAND_NAME = "마음온"
ST_BASE = "https://api.smartthings.com"
STATIC_MIME = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
}

if getattr(sys, "frozen", False):
    BASE_DIR = os.path.dirname(os.path.abspath(sys.executable))
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))

INDEX_HTML_PATH = os.path.join(BASE_DIR, "index.html")
CONFIG_FILE_PATH = os.path.join(BASE_DIR, "maeumon_config.json")
LOGS_FILE_PATH = os.path.join(BASE_DIR, "maeumon_logs.json")

SERIAL_LOCK = threading.Lock()
IO_LOCK = threading.Lock()
OPEN_SERIALS: dict[str, object] = {}

SAMSUNG_COMMANDS = {
    "power_on": "0x2", "power_off": "0x2", "mute": "0xF",
    "vol_up": "0x7", "vol_down": "0xB",
    "ch_up": "0x12", "ch_down": "0x10", "ch_prev": "0x58",
    "ok": "0x68", "input": "0x1",
    "input_tv": "0x1", "input_hdmi1": "0xA0", "input_hdmi2": "0xA1",
    "input_hdmi3": "0xA2", "input_hdmi4": "0xA3", "input_dvi": "0xB0", "input_vga": "0xB1",
    "digits": {
        "0": "0x11", "1": "0x4", "2": "0x5", "3": "0x6", "4": "0x8",
        "5": "0x9", "6": "0xA", "7": "0xC", "8": "0xD", "9": "0xE",
    },
}

NT_IRTX_PROFILES: dict[str, dict] = {
    "samsung_707_ok": {"maker": "SAMSUNG", "addr": "0x707", **SAMSUNG_COMMANDS},
    "samsung_lg": {"maker": "SAMSUNGLG", "addr": "0x7", **SAMSUNG_COMMANDS},
    "samsung_std": {"maker": "SAMSUNG", "addr": "0x7", **SAMSUNG_COMMANDS},
    "lg_tv": {
        "maker": "LG", "addr": "0x4",
        "power_on": "0x8", "power_off": "0x8", "mute": "0x9",
        "vol_up": "0x2", "vol_down": "0x3",
        "ch_up": "0x0", "ch_down": "0x1", "ch_prev": "0x28",
        "ok": "0x44", "input": "0xB",
        "input_tv": "0xB", "input_hdmi1": "0xC6", "input_hdmi2": "0xCC",
        "input_hdmi3": "0xE9", "input_hdmi4": "0xDA", "input_dvi": "0xC7", "input_vga": "0xC8",
        "digits": {
            "0": "0x10", "1": "0x11", "2": "0x12", "3": "0x13", "4": "0x14",
            "5": "0x15", "6": "0x16", "7": "0x17", "8": "0x18", "9": "0x19",
        },
    },
    "smb_universal": {
        "maker": "NEC", "addr": "0x0",
        "power_on": "0x45", "power_off": "0x45", "mute": "0x47",
        "vol_up": "0x15", "vol_down": "0x7",
        "ch_up": "0x46", "ch_down": "0x44", "ch_prev": "0x43",
        "ok": "0x40", "input": "0x43",
        "input_tv": "0x43", "input_hdmi1": "0x1", "input_hdmi2": "0x2",
        "input_hdmi3": "0x3", "input_hdmi4": "0x4", "input_dvi": "0x5", "input_vga": "0x6",
        "digits": {
            "0": "0x16", "1": "0xC", "2": "0x18", "3": "0x5E", "4": "0x8",
            "5": "0x1C", "6": "0x5A", "7": "0x42", "8": "0x52", "9": "0x4A",
        },
    },
    "iptv_kt": {
        "maker": "NEC", "addr": "0x20",
        "power_on": "0xA", "power_off": "0xA", "mute": "0xE",
        "vol_up": "0x12", "vol_down": "0x13",
        "ch_up": "0x10", "ch_down": "0x11", "ch_prev": "0x19",
        "ok": "0x15", "input": "0x1C",
        "input_tv": "0x1C", "input_hdmi1": "0x1C", "input_hdmi2": "0x1D",
        "input_hdmi3": "0x1E", "input_hdmi4": "0x1F", "input_dvi": "0x1C", "input_vga": "0x1C",
        "digits": {str(i): hex(0x20 + i) for i in range(10)},
    },
    "iptv_sk": {
        "maker": "NEC", "addr": "0x4",
        "power_on": "0x8", "power_off": "0x8", "mute": "0x9",
        "vol_up": "0x2", "vol_down": "0x3",
        "ch_up": "0x0", "ch_down": "0x1", "ch_prev": "0x28",
        "ok": "0x44", "input": "0xB",
        "input_tv": "0xB", "input_hdmi1": "0xB", "input_hdmi2": "0xC",
        "input_hdmi3": "0xD", "input_hdmi4": "0xE", "input_dvi": "0xB", "input_vga": "0xB",
        "digits": {str(i): hex(0x10 + i) for i in range(10)},
    },
    "iptv_lgu": {
        "maker": "NEC", "addr": "0x1",
        "power_on": "0xC", "power_off": "0xC", "mute": "0xD",
        "vol_up": "0x10", "vol_down": "0x11",
        "ch_up": "0x12", "ch_down": "0x13", "ch_prev": "0x1A",
        "ok": "0x15", "input": "0x18",
        "input_tv": "0x18", "input_hdmi1": "0x18", "input_hdmi2": "0x19",
        "input_hdmi3": "0x1A", "input_hdmi4": "0x1B", "input_dvi": "0x18", "input_vga": "0x18",
        "digits": {str(i): hex(0x0 + i) for i in range(10)},
    },
}


def load_json_file(path: str, default_val):
    with IO_LOCK:
        if not os.path.exists(path):
            return default_val
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if data is not None else default_val
        except Exception:
            return default_val


def save_json_file(path: str, data) -> None:
    with IO_LOCK:
        tmp_path = path + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        os.replace(tmp_path, path)


def list_serial_ports() -> list[dict]:
    if serial is not None:
        try:
            from serial.tools import list_ports  # type: ignore
            items = []
            for p in list_ports.comports():
                desc = p.description or p.device
                if "BLUETOOTH" in desc.upper():
                    continue
                items.append({"device": p.device, "description": desc})
            return items
        except Exception:
            pass
    if os.name == "nt":
        try:
            out = subprocess.check_output(
                ["powershell", "-NoProfile", "-Command", "[System.IO.Ports.SerialPort]::GetPortNames()"],
                timeout=2,
                creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0,
            )
            text = out.decode("utf-8", errors="ignore")
            return [{"device": line.strip(), "description": line.strip()} for line in text.splitlines() if line.strip()]
        except Exception:
            return []
    return [{"device": f"/dev/{p}", "description": p} for p in os.listdir("/dev") if p.startswith(("ttyUSB", "ttyACM"))]


def resolve_target_port(requested_port: str) -> str:
    port = (requested_port or "").strip()
    if port:
        return port
    ports = list_serial_ports()
    com3 = next((p["device"] for p in ports if str(p["device"]).upper() == "COM3"), "")
    if com3:
        return com3
    usb_port = next(
        (
            p["device"]
            for p in ports
            if any(k in (p["description"] or "").upper() for k in ("FT232", "CH340", "CP210", "USB SERIAL"))
        ),
        "",
    )
    return usb_port or (ports[0]["device"] if ports else "")


def build_nt_irtx_lines(protocol: str, action: str, value, raw_cmd: str = "") -> list[bytes]:
    if raw_cmd and raw_cmd.strip():
        line = raw_cmd.strip()
        if not line.endswith("\r\n"):
            line += "\r\n"
        return [line.encode("ascii", errors="ignore")]

    spec = NT_IRTX_PROFILES.get(protocol, NT_IRTX_PROFILES["samsung_707_ok"])
    maker = spec["maker"]
    addr = spec["addr"]
    if action == "channel":
        lines: list[str] = []
        digits = spec.get("digits", {})
        for ch in str(value or ""):
            if ch in digits:
                lines.append(f"@{maker}@{addr}/{digits[ch]}/1\r\n")
        lines.append(f"@{maker}@{addr}/{spec['ok']}/1\r\n")
        return [ln.encode("ascii") for ln in lines]

    cmd_hex = spec.get(action, spec["ok"])
    return [(f"@{maker}@{addr}/{cmd_hex}/1\r\n").encode("ascii")]


def _get_or_open_serial(port: str):
    ser = OPEN_SERIALS.get(port)
    if ser is not None and getattr(ser, "is_open", False):
        return ser
    ser = serial.Serial()
    ser.port = port
    ser.baudrate = 9600
    ser.bytesize = 8
    ser.parity = "N"
    ser.stopbits = 1
    ser.timeout = 0.3
    ser.write_timeout = 0.5
    ser.dtr = False
    ser.rts = False
    ser.open()
    time.sleep(0.35)
    OPEN_SERIALS[port] = ser
    return ser


def write_serial_lines(port: str, lines: list[bytes], interval_ms: int = 120) -> None:
    delay_sec = max(0.05, interval_ms / 1000.0)
    no_win = subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0
    with SERIAL_LOCK:
        if serial is not None:
            try:
                ser = _get_or_open_serial(port)
                for idx, line in enumerate(lines):
                    ser.write(line)
                    ser.flush()
                    if idx < len(lines) - 1:
                        time.sleep(delay_sec)
                return
            except Exception:
                old = OPEN_SERIALS.pop(port, None)
                if old is not None:
                    try:
                        old.close()
                    except Exception:
                        pass
                ser = _get_or_open_serial(port)
                for idx, line in enumerate(lines):
                    ser.write(line)
                    ser.flush()
                    if idx < len(lines) - 1:
                        time.sleep(delay_sec)
                return
        if os.name == "nt":
            for idx, line in enumerate(lines):
                arr_str = ",".join(str(b) for b in line)
                ps = (
                    f"$p = New-Object System.IO.Ports.SerialPort '{port}',9600,'None',8,'one';"
                    "$p.DtrEnable = $false;$p.RtsEnable = $false;"
                    "$p.WriteTimeout = 500;"
                    "$p.Open();"
                    "Start-Sleep -Milliseconds 350;"
                    f"[byte[]]$buf = @({arr_str});$p.Write($buf, 0, $buf.Length);"
                    "$p.Close();"
                )
                subprocess.check_output(["powershell", "-NoProfile", "-Command", ps], timeout=3, creationflags=no_win)
                if idx < len(lines) - 1:
                    time.sleep(delay_sec)
            return
        subprocess.run(["stty", "-F", port, "9600", "cs8", "-cstopb", "-parenb"], check=True)
        with open(port, "wb") as f:
            for idx, line in enumerate(lines):
                f.write(line)
                f.flush()
                if idx < len(lines) - 1:
                    time.sleep(delay_sec)


def launch_airpass_original(target: str) -> dict:
    """v4.0: 에어패스 오리지날 루트 실행 — URL · exe · bat · 폴더 · html"""
    target = str(target or "").strip().strip('"')
    if not target:
        return {"ok": False, "error": "경로 또는 URL이 비어 있습니다."}
    if re.match(r"^https?://", target, re.I):
        try:
            import webbrowser
            webbrowser.open(target)
        except Exception:
            pass
        return {"ok": True, "kind": "url", "url": target, "message": "에어패스 오리지날 주소를 열었습니다."}
    if "://" in target:
        return {"ok": False, "error": "딥링크는 안드로이드 앱에서만 바로 열 수 있습니다."}
    path = os.path.normpath(os.path.join(BASE_DIR, os.path.expanduser(target))) if not os.path.isabs(os.path.expanduser(target)) else os.path.normpath(os.path.expanduser(target))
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
                import webbrowser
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


def _shutdown_server():
    time.sleep(0.2)
    os._exit(0)


class BridgeHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send_cors_headers(self):
        """CORS + Private Network Access 허용 헤더"""
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Max-Age", "86400")

    def _send_json(self, code: int, payload: dict):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self._send_cors_headers()
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _send_html(self):
        # 기존 이름 유지: 루트(/)는 PWA index.html 을 보낸다.
        self._send_static_file(INDEX_HTML_PATH)

    def _send_static_file(self, file_path: str):
        try:
            real_base = os.path.realpath(BASE_DIR)
            real_target = os.path.realpath(file_path)
            if not (real_target == real_base or real_target.startswith(real_base + os.sep)):
                return self._send_json(403, {"ok": False, "error": "Forbidden"})
            if not os.path.isfile(real_target):
                return self._send_json(404, {"ok": False, "error": "Not found"})
            with open(real_target, "rb") as f:
                raw = f.read()
        except Exception:
            return self._send_json(404, {"ok": False, "error": "Not found"})
        ext = os.path.splitext(real_target)[1].lower()
        mime = STATIC_MIME.get(ext, "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/health":
            ports = list_serial_ports()
            return self._send_json(200, {
                "ok": True,
                "version": "2.3-pwa",
                "module": "NT-IRTX Ver 7.0",
                "ports": ports,
                "lan": True,
            })
        if path == "/api/state":
            cfg = load_json_file(CONFIG_FILE_PATH, {})
            logs = load_json_file(LOGS_FILE_PATH, [])
            return self._send_json(200, {"ok": True, "config": cfg, "logs": logs})
        # 정적 파일(PWA 껍데기) 제공: / -> index.html, /app.js -> app.js ...
        rel = unquote(path.lstrip("/"))
        if rel in ("", "index.html"):
            return self._send_html()
        if rel.startswith("api/") or rel.startswith("ir/"):
            return self._send_json(404, {"ok": False, "error": "Not found"})
        return self._send_static_file(os.path.join(BASE_DIR, *[p for p in rel.split("/") if p]))

    # ---------- SmartThings 중계 (HTTPS 페이지 → 로컬 브릿지 → api.smartthings.com) ----------
    def _st_request(self, method: str, api_path: str, token: str, payload=None):
        headers = {
            "Authorization": "Bearer " + token,
            "Accept": "application/json",
        }
        data = None
        if payload is not None:
            data = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(ST_BASE + api_path, data=data, method=method, headers=headers)
        with urllib.request.urlopen(req, timeout=12) as res:
            raw = res.read()
        try:
            return json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            return {}

    @staticmethod
    def _st_error(exc: Exception) -> str:
        if isinstance(exc, urllib.error.HTTPError):
            code = exc.code
            if code in (401, 403):
                return "토큰이 올바르지 않거나 권한이 없습니다 (HTTP %d)" % code
            if code == 404:
                return "SmartThings에서 기기 ID를 찾지 못했습니다 (HTTP 404)"
            if code == 429:
                return "SmartThings 요청이 너무 잦습니다. 잠시 뒤 다시 시도해 주세요 (HTTP 429)"
            return "SmartThings 오류 (HTTP %d)" % code
        return "SmartThings에 닿지 못했습니다: %s" % exc

    def _handle_smartthings_check(self, body: dict):
        token = str(body.get("token") or "").strip()
        device = str(body.get("device_id") or "").strip()
        if not token or not device:
            return self._send_json(200, {"ok": False, "error": "토큰(token)과 기기 ID(device_id)를 모두 보내 주세요."})
        try:
            from urllib.parse import quote
            info = self._st_request("GET", "/v1/devices/" + quote(device, safe=""), token)
            name = info.get("label") or info.get("name") or device
            status = {"power": None, "channel": None, "volume": None}
            try:
                st_data = self._st_request("GET", "/v1/devices/" + quote(device, safe="") + "/status", token)
                main = (((st_data.get("components") or {}).get("main")) or {})
                sw = ((main.get("switch") or {}).get("switch") or {}).get("value")
                if sw:
                    status["power"] = sw
                tv = ((main.get("tvChannel") or {}).get("tvChannel") or {}).get("value") or {}
                if tv.get("channel"):
                    status["channel"] = str(tv.get("channel"))
                vol = ((main.get("audioVolume") or {}).get("volume") or {}).get("value")
                if isinstance(vol, (int, float)):
                    status["volume"] = int(vol)
            except Exception:
                pass
            return self._send_json(200, {"ok": True, "name": name, "label": name, "status": status})
        except Exception as exc:  # noqa: BLE001
            return self._send_json(200, {"ok": False, "error": self._st_error(exc)})

    def _handle_smartthings_command(self, body: dict):
        token = str(body.get("token") or "").strip()
        device = str(body.get("device_id") or "").strip()
        commands = body.get("commands")
        if not token or not device:
            return self._send_json(200, {"ok": False, "error": "토큰(token)과 기기 ID(device_id)를 모두 보내 주세요."})
        if not isinstance(commands, list) or not commands:
            return self._send_json(200, {"ok": False, "error": "보낼 명령(commands)이 없습니다."})
        try:
            from urllib.parse import quote
            self._st_request("POST", "/v1/devices/" + quote(device, safe="") + "/commands", token, {"commands": commands})
            return self._send_json(200, {"ok": True})
        except Exception as exc:  # noqa: BLE001
            return self._send_json(200, {"ok": False, "error": self._st_error(exc)})

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        length = int(self.headers.get("Content-Length", "0") or 0)
        raw_body = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads((raw_body or b"{}").decode("utf-8", errors="ignore") or "{}")
        except Exception:
            body = {}
        try:
            if path == "/smartthings/check":
                return self._handle_smartthings_check(body if isinstance(body, dict) else {})
            if path == "/smartthings/command":
                return self._handle_smartthings_command(body if isinstance(body, dict) else {})
            if path == "/api/config":
                save_json_file(CONFIG_FILE_PATH, body if isinstance(body, dict) else {})
                return self._send_json(200, {"ok": True})
            if path == "/api/logs":
                if isinstance(body, dict) and body.get("clear"):
                    save_json_file(LOGS_FILE_PATH, [])
                    return self._send_json(200, {"ok": True, "logs": []})
                logs_list = body.get("logs") if isinstance(body, dict) else body
                if not isinstance(logs_list, list):
                    logs_list = []
                save_json_file(LOGS_FILE_PATH, logs_list[-120:])
                return self._send_json(200, {"ok": True})
            if path == "/api/shutdown":
                self._send_json(200, {"ok": True, "closing": True})
                threading.Thread(target=_shutdown_server, daemon=True).start()
                return
            if path == "/api/launch-airpass-original":
                target = (body.get("path") or body.get("target") or "") if isinstance(body, dict) else ""
                res = launch_airpass_original(target)
                return self._send_json(200 if res.get("ok") else 400, res)
            if path == "/api/open-wireless-display":
                res = open_wireless_display()
                return self._send_json(200 if res.get("ok") else 500, res)
            if path == "/ir/ports":
                ports = list_serial_ports()
                return self._send_json(200, {
                    "ok": True,
                    "ports": [p["device"] for p in ports],
                    "details": ports,
                })
            if path == "/ir/send":
                port = resolve_target_port(str(body.get("port", "")))
                if not port:
                    raise ValueError("연결된 NT-IRTX USB 시리얼 포트를 찾을 수 없습니다.")
                protocol = str(body.get("protocol", "samsung_707_ok")).strip()
                action = str(body.get("action", "ok")).strip()
                value = body.get("value", "")
                raw_cmd = str(body.get("rawCmd", "") or "")
                lines = build_nt_irtx_lines(protocol, action, value, raw_cmd=raw_cmd)
                write_serial_lines(port, lines)
                return self._send_json(200, {
                    "ok": True,
                    "port": port,
                    "protocol": protocol,
                    "commands": [ln.decode("ascii", errors="ignore").strip() for ln in lines],
                })
            self._send_json(404, {"ok": False, "error": "Unknown endpoint"})
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})


def _lan_ips() -> list[str]:
    ips: list[str] = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                ips.append(ip)
        finally:
            s.close()
    except Exception:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except Exception:
        pass
    return ips


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--host", default="0.0.0.0", help="바인딩 주소 (기본 0.0.0.0 = 같은 와이파이 허용)")
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), BridgeHandler)
    print(f"{APP_BRAND_NAME} v2.3-pwa Bridge running on http://{args.host}:{args.port}", flush=True)
    if args.host == "0.0.0.0":
        for ip in _lan_ips():
            print(f"  · 안드로이드 폰/태블릿에서: http://{ip}:{args.port}  (PWA 화면 + IR 리모컨)", flush=True)
        print("  · 같은 와이파이가 아니면 PC 방화벽에서 Python/8765 포트를 허용해 주세요.", flush=True)
    print("  · 종료: Ctrl+C", flush=True)
    server.serve_forever()