#!/usr/bin/env bash
set -euo pipefail

# Build Kestrel Browser on Linux (Debian/Ubuntu/Fedora/Arch)
# Prerequisites:
#   Ubuntu/Debian: sudo apt install -y libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev pkg-config build-essential
#   Fedora:        sudo dnf install -y webkit2gtk4.1-devel gtk3-devel pkg-config gcc
#   Arch:          sudo pacman -S --needed webkit2gtk-4.1 gtk3 pkgconf base-devel

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

echo "[1/2] Building frontend UI..."
npm install --legacy-peer-deps --no-audit --no-fund
npm run build

echo "[2/2] Building Kestrel Browser (Rust release)..."
cargo build --release -p kestrel-browser

echo "Done! Binary at: $ROOT_DIR/target/release/kestrel"
echo "Run ./packaging/linux/install.sh to install system-wide or per-user."
