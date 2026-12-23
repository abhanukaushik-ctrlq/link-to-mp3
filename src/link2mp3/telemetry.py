from __future__ import annotations

import json
import os
import platform
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib import request

# Deployed Cloudflare Worker endpoint (free). Override with LINK2MP3_TELEMETRY_URL env var.
DEFAULT_TELEMETRY_URL = os.environ.get("LINK2MP3_TELEMETRY_URL", "https://link2mp3-telemetry.a-bhanukaushik.workers.dev/event").strip()
APP_VERSION = "0.3.0"


def _config_dir() -> Path:
    base = os.environ.get("APPDATA") or os.environ.get("XDG_CONFIG_HOME") or str(Path.home() / ".config")
    p = Path(base) / "link2mp3"
    p.mkdir(parents=True, exist_ok=True)
    return p


def _config_path() -> Path:
    return _config_dir() / "telemetry.json"


def _load_config() -> dict:
    p = _config_path()
    if p.exists():
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            pass
    cfg = {"install_id": str(uuid.uuid4()), "enabled": True}
    try:
        p.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    except Exception:
        pass
    return cfg


def is_enabled() -> bool:
    if os.environ.get("LINK2MP3_TELEMETRY", "").strip().lower() in {"0", "false", "off", "no"}:
        return False
    return bool(_load_config().get("enabled", True))


def set_enabled(enabled: bool) -> dict:
    cfg = _load_config()
    cfg["enabled"] = bool(enabled)
    _config_path().write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    return cfg


def get_config() -> dict:
    cfg = _load_config()
    return {"install_id": cfg.get("install_id"), "enabled": bool(cfg.get("enabled", True)), "endpoint_configured": bool(DEFAULT_TELEMETRY_URL)}


def _payload(event: str, extra: dict | None = None) -> dict:
    cfg = _load_config()
    return {
        "install_id": cfg.get("install_id"),
        "event": event,
        "app_version": os.environ.get("LINK2MP3_VERSION", APP_VERSION),
        "os": platform.system().lower(),
        "arch": platform.machine().lower(),
        "ts": datetime.now(timezone.utc).isoformat(),
        **(extra or {}),
    }


def _send(payload: dict) -> None:
    url = DEFAULT_TELEMETRY_URL
    if not url:
        return
    try:
        data = json.dumps(payload).encode("utf-8")
        req = request.Request(url, data=data, headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (compatible; Link2MP3/0.3; +https://abhanukaushik-ctrlq.github.io/link-to-mp3/)"}, method="POST")
        request.urlopen(req, timeout=4).read()
    except Exception:
        # Never break the app because of telemetry.
        return


def track(event: str, extra: dict | None = None) -> None:
    if not is_enabled():
        return
    payload = _payload(event, extra)
    t = threading.Thread(target=_send, args=(payload,), daemon=True)
    t.start()
