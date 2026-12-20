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
- **Completely free** — no subscription, no “premium plan”, no paywall, no “free trial ends in 3 days”.

---

## All the use cases (yes, all of them)

- **YouTube → MP3**: grab a song, lecture, podcast, interview, or talk as audio.
- **YouTube Music → MP3**: save tracks from YouTube Music links.
- **Spotify track link → MP3**: paste a Spotify track URL and Link2MP3 resolves it to a matching audio download.
- **Rename before download**: clean up messy titles before saving.
- **Save directly to USB/pendrive**: put your USB path in “Save to folder” and the file lands there.
- **Offline listening**: keep music/audio for flights, low-network areas, or old car stereos.
- **Study/work playlists**: download talks/lectures/background music for focused sessions.
- **Quick personal archive**: keep your own local copies for personal use.
- **No-browser-chaos workflow**: no sketchy popups, no fake “Download” buttons, no 12 redirects.
- **Desktop quick access**: open from Desktop/Start Menu/taskbar-Dock and convert in seconds.
- **Progress tracking**: see speed, ETA, and % so you know when it’s safe to unplug your USB.

---

## Free vs the usual giants (friendly roast)

| The usual “giant” experience | Link2MP3 |
|---|---|
| “Premium” to unlock basic stuff | **Completely free** |
| 17 buttons, 3 are ads, 1 is malware’s cousin | 1 clean local app |
| “Your download is ready…” (it’s not) | Real progress + real file |
| Upload your link to mystery servers | Runs locally on **your** machine |
| Random file names like `final_final_v2(3).mp3` | Rename before download |
| No idea when it’ll finish | Speed / ETA / % |
| Can’t save to USB directly | Save straight to your USB/folder |

Built to be simple, local, and free — not a subscription trap.

---

## For the NotebookLM video (a little humour)

- “Other tools: *Please subscribe to Premium Ultra Pro Max Plus.*  Link2MP3: *bro just paste the link.*”
- “I asked for an MP3, not a popup adventure game.”
- “It shows speed, ETA, and progress — unlike my life.”
- “Saves directly to USB, so you can unplug with confidence (and dramatic movie energy).”
- “Built in one command. No 47-step ritual. No sacrifice to the Wi-Fi gods.”
- “Dedicated to Arijit Singh, because even your downloader should have good taste.”

---

## One-command install

### macOS (recommended)
```bash
curl -fsSL "https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh?$(date +%s)" | bash
```

**What the macOS installer does:**
- detects Homebrew (Apple Silicon + Intel paths)
- installs **Python 3** via Homebrew if missing
- installs **ffmpeg** via Homebrew if missing
- installs Link2MP3 in an isolated local environment (safe on PEP 668 systems)
- creates a Desktop/Applications launcher and tries Dock pin (best-effort)
- shows an animated progress bar

**macOS prerequisites (if auto-install can’t run):**
1. Install Homebrew:
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
2. Install Python + ffmpeg:
   ```bash
   brew install python ffmpeg
   ```
3. Re-run the installer command above.

After install, launch:
```bash
link2mp3
```
The app opens automatically at **http://127.0.0.1:5000**.

### Linux
```bash
curl -fsSL "https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh?$(date +%s)" | bash
```

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.ps1 | iex
```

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
- **ffmpeg** (required for MP3 conversion)
- **yt-dlp** (installed automatically)
- **macOS:** Homebrew (installer can use it to install Python/ffmpeg automatically)

### Manual install (if needed)
- **macOS:** `brew install python ffmpeg`
- **Ubuntu/Debian:** `sudo apt install -y python3 python3-venv python3-full ffmpeg`
- **Windows:** install Python 3.9+ and `winget install Gyan.FFmpeg`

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

- **`ffmpeg not found`** → install ffmpeg and restart `link2mp3` (macOS: `brew install ffmpeg`).
- **`python3: command not found` (macOS)** → install Python: `brew install python`, then re-run installer.
- **Homebrew not found (macOS)** → install Homebrew first, then run `brew install python ffmpeg`.
- **Apple Silicon PATH issue** → make sure Homebrew is in PATH (`/opt/homebrew/bin/brew shellenv`), then reopen terminal.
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
