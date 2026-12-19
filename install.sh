#!/usr/bin/env bash
set -euo pipefail

# link2mp3 installer (macOS / Linux)
# One command:
#   curl -fsSL https://raw.githubusercontent.com/abhanukaushik-ctrlq/link-to-mp3/main/install.sh | bash

REPO_URL="${LINK2MP3_REPO:-https://github.com/abhanukaushik-ctrlq/link-to-mp3.git}"
APP_NAME="link2mp3"
APP_LABEL="Link2MP3"
INSTALL_DIR="${LINK2MP3_HOME:-$HOME/.local/share/link2mp3}"
BIN_DIR="$HOME/.local/bin"

# Colors
if [ -t 1 ] && [ "${NO_COLOR:-}" = "" ]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_DIM=$'\033[2m'
  C_GREEN=$'\033[38;5;42m'
  C_MINT=$'\033[38;5;79m'
  C_AMBER=$'\033[38;5;214m'
  C_RED=$'\033[38;5;203m'
  C_BLUE=$'\033[38;5;75m'
  C_GRAY=$'\033[38;5;245m'
  C_WHITE=$'\033[38;5;255m'
else
  C_RESET=""; C_BOLD=""; C_DIM=""; C_GREEN=""; C_MINT=""; C_AMBER=""; C_RED=""; C_BLUE=""; C_GRAY=""; C_WHITE=""
fi

info()  { printf "%b\n" "${C_MINT}${C_BOLD}  ▸${C_RESET} $*"; }
ok()    { printf "%b\n" "${C_GREEN}${C_BOLD}  ✔${C_RESET} $*"; }
warn()  { printf "%b\n" "${C_AMBER}${C_BOLD}  !${C_RESET} $*"; }
err()   { printf "%b\n" "${C_RED}${C_BOLD}  ✖${C_RESET} $*" >&2; }
dim()   { printf "%b\n" "${C_GRAY}    $*${C_RESET}"; }

need_cmd() { command -v "$1" >/dev/null 2>&1; }

# Spinner
SPIN_PID=""
spin_start() {
  local msg="$1"
  if [ ! -t 1 ]; then
    printf "  ... %s\n" "$msg"
    return
  fi
  local frames=("⠋" "⠙" "⠹" "⠸" "⠼" "⠴" "⠦" "⠧" "⠇" "⠏")
  (
    i=0
    while true; do
      printf "\r${C_BLUE}${C_BOLD}  %s${C_RESET} %s " "${frames[$((i % ${#frames[@]}))]}" "$msg"
      i=$((i+1))
      sleep 0.08
    done
  ) &
  SPIN_PID=$!
  disown "$SPIN_PID" 2>/dev/null || true
}

spin_stop() {
  local status="${1:-0}"
  local msg="${2:-}"
  if [ -n "$SPIN_PID" ]; then
    kill "$SPIN_PID" >/dev/null 2>&1 || true
    wait "$SPIN_PID" 2>/dev/null || true
    SPIN_PID=""
  fi
  if [ -t 1 ]; then
    printf "\r\033[2K"
  fi
  if [ -n "$msg" ]; then
    if [ "$status" -eq 0 ]; then ok "$msg"; else err "$msg"; fi
  fi
}

trap 'spin_stop 1 "Interrupted"; exit 1' INT TERM

banner() {
  printf "\n"
  printf "%b\n" "${C_MINT}${C_BOLD}  ┌──────────────────────────────────────────┐${C_RESET}"
  printf "%b\n" "${C_MINT}${C_BOLD}  │${C_RESET}${C_WHITE}${C_BOLD}        link2mp3  •  installer            ${C_RESET}${C_MINT}${C_BOLD}│${C_RESET}"
  printf "%b\n" "${C_MINT}${C_BOLD}  │${C_RESET}${C_GRAY}    YouTube / Spotify  →  MP3  (local)    ${C_RESET}${C_MINT}${C_BOLD}│${C_RESET}"
  printf "%b\n" "${C_MINT}${C_BOLD}  └──────────────────────────────────────────┘${C_RESET}"
  printf "\n"
}

