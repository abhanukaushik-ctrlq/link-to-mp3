<div align="center">

<img src="docs/logo.jpg" width="120" alt="Link2MP3 logo" />

# Link2MP3

**A polished, local-first link-to-MP3 desktop web app.**  
Convert YouTube, YouTube Music, and Spotify track links into clean MP3 files — privately, on your own machine.

<p>
  <a href="#quick-start-macos"><img src="https://img.shields.io/badge/macOS-supported-111111?style=for-the-badge&logo=apple&logoColor=white" alt="macOS supported" /></a>
  <a href="#quick-start-linux"><img src="https://img.shields.io/badge/Linux-supported-111111?style=for-the-badge&logo=linux&logoColor=white" alt="Linux supported" /></a>
  <a href="#quick-start-windows-powershell"><img src="https://img.shields.io/badge/Windows-supported-111111?style=for-the-badge&logo=windows&logoColor=white" alt="Windows supported" /></a>
  <a href="#license"><img src="https://img.shields.io/badge/license-MIT-2ea44f?style=for-the-badge" alt="MIT license" /></a>
</p>

</div>

---

## Overview

Link2MP3 is a lightweight local application built for a simple workflow: paste a link, choose a filename, and save a high-quality MP3.  
It runs on `127.0.0.1`, keeps the experience fast and private, and avoids the clutter of ad-heavy converter sites.

## Highlights

- **Local-first workflow** — runs on your machine, no hosted converter.
- **Multi-source support** — YouTube, YouTube Music, and Spotify track links.
- **Clean output** — rename before download and keep your library organized.
- **Live progress** — real-time status, speed, ETA, and completion feedback.
- **USB/folder output** — save directly to a selected folder or external drive.
- **Desktop integration** — launcher/shortcut setup for quick access.
- **Production-ready installer** — one-command setup for macOS, Linux, and Windows.

## Quick Start (macOS)

```bash
curl -fsSL "https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh?$(date +%s)" | bash
```

The installer automatically:
- detects Homebrew (Apple Silicon + Intel)
- installs Python 3 (if missing)
- installs ffmpeg (if missing)
- installs Link2MP3 in an isolated environment
- creates a desktop/app launcher (best effort)

Then run:

```bash
link2mp3
```

Open: `http://127.0.0.1:5000`

### macOS manual prerequisites (if needed)

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
brew install python ffmpeg
```

## Quick Start (Linux)

```bash
curl -fsSL "https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh?$(date +%s)" | bash
```

## Quick Start (Windows PowerShell)

```powershell
irm https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.ps1 | iex
```

## How It Works

1. Launch `link2mp3`.
2. Paste a YouTube / YouTube Music / Spotify track URL.
3. (Optional) Fetch the title and rename the output file.
4. (Optional) Choose a destination folder (e.g., USB drive).
5. Convert and download your MP3.

## Requirements

- **Python 3.9+**
- **ffmpeg** (required for MP3 conversion)
- **yt-dlp** (installed automatically by the project)
- **macOS:** Homebrew recommended for automatic dependency setup

## Manual Developer Setup

```bash
git clone https://github.com/abhanukaushik-ctrlq/link-to-mp3.git
cd link-to-mp3
python3 -m venv .venv
source .venv/bin/activate   # macOS/Linux
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -U pip
pip install -e .
link2mp3
```

## Troubleshooting

- **`ffmpeg not found`** — install ffmpeg and relaunch (`brew install ffmpeg` on macOS).
- **`python3: command not found` (macOS)** — install Python: `brew install python`.
- **Homebrew not found (macOS)** — install Homebrew, then rerun installer.
- **Apple Silicon PATH issue** — run `eval "$(/opt/homebrew/bin/brew shellenv)"` and reopen Terminal.
- **Failed to fetch after update** — stop old server (`pkill -f link2mp3`), relaunch, hard refresh browser.
- **Spotify result mismatch** — use a direct YouTube/YouTube Music link for exact matching.
- **Desktop shortcut not opening** — run `link2mp3 --install-desktop`.

## Project Structure

```text
src/link2mp3/      Core application (server + desktop integration)
docs/              Static assets/documentation media
install.sh         macOS/Linux installer
install.ps1        Windows installer
```

## Notes

- Designed for personal/local use.
- Please respect copyright and platform terms when downloading content.

## License

MIT © A. Bhanu Kaushik
