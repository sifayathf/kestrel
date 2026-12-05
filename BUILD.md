# Kestrel Browser — Build & Install Guide

Kestrel Browser is a minimalist, low-RAM desktop browser built in Rust (`tao` + `wry`) with the Google AI Studio UX embedded directly into the native binary.

## Architecture

- **`crates/kestrel-core`**: Persistent settings/bookmarks/tabs/downloads (`state.json`), real OS resident RAM monitoring (`sysinfo`), and automatic idle-tab hibernation reaper.
- **`crates/kestrel-net`**: Zero-allocation Aho-Corasick tracker & telemetry blocker (`TrackerShield`) and async `reqwest` + `tokio` file downloader.
- **`crates/kestrel-browser`**: Native borderless desktop shell (`tao`) with embedded frontend (`rust-embed`), multi-WebView tab & split-pane manager (`wry` WebView2 on Windows, WebKitGTK on Linux), and true tab hibernation (drops inactive WebViews to reclaim 100% of renderer RAM).
- **`crates/kestrel-installer`**: Native Windows installer (`kestrel-setup.exe`) embedding `kestrel.exe`, creating Start Menu & Desktop shortcuts, registering `kestrel://` protocol, and registering Windows Apps & Features uninstaller.

## Windows Build & Install

```powershell
# 1. Build frontend
npm install --legacy-peer-deps
npm run build

# 2. Build portable browser executable
cargo build --release -p kestrel-browser
# Output: target\release\kestrel.exe

# 3. Build Windows Installer (embeds target\release\kestrel.exe)
cargo build --release -p kestrel-installer --features embed-binary
# Output: target\release\kestrel-setup.exe
```

Run `target\release\kestrel-setup.exe` (or `kestrel-setup.exe --silent`) to install Kestrel Browser to `%LOCALAPPDATA%\Programs\Kestrel`. To uninstall, use Windows Settings → Apps → Kestrel Browser or `kestrel-setup.exe --uninstall`.

## Linux Build & Install

Install WebKitGTK & GTK3 development packages first:
- **Ubuntu/Debian**: `sudo apt install -y libwebkit2gtk-4.1-dev libgtk-3-dev pkg-config build-essential`
- **Fedora**: `sudo dnf install -y webkit2gtk4.1-devel gtk3-devel pkg-config gcc`
- **Arch**: `sudo pacman -S --needed webkit2gtk-4.1 gtk3 pkgconf base-devel`

Then run:
```bash
chmod +x packaging/linux/build-linux.sh packaging/linux/install.sh
./packaging/linux/build-linux.sh
./packaging/linux/install.sh
```
