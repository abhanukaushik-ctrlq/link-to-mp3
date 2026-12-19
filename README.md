<div align="center">

<img src="src/link2mp3/static/logo.jpg" width="140" alt="Link2MP3 logo" style="border-radius:24px;" />

# Link2MP3

**Paste a link. Name it. Get your MP3.**  
The simplest local YouTube / YouTube Music / Spotify → MP3 app for Windows, macOS, and Linux.

<br/>

[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-1f6a54)](#one-command-install)
[![Python](https://img.shields.io/badge/python-3.9%2B-2f6f9f)](#requirements)
[![License](https://img.shields.io/badge/license-MIT-7a7a7a)](#license)

</div>

---

## Dedicated to Arijit Singh 🎶

This little app is dedicated to **Arijit Singh** — for the voice that turns ordinary moments into memories.  
If music means something to you, this tool is made to keep it close (for personal use).

---

## Why Link2MP3

- **One command install** — copy, paste, run.
- **No shady websites** — runs locally on your machine (`127.0.0.1`).
- **YouTube / YouTube Music / Spotify track links** supported.
- **Rename before download** — your file, your name.
- **Live progress** — speed, ETA, percent, and status.
- **Save directly to USB/folder** — pick a destination path and it writes there safely.
- **Desktop app feel** — Desktop shortcut + Start Menu/Applications entry (best-effort taskbar/Dock pin).
- **High quality MP3** — powered by `yt-dlp` + `ffmpeg`.

---

## One-command install

### macOS / Linux
```bash
curl -fsSL "https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh?$(date +%s)" | bash
```

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.ps1 | iex
```

That’s it. The installer:
- checks Python
- auto-installs ffmpeg when possible (Homebrew/apt/dnf/pacman)
- installs Link2MP3 in an isolated local environment (safe on PEP 668 systems)
- creates a **Desktop shortcut** and **Start Menu / Applications** entry
- attempts **taskbar/Dock pin** for quick access
- shows an animated progress bar so you know exactly what’s happening

After install, launch:

```bash
link2mp3
```

The app opens automatically at **http://127.0.0.1:5000**.

> Quick access: look for **Link2MP3** on your Desktop / Start Menu / Applications. On supported systems it’s also pinned to the taskbar/Dock.

---

## How to use

1. Run `link2mp3`
2. Paste a YouTube / YouTube Music / Spotify track link
3. (Optional) Click **Fetch title**
4. Rename the file if you want
5. (Optional) Set **Save to folder** (e.g. your USB path) to save directly there
6. Click **Convert & Download MP3**

You’ll see live download progress (speed, ETA, %). If you’re saving to a USB, wait for the **“Saved to: …”** message before unplugging.

---

## Save directly to a USB

Set the **Save to folder** field to your USB mount/path, for example:

- Linux: `/run/media/<you>/<USB_NAME>`
- macOS: `/Volumes/<USB_NAME>`
- Windows: `E:\Music`

Link2MP3 will write the MP3 there and flush it to disk before marking it done.

---

## Requirements

- **Python 3.9+**
- **ffmpeg** (required for MP3 conversion; installer tries to install it automatically)
- **yt-dlp** (installed automatically)

### Manual ffmpeg install (if needed)
- **macOS:** `brew install ffmpeg`
- **Ubuntu/Debian:** `sudo apt install -y ffmpeg`
- **Windows:** `winget install Gyan.FFmpeg`

---

## Manual install (developers)

```bash
git clone https://github.com/abhanukaushik-ctrlq/link-to-mp3.git
cd link-to-mp3
python3 -m venv .venv
# macOS/Linux
. .venv/bin/activate
# Windows (PowerShell): .\.venv\Scripts\Activate.ps1
pip install -e .
link2mp3 --install-desktop
link2mp3
```

---

## Troubleshooting

- **`ffmpeg not found`** → install ffmpeg and restart `link2mp3`.
- **“Failed to fetch” after update** → stop old server (`pkill -f link2mp3`) and relaunch `link2mp3`, then hard refresh the page (`Ctrl+Shift+R`).
- **Spotify gives wrong match** → paste the direct YouTube/YouTube Music link for exact results.
- **Desktop icon doesn’t open** → run `link2mp3 --install-desktop` and check `~/.local/share/link2mp3/launcher.log`.

---

## Notes

- Runs locally on your computer. Your links and files are not uploaded to a hosted converter.
- For personal use only. Please respect copyright and platform terms.
- The app logo/image is for personal/demo use — replace it if you redistribute publicly.

## License

MIT