has_sudo() {
  need_cmd sudo && sudo -n true >/dev/null 2>&1 && return 0
  need_cmd sudo && return 0
  return 1
}

run_sudo() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  elif need_cmd sudo; then
    # If stdin is not a tty (piped install), read password from /dev/tty
    if [ -t 0 ]; then
      sudo "$@"
    elif [ -r /dev/tty ]; then
      sudo "$@" < /dev/tty
    else
      sudo "$@"
    fi
  else
    return 1
  fi
}

install_ffmpeg() {
  if need_cmd ffmpeg; then
    ok "ffmpeg already installed ($(command -v ffmpeg))"
    return 0
  fi

  warn "ffmpeg not found (needed for MP3 conversion)"
  local os="$1"

  if [ "$os" = "Darwin" ]; then
    if need_cmd brew; then
      info "Installing ffmpeg with Homebrew..."
      if brew install ffmpeg; then ok "ffmpeg installed"; return 0; fi
    fi
    warn "Could not auto-install ffmpeg. Install with: brew install ffmpeg"
    return 1
  fi

  # Linux
  if need_cmd apt-get; then
    info "Installing ffmpeg with apt (may ask for your password)..."
    if run_sudo apt-get update -y >/dev/null 2>&1 && run_sudo apt-get install -y ffmpeg; then
      ok "ffmpeg installed"
      return 0
    fi
  elif need_cmd dnf; then
    info "Installing ffmpeg with dnf (may ask for your password)..."
    if run_sudo dnf install -y ffmpeg; then ok "ffmpeg installed"; return 0; fi
  elif need_cmd pacman; then
    info "Installing ffmpeg with pacman (may ask for your password)..."
    if run_sudo pacman -S --noconfirm ffmpeg; then ok "ffmpeg installed"; return 0; fi
  elif need_cmd zypper; then
    info "Installing ffmpeg with zypper..."
    if run_sudo zypper --non-interactive install ffmpeg; then ok "ffmpeg installed"; return 0; fi
  fi

  warn "Couldn't auto-install ffmpeg. Install it manually, then re-run this installer."
  dim "Ubuntu/Debian: sudo apt install -y ffmpeg"
  dim "Fedora:        sudo dnf install -y ffmpeg"
  dim "Arch:          sudo pacman -S ffmpeg"
  return 1
}

ensure_python() {
  local py=""
  if need_cmd python3; then py="python3"
  elif need_cmd python; then py="python"
  fi

  if [ -z "$py" ]; then
    err "Python 3 is required but was not found."
    if [ "$(uname -s)" = "Darwin" ]; then
      dim "Install with: brew install python"
    else
      dim "Install with: sudo apt install -y python3 python3-venv python3-pip python3-full"
    fi
    exit 1
  fi

  # Check venv module
  if ! "$py" -m venv --help >/dev/null 2>&1; then
    warn "python3-venv is missing."
    if need_cmd apt-get; then
      info "Installing python3-venv..."
      run_sudo apt-get install -y python3-venv python3-full >/dev/null 2>&1 || true
    fi
  fi

  # Ensure pip exists in venv creation context
  echo "$py"
}

install_app() {
  local py="$1"
  mkdir -p "$BIN_DIR"
  mkdir -p "$INSTALL_DIR"

  if need_cmd pipx; then
    spin_start "Installing link2mp3 with pipx"
    if pipx install --force "git+${REPO_URL}" >/tmp/link2mp3-install.log 2>&1; then
      spin_stop 0 "Installed with pipx"
    else
      spin_stop 1 "pipx install failed (see /tmp/link2mp3-install.log)"
      dim "Falling back to local venv..."
      _install_venv "$py"
    fi
  else
    _install_venv "$py"
  fi
}

