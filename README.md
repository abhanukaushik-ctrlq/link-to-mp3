# link2mp3

**Paste a YouTube / YouTube Music / Spotify link → rename → download MP3.**  
A tiny local desktop-style app that runs on your machine. Fast, private, no shady converter sites.

- 🎵 YouTube, YouTube Music, and Spotify track links
- ✏️ Rename the file before downloading
- ⚡ Highest-quality MP3 (`yt-dlp` + `ffmpeg`)
- 🖥️ Installs as an app (Desktop shortcut + Start Menu / Applications)
- 🔒 Runs locally on `127.0.0.1` (your links/files stay on your machine)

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

The installer will:
- check Python + auto-install ffmpeg when possible (Homebrew/apt/dnf/pacman)
- install `link2mp3` in an isolated local environment (safe on PEP 668 systems)
- create a **Desktop shortcut** and **Start Menu / Applications entry**
- (best effort) pin to taskbar/Dock where the OS allows
- show a clean animated install progress in your terminal

## Run

```bash
link2mp3
```

It starts locally and opens the app in your browser: http://127.0.0.1:5000

Options:
```bash
link2mp3 --port 5000
link2mp3 --no-open
link2mp3 --install-desktop   # recreate desktop/start menu shortcuts
```

## Manual install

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

## Requirements

- **Python 3.9+**
- **ffmpeg** (required for MP3 conversion)
- **yt-dlp** (installed automatically)

### Install ffmpeg
- **macOS:** `brew install ffmpeg`
- **Ubuntu/Debian:** `sudo apt install -y ffmpeg`
- **Windows:** `winget install Gyan.FFmpeg`  
  (or download from https://ffmpeg.org/download.html and add to PATH)

## How it works

1. The local app serves a clean static UI.
2. You paste a link (YouTube / YouTube Music / Spotify track).
3. The backend resolves metadata and downloads the best audio with `yt-dlp`.
4. `ffmpeg` converts it to MP3 (high quality), and your browser downloads it with the name you chose.

**Spotify note:** Spotify track links are resolved by metadata and matched on YouTube. For an exact version, paste the YouTube/YouTube Music link directly.

## Desktop app behavior

- **Windows:** creates Desktop + Start Menu shortcuts (and attempts taskbar pin)
- **macOS:** creates a `Link2MP3.app` launcher in Applications (and attempts Dock add)
- **Linux:** creates a `.desktop` app entry (Start Menu) + Desktop shortcut (and attempts GNOME favorites pin)

> Taskbar/Dock pinning is OS-policy dependent; when automatic pinning is blocked, the app is still installed and available from Desktop/Start Menu/Applications.

## Troubleshooting

- **`ffmpeg not found`** → install ffmpeg and restart `link2mp3`.
- **YouTube 403 / extraction errors** → update yt-dlp: `pip install -U yt-dlp` (or reinstall).
- **Wrong Spotify match** → use the direct YouTube/YouTube Music link.

## Legal

For personal use only. Respect copyright and the terms of the platforms you use.

## License

MIT
