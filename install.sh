#!/usr/bin/env bash
set -euo pipefail

# link2mp3 installer (macOS / Linux)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh | bash

REPO_URL="${LINK2MP3_REPO:-https://github.com/abhanukaushik-ctrlq/link-to-mp3.git}"
APP_NAME="link2mp3"

info() { printf "\033[1;32m[link2mp3]\033[0m %s\n" "$*"; }
warn() { printf "\033[1;33m[link2mp3]\033[0m %s\n" "$*"; }
err()  { printf "\033[1;31m[link2mp3]\033[0m %s\n" "$*" >&2; }

need_cmd() { command -v "$1" >/dev/null 2>&1; }

OS="$(uname -s || echo unknown)"

info "Installing $APP_NAME..."

# 1) Check Python
PY=""
if need_cmd python3; then PY="python3"
elif need_cmd python; then PY="python"
fi

if [ -z "$PY" ]; then
  err "Python 3 is required but not found."
  if [ "$OS" = "Darwin" ]; then
    err "Install it with: brew install python"
  else
    err "Install it with: sudo apt install -y python3 python3-pip python3-venv"
  fi
  exit 1
fi

# 2) Check ffmpeg
if ! need_cmd ffmpeg; then
  warn "ffmpeg not found. MP3 conversion needs ffmpeg."
  if [ "$OS" = "Darwin" ]; then
    if need_cmd brew; then
      info "Installing ffmpeg via Homebrew..."
      brew install ffmpeg || warn "Could not auto-install ffmpeg. Install manually: brew install ffmpeg"
    else
      warn "Install ffmpeg manually: brew install ffmpeg"
    fi
  elif need_cmd apt-get; then
    warn "Install ffmpeg with: sudo apt install -y ffmpeg"
  elif need_cmd dnf; then
    warn "Install ffmpeg with: sudo dnf install -y ffmpeg"
  elif need_cmd pacman; then
    warn "Install ffmpeg with: sudo pacman -S ffmpeg"
  else
    warn "Install ffmpeg from https://ffmpeg.org/download.html"
  fi
fi

# 3) Install with pipx if available, else pip --user
if need_cmd pipx; then
  info "Installing with pipx..."
  pipx install --force "git+${REPO_URL}"
else
  info "pipx not found; installing with pip (--user)..."
  "$PY" -m pip install --user --upgrade "git+${REPO_URL}"
  # Common user bin paths
  export PATH="$HOME/.local/bin:$HOME/Library/Python/3.*/bin:$PATH"
  warn "If 'link2mp3' is not found, add ~/.local/bin to your PATH."
fi

# 4) Desktop integration (Desktop shortcut + Start Menu/Applications + best-effort pin)
if need_cmd link2mp3; then
  info "Creating desktop/start menu shortcuts..."
  link2mp3 --install-desktop || warn "Desktop shortcut creation failed (you can run: link2mp3 --install-desktop)"
else
  warn "link2mp3 command not on PATH yet. Open a new terminal, then run: link2mp3 --install-desktop"
fi

echo
info "Done!"
info "Run:  link2mp3"
info "The app will open at http://127.0.0.1:5000"
