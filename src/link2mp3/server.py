#!/usr/bin/env python3
"""
link2mp3 local server.

- Serves the static frontend
- Fetches metadata for YouTube / YouTube Music / Spotify track links
- Downloads best audio via yt-dlp and converts to MP3 via ffmpeg
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import uuid
import webbrowser
from pathlib import Path
from typing import Any, Dict, Optional

from flask import Flask, Response, jsonify, request, send_file, send_from_directory

PKG_DIR = Path(__file__).resolve().parent
STATIC_DIR = PKG_DIR / "static"
DOWNLOAD_DIR = Path(tempfile.gettempdir()) / "link2mp3-downloads"
DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="")

# In-memory job store (simple, single-user local app)
JOBS: Dict[str, Dict[str, Any]] = {}
JOBS_LOCK = threading.Lock()


def _job_update(job_id: str, **fields: Any) -> None:
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if not job:
            return
        job.update(fields)
        job["updated_at"] = time.time()


def _job_get(job_id: str) -> Optional[Dict[str, Any]]:
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        return dict(job) if job else None


def _human_bytes(n: Any) -> str:
    try:
        n = float(n)
    except Exception:
        return "0 B"
    units = ["B", "KB", "MB", "GB"]
    for u in units:
        if n < 1024 or u == units[-1]:
            if u == "B":
                return f"{int(n)} {u}"
            return f"{n:.2f} {u}"
        n /= 1024
    return f"{n:.2f} GB"


def _parse_yt_dlp_progress(line: str) -> Dict[str, Any]:
    # Examples:
    # [download]  35.0% of ~  12.34MiB at    2.34MiB/s ETA 00:05
    # [download] 100% of   12.34MiB in 00:00:05 at 2.34MiB/s
    out: Dict[str, Any] = {}
    m = re.search(r"\[download\]\s+([0-9.]+)%\s+of\s+~?\s*([0-9.]+\s*[KMGTP]?i?B)", line)
    if m:
        out["percent"] = float(m.group(1))
        out["total_text"] = m.group(2).replace(" ", "")
    else:
        m2 = re.search(r"\[download\]\s+([0-9.]+)%", line)
        if m2:
            out["percent"] = float(m2.group(1))
    m = re.search(r"at\s+([0-9.]+\s*[KMGTP]?i?B/s|Unknown B/s)", line)
    if m:
        out["speed"] = m.group(1).replace(" ", "")
    m = re.search(r"ETA\s+([0-9:]+)", line)
    if m:
        out["eta"] = m.group(1)
    if "Destination:" in line:
        out["status_text"] = "Downloading audio..."
    if "[ExtractAudio]" in line:
        out["status_text"] = "Converting to MP3..."
        out["percent"] = max(out.get("percent", 0), 99.0)
    if "has already been downloaded" in line:
        out["percent"] = 100.0
    return out


# ----------------------------
# Helpers
# ----------------------------

def _clean_filename(name: str, max_len: int = 180) -> str:
    name = (name or "").strip()
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", name)
    name = re.sub(r"\s+", " ", name).strip()
    name = name.rstrip(". ")
    if not name:
        name = "track"
    return name[:max_len]


def _which(cmd: str) -> Optional[str]:
    return shutil.which(cmd)


def _yt_dlp_cmd() -> list[str]:
    exe = _which("yt-dlp")
    if exe:
        return [exe]
    # fallback: python module
    return [sys.executable, "-m", "yt_dlp"]


def _yt_dlp_base_args() -> list[str]:
    args: list[str] = []
    # Use Node for YouTube JS challenge solving when available (improves reliability).
    if _which("node") or _which("nodejs") or _which("deno"):
        # Prefer node if present, else deno. yt-dlp will pick if configured.
        if _which("node") or _which("nodejs"):
            args += ["--js-runtimes", "node"]
        else:
            args += ["--js-runtimes", "deno"]
    return args


def _ffmpeg_location() -> Optional[str]:
    ff = _which("ffmpeg")
    if ff:
        return str(Path(ff).parent)
    for cand in ["/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/snap/bin/ffmpeg", r"C:\ffmpeg\bin\ffmpeg.exe"]:
        p = Path(cand)
        if p.exists():
            return str(p.parent)
    # Fallback: imageio-ffmpeg bundled binary (if installed)
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and Path(exe).exists():
            return str(Path(exe).parent)
    except Exception:
        pass
    return None


def _is_youtube_url(url: str) -> bool:
    try:
        host = (urllib.parse.urlparse(url).hostname or "").lower()
        return host == "youtu.be" or host.endswith("youtube.com") or host.endswith("music.youtube.com")
    except Exception:
        return False


def _is_spotify_track_url(url: str) -> bool:
    try:
        p = urllib.parse.urlparse(url)
        host = (p.hostname or "").lower()
        return host in {"open.spotify.com", "play.spotify.com"} and "/track/" in p.path
    except Exception:
        return False


def _is_supported_url(url: str) -> bool:
    return _is_youtube_url(url) or _is_spotify_track_url(url)


def _run(cmd: list[str], timeout: int = 300) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        timeout=timeout,
    )


def _json_from_yt_dlp(url: str) -> Dict[str, Any]:
    cmd = _yt_dlp_cmd() + _yt_dlp_base_args() + [
        "--dump-single-json",
        "--no-playlist",
        "--no-warnings",
        "--skip-download",
        url,
    ]
    p = _run(cmd, timeout=120)
    if p.returncode != 0:
        msg = (p.stderr or p.stdout or "yt-dlp failed").strip()
        msg = msg.splitlines()[-1] if msg else "yt-dlp failed"
        raise RuntimeError(msg)
    try:
        return json.loads(p.stdout)
    except Exception as e:
        raise RuntimeError(f"Failed to parse yt-dlp output: {e}")


def _duration_text(seconds: Any) -> Optional[str]:
    try:
        s = int(seconds)
    except Exception:
        return None
    if s < 0:
        return None
    m, sec = divmod(s, 60)
    h, m = divmod(m, 60)
    if h:
        return f"{h}:{m:02d}:{sec:02d}"
    return f"{m}:{sec:02d}"


def _http_get_text(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def _spotify_oembed(url: str) -> Dict[str, Any]:
    oembed = "https://open.spotify.com/oembed?url=" + urllib.parse.quote(url, safe="")
    raw = _http_get_text(oembed, timeout=20)
    return json.loads(raw)


def _spotify_resolve(url: str) -> Dict[str, str]:
    title = ""
    artist = ""
    thumbnail = ""
    try:
        data = _spotify_oembed(url)
        title = (data.get("title") or "").strip()
        thumbnail = (data.get("thumbnail_url") or "").strip()
    except Exception:
        pass

    if not artist or not title:
        try:
            html = _http_get_text(url, timeout=20)

            def meta(prop: str) -> Optional[str]:
                m = re.search(
                    r'<meta[^>]+property=["\']%s["\'][^>]+content=["\']([^"\']+)["\']'
                    % re.escape(prop),
                    html,
                    re.I,
                )
                if m:
                    return m.group(1).strip()
                m = re.search(
                    r'<meta[^>]+name=["\']%s["\'][^>]+content=["\']([^"\']+)["\']'
                    % re.escape(prop),
                    html,
                    re.I,
                )
                return m.group(1).strip() if m else None

            og_title = meta("og:title") or meta("twitter:title") or ""
            og_desc = meta("og:description") or meta("description") or ""
            if not title and og_title:
                title = og_title
            if not thumbnail:
                thumbnail = meta("og:image") or ""
            if og_desc and not artist:
                parts = [p.strip() for p in re.split(r"[·|•\-–]", og_desc) if p.strip()]
                for ptxt in parts:
                    if ptxt.lower() != title.lower() and len(ptxt) < 80:
                        artist = ptxt
                        break
        except Exception:
            pass

    title = re.sub(r"\s*\|\s*Spotify\s*$", "", title, flags=re.I).strip()
    title = re.sub(r"\s*-\s*song( and lyrics)? by.*$", "", title, flags=re.I).strip()
    if not title:
        try:
            title = urllib.parse.urlparse(url).path.rsplit("/", 1)[-1]
        except Exception:
            title = "spotify track"

    query = f"{artist} {title}".strip() if artist else title
    return {"title": title, "artist": artist, "thumbnail": thumbnail, "query": query}


def _resolve_to_youtube(url: str) -> tuple[str, Dict[str, Any]]:
    if _is_youtube_url(url):
        return url, {"source": "YouTube Music" if "music.youtube.com" in url else "YouTube"}
    if _is_spotify_track_url(url):
        sp = _spotify_resolve(url)
        query = sp.get("query") or sp.get("title") or "music"
        return f"ytsearch1:{query}", {
            "source": "Spotify",
            "spotify_title": sp.get("title") or "",
            "spotify_artist": sp.get("artist") or "",
            "spotify_thumbnail": sp.get("thumbnail") or "",
            "search_query": query,
        }
    raise ValueError("Unsupported URL. Please use a YouTube, YouTube Music, or Spotify track link.")


# ----------------------------
# Routes
# ----------------------------

@app.get("/api/health")
def health():
    ff = _ffmpeg_location()
    ytdlp = _yt_dlp_cmd()
    return jsonify({"ok": True, "yt_dlp": ytdlp[0], "ffmpeg_found": bool(ff)})


@app.get("/api/info")
def info():
    url = (request.args.get("url") or "").strip()
    if not url:
        return jsonify({"error": "Missing url parameter."}), 400
    if not _is_supported_url(url):
        return jsonify({"error": "Unsupported link. Use a YouTube/YouTube Music or Spotify track link."}), 400

    try:
        target, extra = _resolve_to_youtube(url)
        data = _json_from_yt_dlp(target)

        if "entries" in data and data.get("entries"):
            entry = next((e for e in data["entries"] if e), None)
            if not entry:
                return jsonify({"error": "No results found for that Spotify track."}), 404
            data = entry

        title = (data.get("title") or extra.get("spotify_title") or "").strip()
        artist = (data.get("artist") or data.get("uploader") or data.get("channel") or extra.get("spotify_artist") or "").strip()
        thumbnail = extra.get("spotify_thumbnail") or data.get("thumbnail") or ""
        thumbs = data.get("thumbnails") or []
        if not thumbnail and thumbs:
            thumbnail = thumbs[-1].get("url") or ""

        webpage_url = data.get("webpage_url") or data.get("original_url") or url
        duration = data.get("duration")
        return jsonify({
            "title": title,
            "artist": artist,
            "thumbnail": thumbnail,
            "duration": duration,
            "duration_text": _duration_text(duration),
            "source": extra.get("source") or "YouTube",
            "id": data.get("id"),
            "webpage_url": webpage_url,
            "search_query": extra.get("search_query"),
        })
    except subprocess.TimeoutExpired:
        return jsonify({"error": "Timed out while fetching info."}), 504
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.post("/api/download")
def download():
    body = request.get_json(silent=True) or {}
    url = (body.get("url") or "").strip()
    requested_name = _clean_filename(body.get("filename") or "track")

    if not url:
        return jsonify({"error": "Missing url."}), 400
    if not _is_supported_url(url):
        return jsonify({"error": "Unsupported link. Use a YouTube/YouTube Music or Spotify track link."}), 400

    job_dir = Path(tempfile.mkdtemp(prefix="ytmp3_", dir=str(DOWNLOAD_DIR)))
    out_tpl = str(job_dir / "%(id)s.%(ext)s")

    try:
        target, extra = _resolve_to_youtube(url)

        if (not body.get("filename") or not str(body.get("filename")).strip()) and extra.get("spotify_title"):
            requested_name = _clean_filename(extra["spotify_title"])

        cmd = _yt_dlp_cmd() + _yt_dlp_base_args() + [
            "-x", "--audio-format", "mp3", "--audio-quality", "0",
            "--no-playlist", "--no-warnings",
            "--no-overwrites",
            "-o", out_tpl,
        ]

        ff_loc = _ffmpeg_location()
        if ff_loc:
            cmd += ["--ffmpeg-location", ff_loc]
        cmd += [target]

        p = _run(cmd, timeout=600)
        if p.returncode != 0:
            msg = (p.stderr or p.stdout or "Download/conversion failed").strip()
            msg = msg.splitlines()[-1] if msg else "Download/conversion failed"
            return jsonify({"error": msg}), 500

        mp3s = list(job_dir.glob("*.mp3"))
        if not mp3s:
            files = [p for p in job_dir.iterdir() if p.is_file()]
            if not files:
                return jsonify({"error": "No output file was produced."}), 500
            mp3s = files  # type: ignore

        mp3s.sort(key=lambda p: p.stat().st_size, reverse=True)
        src = mp3s[0]
        final_name = requested_name + ".mp3"

        resp = send_file(
            str(src),
            mimetype="audio/mpeg",
            as_attachment=True,
            download_name=final_name,
            conditional=False,
            max_age=0,
        )

        @resp.call_on_close
        def _cleanup() -> None:
            try:
                shutil.rmtree(job_dir, ignore_errors=True)
            except Exception:
                pass

        return resp

    except subprocess.TimeoutExpired:
        shutil.rmtree(job_dir, ignore_errors=True)
        return jsonify({"error": "Conversion timed out."}), 504
    except Exception as e:
        shutil.rmtree(job_dir, ignore_errors=True)
        return jsonify({"error": str(e)}), 500


def _run_download_job(job_id: str, url: str, requested_name: str, save_dir: str) -> None:
    job_dir = Path(tempfile.mkdtemp(prefix="ytmp3_", dir=str(DOWNLOAD_DIR)))
    out_tpl = str(job_dir / "%(id)s.%(ext)s")
    try:
        _job_update(job_id, status="running", phase="resolving", percent=1.0, status_text="Resolving link...")
        target, extra = _resolve_to_youtube(url)
        if (not requested_name or requested_name == "track") and extra.get("spotify_title"):
            requested_name = _clean_filename(extra["spotify_title"])

        cmd = _yt_dlp_cmd() + _yt_dlp_base_args() + [
            "-x", "--audio-format", "mp3", "--audio-quality", "0",
            "--no-playlist", "--no-warnings", "--newline", "--progress",
            "-o", out_tpl,
        ]
        ff_loc = _ffmpeg_location()
        if ff_loc:
            cmd += ["--ffmpeg-location", ff_loc]
        cmd += [target]

        _job_update(job_id, phase="downloading", status_text="Starting download...", percent=2.0)
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            universal_newlines=True,
        )
        assert proc.stdout is not None
        for raw in proc.stdout:
            line = raw.strip()
            if not line:
                continue
            update: Dict[str, Any] = {"last_line": line[-300:]}
            prog = _parse_yt_dlp_progress(line)
            update.update(prog)
            if "percent" in update:
                # map download percent to 2..95
                pct = float(update["percent"])
                update["percent"] = 2.0 + (pct * 0.93)
            _job_update(job_id, **update)

        rc = proc.wait(timeout=600)
        if rc != 0:
            last = (_job_get(job_id) or {}).get("last_line") or "Download/conversion failed"
            _job_update(job_id, status="error", error=str(last), status_text="Failed")
            return

        mp3s = list(job_dir.glob("*.mp3"))
        if not mp3s:
            files = [p for p in job_dir.iterdir() if p.is_file()]
            if not files:
                _job_update(job_id, status="error", error="No output file was produced.", status_text="Failed")
                return
            mp3s = files  # type: ignore
        mp3s.sort(key=lambda p: p.stat().st_size, reverse=True)
        src = mp3s[0]
        final_name = _clean_filename(requested_name) + ".mp3"

        # Copy to save_dir if requested (USB/folder)
        saved_path = None
        if save_dir:
            dest_dir = Path(save_dir).expanduser()
            if not dest_dir.exists() or not dest_dir.is_dir():
                _job_update(job_id, status="error", error=f"Save folder not found: {dest_dir}", status_text="Failed")
                return
            dest = dest_dir / final_name
            _job_update(job_id, phase="saving", percent=96.0, status_text=f"Saving to folder: {dest_dir}")
            shutil.copy2(str(src), str(dest))
            # Ensure it's fully written (important for USB drives)
            try:
                with open(dest, "rb") as _f:
                    os.fsync(_f.fileno())
            except Exception:
                pass
            saved_path = str(dest)

        # Keep a copy for browser download
        final_path = job_dir / final_name
        if src.resolve() != final_path.resolve():
            shutil.copy2(str(src), str(final_path))
        size = final_path.stat().st_size

        _job_update(job_id,
            status="done",
            phase="done",
            percent=100.0,
            status_text="Done",
            filename=final_name,
            file_path=str(final_path),
            saved_path=saved_path,
            size=size,
            size_text=_human_bytes(size),
        )
    except subprocess.TimeoutExpired:
        _job_update(job_id, status="error", error="Conversion timed out.", status_text="Failed")
    except Exception as e:
        _job_update(job_id, status="error", error=str(e), status_text="Failed")


@app.post("/api/jobs/start")
def jobs_start():
    body = request.get_json(silent=True) or {}
    url = (body.get("url") or "").strip()
    requested_name = _clean_filename(body.get("filename") or "track")
    save_dir = (body.get("save_dir") or "").strip()

    if not url:
        return jsonify({"error": "Missing url."}), 400
    if not _is_supported_url(url):
        return jsonify({"error": "Unsupported link. Use a YouTube/YouTube Music or Spotify track link."}), 400
    if save_dir:
        d = Path(save_dir).expanduser()
        if not d.exists() or not d.is_dir():
            return jsonify({"error": f"Save folder does not exist: {d}"}), 400

    job_id = uuid.uuid4().hex[:12]
    with JOBS_LOCK:
        JOBS[job_id] = {
            "id": job_id,
            "status": "queued",
            "phase": "queued",
            "percent": 0.0,
            "status_text": "Queued...",
            "url": url,
            "filename": requested_name + ".mp3",
            "save_dir": save_dir,
            "created_at": time.time(),
            "updated_at": time.time(),
        }

    t = threading.Thread(target=_run_download_job, args=(job_id, url, requested_name, save_dir), daemon=True)
    t.start()
    return jsonify({"job_id": job_id})


@app.get("/api/jobs/<job_id>")
def jobs_get(job_id: str):
    job = _job_get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404
    # don't leak internal path
    job.pop("file_path", None)
    return jsonify(job)


@app.get("/api/jobs/<job_id>/events")
def jobs_events(job_id: str):
    def stream():
        last_sent = ""
        while True:
            job = _job_get(job_id)
            if not job:
                yield f"data: {json.dumps({'error': 'Job not found'})}\n\n"
                return
            payload = dict(job)
            payload.pop("file_path", None)
            payload.pop("last_line", None)
            data = json.dumps(payload)
            if data != last_sent:
                yield f"data: {data}\n\n"
                last_sent = data
            if job.get("status") in ("done", "error"):
                return
            time.sleep(0.5)
    return Response(stream(), mimetype="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/api/jobs/<job_id>/file")
def jobs_file(job_id: str):
    job = _job_get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404
    if job.get("status") != "done":
        return jsonify({"error": "Job not ready"}), 409
    path = job.get("file_path")
    if not path or not Path(path).exists():
        return jsonify({"error": "File missing"}), 404
    return send_file(path, mimetype="audio/mpeg", as_attachment=True, download_name=job.get("filename") or "track.mp3", conditional=False, max_age=0)


# Static frontend
@app.get("/")
def index():
    return send_from_directory(str(STATIC_DIR), "index.html")


@app.get("/<path:path>")
def static_files(path: str):
    allowed = {"index.html", "style.css", "app.js", "favicon.ico", "favicon.png", "logo.jpg", "icon.png", "donate-qr.png"}
    if path in allowed and (STATIC_DIR / path).exists():
        return send_from_directory(str(STATIC_DIR), path)
    return jsonify({"error": "Not found"}), 404


def _open_browser(url: str, delay: float = 0.8) -> None:
    def _go():
        time.sleep(delay)
        try:
            webbrowser.open(url)
        except Exception:
            pass
    threading.Thread(target=_go, daemon=True).start()


def _port_is_ours(host: str, port: int) -> bool:
    try:
        req = urllib.request.Request(f"http://{host}:{port}/api/health", headers={"User-Agent": "link2mp3"})
        with urllib.request.urlopen(req, timeout=1.5) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            return bool(data.get("ok")) and "yt_dlp" in data
    except Exception:
        return False


def _port_open(host: str, port: int) -> bool:
    import socket
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((host, port)) == 0


def _pick_port(host: str, preferred: int) -> tuple[int, bool]:
    # Return (port, already_running).
    # If preferred port is our running app, reuse it.
    if _port_is_ours(host, preferred):
        return preferred, True
    # If preferred is free, use it.
    if not _port_open(host, preferred):
        return preferred, False
    # Otherwise find a free port nearby.
    for p in range(preferred + 1, preferred + 11):
        if _port_is_ours(host, p):
            return p, True
        if not _port_open(host, p):
            return p, False
    return preferred, False


def main(argv: list[str] | None = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(prog="link2mp3", description="Local YouTube/Spotify -> MP3 downloader")
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "5000")), help="Port (default: 5000)")
    parser.add_argument("--no-open", action="store_true", help="Do not open the browser automatically")
    parser.add_argument("--install-desktop", action="store_true", help="Create desktop/start menu shortcuts (and best-effort taskbar pin)")
    args = parser.parse_args(argv)

    if args.install_desktop:
        from .desktop import install_desktop
        created = install_desktop()
        if created:
            print("Desktop integration created:")
            for item in created:
                print(f" - {item}")
        else:
            print("No desktop entries were created (unsupported environment or missing tools).")
        return 0

    if not _ffmpeg_location():
        print("[link2mp3] Warning: ffmpeg not found on PATH. MP3 conversion may fail.")
        print("           Install ffmpeg: https://ffmpeg.org/download.html")

    port, already_running = _pick_port(args.host, args.port)
    url = f"http://{args.host}:{port}"

    if already_running:
        print(f"link2mp3 is already running at {url}")
        print("Opening it in your browser...")
        if not args.no_open:
            webbrowser.open(url)
        return 0

    print(f"link2mp3 running at {url}")
    print("Paste a YouTube/Spotify link, rename it, and download the MP3.")
    print("")
    print("============================================================")
    print("  ❤️  HELP KEEP LINK2MP3 FREE FOR EVERYONE")
    print("")
    print("  If this app saved you time or brought your favorite")
    print("  music closer, please consider supporting it.")
    print("")
    print("  Building and maintaining tools like this takes real")
    print("  effort, late nights, and ongoing cost.")
    print("")
    print("  Your small donation helps keep Link2MP3 free, alive,")
    print("  and improving for everyone.")
    print("")
    print("  Scan the donation QR code inside the app to support.")
    print("============================================================")
    print("")
    print("Press Ctrl+C to stop.")

    if not args.no_open:
        _open_browser(url)

    try:
        app.run(host=args.host, port=port, debug=False)
    except OSError as e:
        # Race condition fallback: if port got taken, try to open existing app
        if _port_is_ours(args.host, port):
            if not args.no_open:
                webbrowser.open(url)
            return 0
        print(f"[link2mp3] Could not start server: {e}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