_install_venv() {
  local py="$1"
  spin_start "Creating local app environment"
  if [ ! -x "$INSTALL_DIR/venv/bin/python" ]; then
    "$py" -m venv "$INSTALL_DIR/venv" >/tmp/link2mp3-install.log 2>&1 || {
      spin_stop 1 "Failed to create virtual environment"
      err "Try: sudo apt install -y python3-venv python3-full"
      exit 1
    }
  fi
  spin_stop 0 "Local environment ready"

  spin_start "Installing link2mp3 (this may take a moment)"
  "$INSTALL_DIR/venv/bin/python" -m pip install --upgrade pip >/tmp/link2mp3-install.log 2>&1 || true
  if "$INSTALL_DIR/venv/bin/python" -m pip install --upgrade "git+${REPO_URL}" >>/tmp/link2mp3-install.log 2>&1; then
    spin_stop 0 "link2mp3 installed"
  else
    spin_stop 1 "Installation failed"
    err "See log: /tmp/link2mp3-install.log"
    tail -n 20 /tmp/link2mp3-install.log >&2 || true
    exit 1
  fi

  ln -sf "$INSTALL_DIR/venv/bin/link2mp3" "$BIN_DIR/link2mp3"
  export PATH="$BIN_DIR:$PATH"
}

install_desktop_shortcuts() {
  local cmd_path=""
  if need_cmd link2mp3; then
    cmd_path="$(command -v link2mp3)"
  elif [ -x "$BIN_DIR/link2mp3" ]; then
    cmd_path="$BIN_DIR/link2mp3"
    export PATH="$BIN_DIR:$PATH"
  fi

  if [ -z "$cmd_path" ]; then
    warn "link2mp3 command not found on PATH yet."
    dim "Open a new terminal, then run: link2mp3 --install-desktop"
    return 0
  fi

  spin_start "Creating Desktop / Start Menu shortcuts"
  if "$cmd_path" --install-desktop >/tmp/link2mp3-desktop.log 2>&1; then
    spin_stop 0 "Desktop app shortcuts created"
    # Show what was created
    while IFS= read -r line; do
      [ -n "$line" ] && dim "$line"
    done < /tmp/link2mp3-desktop.log || true
  else
    spin_stop 1 "Could not auto-create shortcuts"
    dim "Run manually: link2mp3 --install-desktop"
  fi
}

ensure_path_hint() {
  case ":$PATH:" in
    *":$BIN_DIR:"*) ;;
    *)
      warn "$BIN_DIR is not in your PATH in this shell."
      dim "Add it (bash/zsh):"
      dim "  echo 'export PATH=\"\$HOME/.local/bin:\$PATH\"' >> ~/.bashrc"
      dim "  source ~/.bashrc"
      ;;
  esac
}

main() {
  banner
  local os
  os="$(uname -s || echo unknown)"

  printf "%b\n" "${C_GRAY}  OS: ${os}   •   Install dir: ${INSTALL_DIR}${C_RESET}"
  printf "\n"

  local py
  py="$(ensure_python)"
  ok "Python ready ($($py --version 2>&1 | head -1))"

  install_ffmpeg "$os" || true
  install_app "$py"
  install_desktop_shortcuts
  ensure_path_hint

  printf "\n"
  printf "%b\n" "${C_GREEN}${C_BOLD}  ╭──────────────────────────────────────────╮${C_RESET}"
  printf "%b\n" "${C_GREEN}${C_BOLD}  │${C_RESET}${C_WHITE}${C_BOLD}   ✓  Link2MP3 installed successfully!    ${C_RESET}${C_GREEN}${C_BOLD}│${C_RESET}"
  printf "%b\n" "${C_GREEN}${C_BOLD}  ╰──────────────────────────────────────────╯${C_RESET}"
  printf "\n"
  printf "%b\n" "${C_WHITE}${C_BOLD}  Launch:${C_RESET}   ${C_MINT}link2mp3${C_RESET}"
  printf "%b\n" "${C_WHITE}${C_BOLD}  Browser:${C_RESET}  ${C_GRAY}http://127.0.0.1:5000${C_RESET}"
  printf "%b\n" "${C_WHITE}${C_BOLD}  Update:${C_RESET}   ${C_GRAY}re-run this same install command${C_RESET}"
  printf "\n"
  printf "%b\n" "${C_GRAY}  Tip: paste a YouTube / Spotify link, rename it, download MP3.${C_RESET}"
  printf "\n"
}

main "$@"
