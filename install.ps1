# link2mp3 installer (Windows PowerShell)
# Usage:
#   irm https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.ps1 | iex

$ErrorActionPreference = "Stop"
$RepoUrl = if ($env:LINK2MP3_REPO) { $env:LINK2MP3_REPO } else { "https://github.com/abhanukaushik-ctrlq/link-to-mp3.git" }

function Info($msg) { Write-Host "[link2mp3] $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[link2mp3] $msg" -ForegroundColor Yellow }
function Err($msg)  { Write-Host "[link2mp3] $msg" -ForegroundColor Red }

Info "Installing link2mp3..."

# Python
$py = Get-Command python -ErrorAction SilentlyContinue
if (-not $py) { $py = Get-Command py -ErrorAction SilentlyContinue }
if (-not $py) {
  Err "Python 3 is required but not found."
  Err "Install it from https://www.python.org/downloads/ or: winget install Python.Python.3.12"
  exit 1
}

# ffmpeg
$ff = Get-Command ffmpeg -ErrorAction SilentlyContinue
if (-not $ff) {
  Warn "ffmpeg not found. MP3 conversion needs ffmpeg."
  Warn "Install with: winget install Gyan.FFmpeg"
  Warn "Or download from https://ffmpeg.org/download.html and add to PATH."
}

# Install
$pipx = Get-Command pipx -ErrorAction SilentlyContinue
if ($pipx) {
  Info "Installing with pipx..."
  pipx install --force "git+$RepoUrl"
} else {
  Info "pipx not found; installing with pip (--user)..."
  & $py.Source -m pip install --user --upgrade "git+$RepoUrl"
  Warn "If 'link2mp3' is not found, add your Python Scripts folder to PATH."
}

# Desktop integration
$cmd = Get-Command link2mp3 -ErrorAction SilentlyContinue
if ($cmd) {
  Info "Creating Desktop/Start Menu shortcuts..."
  try { & link2mp3 --install-desktop } catch { Warn "Desktop shortcut creation failed. Run: link2mp3 --install-desktop" }
} else {
  Warn "link2mp3 command not on PATH yet. Open a new terminal, then run: link2mp3 --install-desktop"
}

Write-Host ""
Info "Done!"
Info "Run:  link2mp3"
Info "The app will open at http://127.0.0.1:5000"
