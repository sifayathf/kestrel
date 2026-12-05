#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN_SRC="$ROOT_DIR/target/release/kestrel"
DESKTOP_SRC="$ROOT_DIR/packaging/linux/kestrel-browser.desktop"

if [ ! -f "$BIN_SRC" ]; then
  echo "Error: $BIN_SRC not found. Run ./packaging/linux/build-linux.sh first."
  exit 1
fi

if [ "$(id -u)" -eq 0 ]; then
  BIN_DIR="/usr/local/bin"
  APP_DIR="/usr/local/share/applications"
  ICON_DIR="/usr/local/share/icons/hicolor/256x256/apps"
else
  BIN_DIR="${HOME}/.local/bin"
  APP_DIR="${HOME}/.local/share/applications"
  ICON_DIR="${HOME}/.local/share/icons/hicolor/256x256/apps"
fi

mkdir -p "$BIN_DIR" "$APP_DIR" "$ICON_DIR"
install -m 755 "$BIN_SRC" "$BIN_DIR/kestrel"
install -m 644 "$DESKTOP_SRC" "$APP_DIR/kestrel-browser.desktop"
if [ -f "$ROOT_DIR/assets/kestrel.png" ]; then
  install -m 644 "$ROOT_DIR/assets/kestrel.png" "$ICON_DIR/kestrel.png"
fi

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" || true
fi

echo "Kestrel Browser installed to $BIN_DIR/kestrel"
echo "Desktop entry installed to $APP_DIR/kestrel-browser.desktop"
