#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use kestrel_core::{
    is_internal_url, load_state, save_state, BookmarkItem, HistoryEntry, MemoryMonitor,
    PerformanceMode, PersistedState, ShieldLevel, SystemMemorySnapshot, TabActivityTracker,
};
use kestrel_net::{default_download_dir, download_file, TrackerShield};
use rust_embed::RustEmbed;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tao::dpi::{LogicalPosition, LogicalSize};
use tao::event::{Event, StartCause, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget};
use tao::window::{Fullscreen, Icon, Window, WindowBuilder, WindowId};
use wry::http::Response as HttpResponse;
use wry::{PageLoadEvent, Rect, WebContext, WebView, WebViewBuilder};

#[cfg(target_os = "linux")]
use tao::platform::unix::WindowExtUnix;
#[cfg(target_os = "linux")]
use wry::WebViewBuilderExtUnix;
#[cfg(target_os = "windows")]
use wry::WebViewExtWindows;

#[derive(RustEmbed)]
#[folder = "../../dist"]
struct FrontendAssets;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ViewportRect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum UiCommand {
    Ready,
    DragWindow,
    #[serde(rename_all = "camelCase")]
    WindowAction {
        action: String,
    },
    #[serde(rename_all = "camelCase")]
    SyncViewport {
        primary_tab_id: String,
        primary_url: String,
        secondary_tab_id: Option<String>,
        secondary_url: Option<String>,
        primary_rect: Option<ViewportRect>,
        secondary_rect: Option<ViewportRect>,
        overlay_open: bool,
        #[serde(default)]
        overlay_rect: Option<ViewportRect>,
        #[serde(default)]
        incognito: bool,
        shield_level: ShieldLevel,
    },
    #[serde(rename_all = "camelCase")]
    TabNavigate {
        tab_id: String,
        url: String,
    },
    #[serde(rename_all = "camelCase")]
    TabBack {
        tab_id: String,
    },
    #[serde(rename_all = "camelCase")]
    TabForward {
        tab_id: String,
    },
    #[serde(rename_all = "camelCase")]
    TabReload {
        tab_id: String,
    },
    #[serde(rename_all = "camelCase")]
    SuspendTab {
        tab_id: String,
    },
    #[serde(rename_all = "camelCase")]
    CloseTab {
        tab_id: String,
    },
    #[serde(rename_all = "camelCase")]
    ToggleReaderMode {
        tab_id: String,
        enabled: bool,
        theme: String,
    },
    #[serde(rename_all = "camelCase")]
    SaveState {
        state: PersistedState,
    },
    #[serde(rename_all = "camelCase")]
    StartDownload {
        url: String,
        filename: String,
    },
    RequestMemorySnapshot,
    #[serde(rename_all = "camelCase")]
    SetPerformanceMode {
        mode: PerformanceMode,
    },
    #[serde(rename_all = "camelCase")]
    ImportFromChrome {
        import_bookmarks: bool,
        import_history: bool,
    },
    #[serde(rename_all = "camelCase")]
    OpenNewWindow {
        incognito: bool,
        #[serde(default)]
        url: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    SetTabZoom {
        tab_id: String,
        zoom: f64,
    },
    #[serde(rename_all = "camelCase")]
    FindInPage {
        tab_id: String,
        query: String,
        forward: bool,
        #[serde(default)]
        clear: bool,
        #[serde(default)]
        step: Option<i32>,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum HostEvent {
    #[serde(rename_all = "camelCase")]
    InitState {
        state: Option<PersistedState>,
        memory: SystemMemorySnapshot,
        platform: &'static str,
        launch_mode: &'static str,
    },
    #[serde(rename_all = "camelCase")]
    MemorySnapshot { memory: SystemMemorySnapshot },
    #[serde(rename_all = "camelCase")]
    TabTitleChanged { tab_id: String, title: String },
    #[serde(rename_all = "camelCase")]
    TabUrlChanged { tab_id: String, url: String },
    #[serde(rename_all = "camelCase")]
    TabFaviconChanged { tab_id: String, favicon_url: String },
    #[serde(rename_all = "camelCase")]
    TabZoomRequested { tab_id: String, direction: String },
    #[serde(rename_all = "camelCase")]
    TabZoomChanged { tab_id: String, zoom: f64 },
    #[serde(rename_all = "camelCase")]
    FullscreenChanged { fullscreen: bool },
    #[serde(rename_all = "camelCase")]
    FindMatchesUpdated {
        tab_id: String,
        current: usize,
        total: usize,
    },
    #[serde(rename_all = "camelCase")]
    ContextMenuRequested {
        tab_id: String,
        x: f64,
        y: f64,
        link_url: Option<String>,
        link_text: Option<String>,
        img_url: Option<String>,
        selection: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    TabLoadingChanged {
        tab_id: String,
        loading: bool,
        load_ms: Option<u64>,
    },
    #[serde(rename_all = "camelCase")]
    TrackerBlocked { tab_id: String, delta: u32 },
    #[serde(rename_all = "camelCase")]
    TabAutoSuspended { tab_ids: Vec<String> },
    #[serde(rename_all = "camelCase")]
    OpenNewTab { url: String },
    #[serde(rename_all = "camelCase")]
    DownloadUpdate {
        id: String,
        filename: String,
        source: String,
        size_mb: f64,
        progress: u8,
        completed: bool,
        local_path: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    ChromeImportResult {
        bookmarks: Vec<BookmarkItem>,
        history: Vec<HistoryEntry>,
        imported_bookmarks: usize,
        imported_history: usize,
        error: Option<String>,
    },
}

enum UserEvent {
    Ui { window_id: WindowId, cmd: UiCommand },
    Host { window_id: Option<WindowId>, event: HostEvent },
    Tick,
}

struct ManagedWebView {
    webview: WebView,
    url: String,
    last_rect: Option<(i32, i32, i32, i32)>,
    visible: bool,
}

struct BrowserWindowState {
    window: Window,
    chrome_webview: WebView,
    content_webviews: HashMap<String, ManagedWebView>,
    tab_zooms: HashMap<String, f64>,
    current_primary_id: String,
    current_secondary_id: Option<String>,
    launch_mode: &'static str,
    is_secondary: bool,
    pending_initial_url: Option<String>,
    #[cfg(target_os = "linux")]
    gtk_fixed: gtk::Fixed,
}

fn create_browser_window(
    event_loop: &EventLoopWindowTarget<UserEvent>,
    proxy: &EventLoopProxy<UserEvent>,
    web_context: &mut WebContext,
    launch_mode: &'static str,
    is_secondary: bool,
) -> BrowserWindowState {
    let window = WindowBuilder::new()
        .with_title(if launch_mode == "incognito" {
            "Kestrel Browser (Incognito)"
        } else {
            "Kestrel Browser"
        })
        .with_window_icon(load_window_icon())
        .with_inner_size(LogicalSize::new(1280.0, 820.0))
        .with_min_inner_size(LogicalSize::new(800.0, 560.0))
        .with_resizable(true)
        .with_minimizable(true)
        .with_maximizable(true)
        .with_decorations(false)
        .build(event_loop)
        .expect("failed to create window");

    #[cfg(target_os = "windows")]
    {
        use tao::platform::windows::WindowExtWindows;
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            GetWindowLongW, SetWindowLongW, GWL_STYLE, WS_MAXIMIZEBOX, WS_MINIMIZEBOX, WS_SYSMENU,
            WS_THICKFRAME,
        };
        let hwnd = HWND(window.hwnd() as *mut core::ffi::c_void);
        unsafe {
            let style = GetWindowLongW(hwnd, GWL_STYLE);
            let desired = style
                | (WS_SYSMENU.0 as i32)
                | (WS_MINIMIZEBOX.0 as i32)
                | (WS_MAXIMIZEBOX.0 as i32)
                | (WS_THICKFRAME.0 as i32);
            if desired != style {
                SetWindowLongW(hwnd, GWL_STYLE, desired);
            }
        }
    }

    #[cfg(target_os = "linux")]
    let gtk_fixed = {
        let fixed = gtk::Fixed::new();
        let vbox = window.default_vbox().expect("linux default vbox");
        vbox.pack_start(&fixed, true, true, 0);
        fixed.show_all();
        fixed
    };

    let win_id = window.id();
    let proxy_ipc = proxy.clone();
    let chrome_builder = WebViewBuilder::with_web_context(web_context)
        .with_custom_protocol("kestrel-ui".into(), |_id, request| {
            serve_embedded_asset(request.uri().path())
        })
        .with_url("kestrel-ui://localhost/index.html")
        .with_ipc_handler(move |req| {
            if let Ok(cmd) = serde_json::from_str::<UiCommand>(req.body()) {
                let _ = proxy_ipc.send_event(UserEvent::Ui {
                    window_id: win_id,
                    cmd,
                });
            }
        });

    #[cfg(not(target_os = "linux"))]
    let chrome_webview = chrome_builder
        .build(&window)
        .expect("failed to build chrome webview");

    #[cfg(target_os = "linux")]
    let chrome_webview = chrome_builder
        .build_gtk(&gtk_fixed)
        .expect("failed to build linux chrome webview");

    BrowserWindowState {
        window,
        chrome_webview,
        content_webviews: HashMap::new(),
        tab_zooms: HashMap::new(),
        current_primary_id: String::new(),
        current_secondary_id: None,
        launch_mode,
        is_secondary,
        pending_initial_url: None,
        #[cfg(target_os = "linux")]
        gtk_fixed,
    }
}

fn serve_embedded_asset(path: &str) -> HttpResponse<std::borrow::Cow<'static, [u8]>> {
    let clean = path.trim_start_matches('/');
    let key = if clean.is_empty() { "index.html" } else { clean };

    let asset = FrontendAssets::get(key).or_else(|| FrontendAssets::get("index.html"));
    match asset {
        Some(file) => {
            let mime = mime_guess::from_path(key).first_or_octet_stream();
            HttpResponse::builder()
                .status(200)
                .header("Content-Type", mime.as_ref())
                .body(file.data)
                .unwrap()
        }
        None => HttpResponse::builder()
            .status(404)
            .header("Content-Type", "text/plain")
            .body(std::borrow::Cow::Borrowed(b"Kestrel UI asset not found".as_slice()))
            .unwrap(),
    }
}

fn emit_to_chrome(chrome: &WebView, event: &HostEvent) {
    if let Ok(json) = serde_json::to_string(event) {
        let script = format!(
            "window.dispatchEvent(new CustomEvent('kestrel:host', {{ detail: {json} }}));"
        );
        let _ = chrome.evaluate_script(&script);
    }
}

fn to_wry_rect(r: &ViewportRect) -> Rect {
    Rect {
        position: LogicalPosition::new(r.x.max(0.0), r.y.max(0.0)).into(),
        size: LogicalSize::new(r.width.max(1.0), r.height.max(1.0)).into(),
    }
}

fn load_window_icon() -> Option<Icon> {
    let bytes = include_bytes!("../../../assets/kestrel.png");
    let img = image::load_from_memory(bytes).ok()?.into_rgba8();
    let (w, h) = img.dimensions();
    Icon::from_rgba(img.into_raw(), w, h).ok()
}

fn is_auth_popup_url(url: &str) -> bool {
    let u = url.to_ascii_lowercase();
    u == "about:blank"
        || u.contains("accounts.google.com")
        || u.contains("/gsi/")
        || u.contains("oauth")
        || u.contains("openid")
        || u.contains("appleid.apple.com")
        || u.contains("login.microsoftonline.com")
        || u.contains("login.live.com")
        || u.contains("github.com/login")
        || u.contains("auth0.com")
        || u.contains("okta.com")
}

fn build_content_webview(
    window: &Window,
    #[cfg(target_os = "linux")] gtk_box: &gtk::Fixed,
    web_context: &mut WebContext,
    incognito: bool,
    tab_id: &str,
    url: &str,
    rect: &ViewportRect,
    shield: Arc<TrackerShield>,
    shield_level: Arc<Mutex<ShieldLevel>>,
    proxy: EventLoopProxy<UserEvent>,
) -> Option<WebView> {
    let win_id = window.id();
    let tab_id_nav = tab_id.to_string();
    let tab_id_title = tab_id.to_string();
    let tab_id_load = tab_id.to_string();
    let tab_id_new_win = tab_id.to_string();
    let tab_id_ipc = tab_id.to_string();
    let proxy_nav = proxy.clone();
    let proxy_title = proxy.clone();
    let proxy_load = proxy.clone();
    let proxy_new_win = proxy.clone();
    let proxy_dl = proxy.clone();
    let proxy_ipc = proxy.clone();
    let shield_nav = shield.clone();
    let level_nav = shield_level.clone();
    let load_start = Arc::new(Mutex::new(Instant::now()));
    let load_start_cb = load_start.clone();

    let current_level = *shield_level.lock().unwrap();
    let init_js = shield.init_script(current_level);

    let mut builder = WebViewBuilder::with_web_context(web_context)
        .with_incognito(incognito)
        .with_url(url)
        .with_bounds(to_wry_rect(rect))
        .with_visible(true)
        .with_hotkeys_zoom(true)
        .with_navigation_handler(move |target_url: String| {
            let lvl = *level_nav.lock().unwrap();
            if shield_nav.should_block_url(&target_url, lvl) {
                let _ = proxy_nav.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TrackerBlocked {
                        tab_id: tab_id_nav.clone(),
                        delta: 1,
                    },
                });
                return false;
            }
            true
        })
        .with_document_title_changed_handler(move |title| {
            if !title.trim().is_empty() {
                let _ = proxy_title.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabTitleChanged {
                        tab_id: tab_id_title.clone(),
                        title,
                    },
                });
            }
        })
        .with_on_page_load_handler(move |event, loaded_url| match event {
            PageLoadEvent::Started => {
                *load_start_cb.lock().unwrap() = Instant::now();
                let _ = proxy_load.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabLoadingChanged {
                        tab_id: tab_id_load.clone(),
                        loading: true,
                        load_ms: None,
                    },
                });
            }
            PageLoadEvent::Finished => {
                let elapsed = load_start_cb.lock().unwrap().elapsed().as_millis() as u64;
                if loaded_url.starts_with("http://") || loaded_url.starts_with("https://") {
                    let _ = proxy_load.send_event(UserEvent::Host {
                        window_id: Some(win_id),
                        event: HostEvent::TabUrlChanged {
                            tab_id: tab_id_load.clone(),
                            url: loaded_url,
                        },
                    });
                }
                let _ = proxy_load.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabLoadingChanged {
                        tab_id: tab_id_load.clone(),
                        loading: false,
                        load_ms: Some(elapsed.max(1)),
                    },
                });
            }
        })
        .with_new_window_req_handler(move |req_url: String| {
            // Allow OAuth/SSO popups (e.g., Google Sign-In on Claude) to open natively with window.opener intact
            if is_auth_popup_url(&req_url) {
                return true;
            }
            if req_url.starts_with("http://") || req_url.starts_with("https://") {
                let _ = proxy_new_win.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::OpenNewTab {
                        url: req_url,
                    },
                });
            }
            let _ = &tab_id_new_win;
            false
        })
        .with_download_started_handler(move |dl_url, dest_path| {
            let filename = dest_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("download.bin")
                .to_string();
            let target = default_download_dir().join(&filename);
            *dest_path = target.clone();
            let _ = proxy_dl.send_event(UserEvent::Host {
                window_id: None,
                event: HostEvent::DownloadUpdate {
                    id: format!("dl-{}", kestrel_core::now_epoch_secs()),
                    filename,
                    source: dl_url,
                    size_mb: 0.0,
                    progress: 100,
                    completed: true,
                    local_path: Some(target.to_string_lossy().to_string()),
                },
            });
            true
        });

    let lower_url = url.to_ascii_lowercase();
    let is_exempt_url = lower_url.contains("browserbench.org")
        || lower_url.contains("://localhost")
        || lower_url.contains("://127.0.0.1");
    let input_hook_js = r#"(() => {
  if (window.__kestrelInputHooked) return;
  window.__kestrelInputHooked = true;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      window.ipc && window.ipc.postMessage('kestrel:fullscreen');
      return;
    }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key;
    if (k === '=' || k === '+' || k === 'Add') {
      e.preventDefault();
      window.ipc && window.ipc.postMessage('kestrel:zoom:in');
    } else if (k === '-' || k === '_' || k === 'Subtract') {
      e.preventDefault();
      window.ipc && window.ipc.postMessage('kestrel:zoom:out');
    } else if (k === '0') {
      e.preventDefault();
      window.ipc && window.ipc.postMessage('kestrel:zoom:reset');
    }
  }, { capture: true });
  window.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    // Let precision touchpad pinch gestures (small pixel deltaY) flow natively to WebView2's 60fps optical pinch-to-zoom.
    if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 40) {
      e.preventDefault();
      window.ipc && window.ipc.postMessage(e.deltaY < 0 ? 'kestrel:zoom:in' : 'kestrel:zoom:out');
    }
  }, { passive: false, capture: true });
  const postSpaUrl = () => {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      window.ipc && window.ipc.postMessage('kestrel:url:' + location.href);
    }
  };
  const origPushState = history.pushState;
  history.pushState = function(...args) {
    const res = origPushState.apply(this, args);
    postSpaUrl();
    return res;
  };
  const origReplaceState = history.replaceState;
  history.replaceState = function(...args) {
    const res = origReplaceState.apply(this, args);
    postSpaUrl();
    return res;
  };
  window.addEventListener('popstate', postSpaUrl);
  window.addEventListener('hashchange', postSpaUrl);
  window.addEventListener('contextmenu', (e) => {
    const target = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
    const link = target && target.closest ? target.closest('a[href]') : null;
    const img = target && target.closest ? target.closest('img[src]') : null;
    const sel = window.getSelection ? window.getSelection().toString().trim() : '';
    e.preventDefault();
    window.ipc && window.ipc.postMessage('kestrel:contextmenu:' + JSON.stringify({
      x: e.clientX,
      y: e.clientY,
      linkUrl: link ? link.href : null,
      linkText: link ? (link.innerText || '').trim().slice(0, 80) : null,
      imgUrl: img ? img.src : null,
      selection: sel ? sel.slice(0, 200) : null,
    }));
  }, { capture: true });
  window.__kestrelFindState = { q: '', idx: 0 };
  window.__kestrelFind = function(query, stepDelta, clear) {
    try {
      if (clear || !query) {
        if (window.CSS && CSS.highlights) {
          CSS.highlights.delete('kestrel-find-all');
          CSS.highlights.delete('kestrel-find-active');
        }
        window.__kestrelFindState = { q: '', idx: 0 };
        window.ipc && window.ipc.postMessage('kestrel:findcount:0:0');
        return;
      }
      if (!document.getElementById('__kestrel_find_style')) {
        const st = document.createElement('style');
        st.id = '__kestrel_find_style';
        st.textContent = '::highlight(kestrel-find-all){background:#fef08a;color:#18181b;} ::highlight(kestrel-find-active){background:#fb923c;color:#18181b;}';
        (document.head || document.documentElement).appendChild(st);
      }
      const lower = query.toLowerCase();
      const ranges = [];
      const root = document.body || document.documentElement;
      if (root) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const p = node.parentElement;
          if (!p) continue;
          const tag = p.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'INPUT') continue;
          const txt = node.nodeValue || '';
          const txtLower = txt.toLowerCase();
          let pos = 0;
          while ((pos = txtLower.indexOf(lower, pos)) !== -1) {
            const r = document.createRange();
            r.setStart(node, pos);
            r.setEnd(node, pos + query.length);
            ranges.push(r);
            pos += query.length;
            if (ranges.length >= 2000) break;
          }
          if (ranges.length >= 2000) break;
        }
      }
      let idx = 0;
      if (ranges.length > 0) {
        if (window.__kestrelFindState.q === lower && stepDelta !== 0) {
          idx = (window.__kestrelFindState.idx + stepDelta + ranges.length) % ranges.length;
        }
        if (window.CSS && CSS.highlights && typeof Highlight !== 'undefined') {
          CSS.highlights.set('kestrel-find-all', new Highlight(...ranges));
          CSS.highlights.set('kestrel-find-active', new Highlight(ranges[idx]));
        }
        const el = ranges[idx].startContainer.parentElement;
        if (el && el.scrollIntoView) {
          el.scrollIntoView({ block: 'center', behavior: 'instant' });
        }
      } else if (window.CSS && CSS.highlights) {
        CSS.highlights.delete('kestrel-find-all');
        CSS.highlights.delete('kestrel-find-active');
      }
      window.__kestrelFindState = { q: lower, idx };
      const cur = ranges.length > 0 ? idx + 1 : 0;
      window.ipc && window.ipc.postMessage('kestrel:findcount:' + cur + ':' + ranges.length);
    } catch (_) {}
  };
  let lastFavicon = '';
  const postFavicon = () => {
    try {
      const iconEl = document.querySelector('link[rel="icon"], link[rel="shortcut icon"], link[rel~="icon"], link[rel="apple-touch-icon"]');
      const rawHref = iconEl && iconEl.getAttribute('href');
      if (!rawHref) return;
      const resolved = new URL(rawHref, location.href).href;
      if (resolved && resolved !== lastFavicon) {
        lastFavicon = resolved;
        window.ipc && window.ipc.postMessage('kestrel:favicon:' + resolved);
      }
    } catch (_) {}
  };
  window.addEventListener('DOMContentLoaded', postFavicon);
  window.addEventListener('load', postFavicon);
  window.addEventListener('popstate', postFavicon);
  window.addEventListener('hashchange', postFavicon);
  const observeHead = () => {
    if (!document.head) return;
    new MutationObserver(postFavicon).observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'rel'] });
    postFavicon();
  };
  if (document.head) observeHead();
  else window.addEventListener('DOMContentLoaded', observeHead, { once: true });
})();"#;
    builder = builder
        .with_ipc_handler(move |req| {
            let msg = req.body().as_str();
            let direction = match msg {
                "kestrel:zoom:in" => Some("in"),
                "kestrel:zoom:out" => Some("out"),
                "kestrel:zoom:reset" => Some("reset"),
                _ => None,
            };
            if let Some(dir) = direction {
                let _ = proxy_ipc.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabZoomRequested {
                        tab_id: tab_id_ipc.clone(),
                        direction: dir.to_string(),
                    },
                });
            } else if msg == "kestrel:fullscreen" {
                let _ = proxy_ipc.send_event(UserEvent::Ui {
                    window_id: win_id,
                    cmd: UiCommand::WindowAction {
                        action: "toggle_fullscreen".to_string(),
                    },
                });
            } else if let Some(url) = msg.strip_prefix("kestrel:url:") {
                let _ = proxy_ipc.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabUrlChanged {
                        tab_id: tab_id_ipc.clone(),
                        url: url.to_string(),
                    },
                });
            } else if let Some(fav) = msg.strip_prefix("kestrel:favicon:") {
                let _ = proxy_ipc.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabFaviconChanged {
                        tab_id: tab_id_ipc.clone(),
                        favicon_url: fav.to_string(),
                    },
                });
            } else if let Some(rest) = msg.strip_prefix("kestrel:findcount:") {
                let mut parts = rest.split(':');
                let current = parts.next().and_then(|s| s.parse::<usize>().ok()).unwrap_or(0);
                let total = parts.next().and_then(|s| s.parse::<usize>().ok()).unwrap_or(0);
                let _ = proxy_ipc.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::FindMatchesUpdated {
                        tab_id: tab_id_ipc.clone(),
                        current,
                        total,
                    },
                });
            } else if let Some(json_str) = msg.strip_prefix("kestrel:contextmenu:") {
                if let Ok(val) = serde_json::from_str::<serde_json::Value>(json_str) {
                    let _ = proxy_ipc.send_event(UserEvent::Host {
                        window_id: Some(win_id),
                        event: HostEvent::ContextMenuRequested {
                            tab_id: tab_id_ipc.clone(),
                            x: val.get("x").and_then(|v| v.as_f64()).unwrap_or(0.0),
                            y: val.get("y").and_then(|v| v.as_f64()).unwrap_or(0.0),
                            link_url: val.get("linkUrl").and_then(|v| v.as_str()).map(|s| s.to_string()),
                            link_text: val.get("linkText").and_then(|v| v.as_str()).map(|s| s.to_string()),
                            img_url: val.get("imgUrl").and_then(|v| v.as_str()).map(|s| s.to_string()),
                            selection: val.get("selection").and_then(|v| v.as_str()).map(|s| s.to_string()),
                        },
                    });
                }
            }
        })
        .with_initialization_script(input_hook_js);
    if !init_js.is_empty() && !is_exempt_url {
        builder = builder.with_initialization_script(&init_js);
    }

    #[cfg(not(target_os = "linux"))]
    {
        builder.build_as_child(window).ok()
    }

    #[cfg(target_os = "linux")]
    {
        let _ = window;
        builder.build_gtk(gtk_box).ok()
    }
}

#[cfg(target_os = "windows")]
fn apply_webview_overlay_cutout(
    webview: &WebView,
    pane_rect: &ViewportRect,
    overlay_rect: Option<&ViewportRect>,
    scale: f64,
) {
    use windows::Win32::Foundation::{BOOL, HWND};
    use windows::Win32::Graphics::Gdi::{
        CombineRgn, CreateRectRgn, DeleteObject, SetWindowRgn, HRGN, RGN_DIFF,
    };

    let controller = webview.controller();
    let mut hwnd = HWND::default();
    if unsafe { controller.ParentWindow(&mut hwnd) }.is_err() || hwnd.0.is_null() {
        return;
    }

    if let Some(ov) = overlay_rect {
        let pw = (pane_rect.width * scale).round() as i32;
        let ph = (pane_rect.height * scale).round() as i32;
        let ox = ((ov.x - pane_rect.x) * scale).floor() as i32;
        let oy = ((ov.y - pane_rect.y) * scale).floor() as i32;
        let or = ((ov.x - pane_rect.x + ov.width) * scale).ceil() as i32;
        let ob = ((ov.y - pane_rect.y + ov.height) * scale).ceil() as i32;

        unsafe {
            let full_rgn = CreateRectRgn(0, 0, pw.max(1), ph.max(1));
            let cut_rgn = CreateRectRgn(ox, oy, or, ob);
            let final_rgn = CreateRectRgn(0, 0, 0, 0);
            CombineRgn(final_rgn, full_rgn, cut_rgn, RGN_DIFF);
            let _ = DeleteObject(full_rgn);
            let _ = DeleteObject(cut_rgn);
            SetWindowRgn(hwnd, final_rgn, BOOL(1));
        }
    } else {
        unsafe {
            SetWindowRgn(hwnd, HRGN::default(), BOOL(1));
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn apply_webview_overlay_cutout(
    _webview: &WebView,
    _pane_rect: &ViewportRect,
    _overlay_rect: Option<&ViewportRect>,
    _scale: f64,
) {
}

#[cfg(target_os = "windows")]
fn apply_process_priority(mode: PerformanceMode) {
    use windows::Win32::System::Threading::{
        GetCurrentProcess, ProcessPowerThrottling, SetPriorityClass, SetProcessInformation,
        ABOVE_NORMAL_PRIORITY_CLASS, NORMAL_PRIORITY_CLASS, PROCESS_POWER_THROTTLING_CURRENT_VERSION,
        PROCESS_POWER_THROTTLING_EXECUTION_SPEED, PROCESS_POWER_THROTTLING_STATE,
    };
    let (class, state_mask) = match mode {
        PerformanceMode::Performance => (ABOVE_NORMAL_PRIORITY_CLASS, 0),
        PerformanceMode::Frugal => (NORMAL_PRIORITY_CLASS, 0),
    };
    unsafe {
        let proc_handle = GetCurrentProcess();
        let _ = SetPriorityClass(proc_handle, class);
        // Opt out of Windows 11 EcoQoS execution-speed throttling for active browser responsiveness
        let mut throttling = PROCESS_POWER_THROTTLING_STATE {
            Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION,
            ControlMask: PROCESS_POWER_THROTTLING_EXECUTION_SPEED,
            StateMask: state_mask,
        };
        let _ = SetProcessInformation(
            proc_handle,
            ProcessPowerThrottling,
            (&mut throttling as *mut PROCESS_POWER_THROTTLING_STATE).cast(),
            std::mem::size_of::<PROCESS_POWER_THROTTLING_STATE>() as u32,
        );
    }
}

#[cfg(not(target_os = "windows"))]
fn apply_process_priority(_mode: PerformanceMode) {}

#[cfg(target_os = "windows")]
fn trim_working_set() {
    use windows::Win32::System::Threading::{GetCurrentProcess, SetProcessWorkingSetSize};
    unsafe {
        let _ = SetProcessWorkingSetSize(GetCurrentProcess(), usize::MAX, usize::MAX);
    }
}

#[cfg(not(target_os = "windows"))]
fn trim_working_set() {}

fn chrome_default_profile_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let p = PathBuf::from(local).join("Google").join("Chrome").join("User Data").join("Default");
            if p.exists() {
                return Some(p);
            }
        }
    }
    #[cfg(target_os = "linux")]
    {
        if let Ok(home) = std::env::var("HOME") {
            let chrome = PathBuf::from(&home).join(".config").join("google-chrome").join("Default");
            if chrome.exists() {
                return Some(chrome);
            }
            let chromium = PathBuf::from(&home).join(".config").join("chromium").join("Default");
            if chromium.exists() {
                return Some(chromium);
            }
        }
    }
    None
}

fn parse_chrome_bookmark_node(
    node: &serde_json::Value,
    parent_folder_id: Option<String>,
    out: &mut Vec<BookmarkItem>,
    counter: &mut usize,
) {
    let node_type = node.get("type").and_then(|v| v.as_str()).unwrap_or("");
    let title = node.get("name").and_then(|v| v.as_str()).unwrap_or("").trim();
    if node_type == "folder" {
        let folder_id = if !title.is_empty() && parent_folder_id.is_some() || title != "Bookmarks bar" && title != "Other bookmarks" && title != "Mobile bookmarks" {
            *counter += 1;
            let id = format!("chrome-folder-{}", *counter);
            out.push(BookmarkItem {
                id: id.clone(),
                title: if title.is_empty() { "Imported Folder".to_string() } else { title.to_string() },
                url: String::new(),
                domain: "Folder".to_string(),
                category: "Folder".to_string(),
                favicon_kind: "volt".to_string(),
                is_folder: true,
                folder_id: parent_folder_id.clone(),
            });
            Some(id)
        } else {
            parent_folder_id.clone()
        };
        if let Some(children) = node.get("children").and_then(|v| v.as_array()) {
            for child in children {
                parse_chrome_bookmark_node(child, folder_id.clone(), out, counter);
            }
        }
    } else if node_type == "url" {
        if let Some(url_str) = node.get("url").and_then(|v| v.as_str()) {
            if url_str.starts_with("http://") || url_str.starts_with("https://") {
                *counter += 1;
                let domain = url_str
                    .split("://")
                    .nth(1)
                    .and_then(|s| s.split('/').next())
                    .unwrap_or("web")
                    .to_string();
                out.push(BookmarkItem {
                    id: format!("chrome-bm-{}", *counter),
                    title: if title.is_empty() { domain.clone() } else { title.to_string() },
                    url: url_str.to_string(),
                    domain,
                    category: "Chrome Import".to_string(),
                    favicon_kind: "web".to_string(),
                    is_folder: false,
                    folder_id: parent_folder_id,
                });
            }
        }
    }
}

fn import_from_chrome(import_bookmarks: bool, import_history: bool) -> HostEvent {
    let Some(profile_dir) = chrome_default_profile_dir() else {
        return HostEvent::ChromeImportResult {
            bookmarks: Vec::new(),
            history: Vec::new(),
            imported_bookmarks: 0,
            imported_history: 0,
            error: Some("Google Chrome profile folder not found on this device.".to_string()),
        };
    };

    let mut bookmarks = Vec::new();
    let mut history = Vec::new();
    let mut errors = Vec::new();

    if import_bookmarks {
        let bm_path = profile_dir.join("Bookmarks");
        match std::fs::read_to_string(&bm_path) {
            Ok(raw) => match serde_json::from_str::<serde_json::Value>(&raw) {
                Ok(json) => {
                    let mut counter = 0usize;
                    if let Some(roots) = json.get("roots").and_then(|r| r.as_object()) {
                        for key in ["bookmark_bar", "other", "synced"] {
                            if let Some(root_node) = roots.get(key) {
                                let root_folder = if key == "other" {
                                    counter += 1;
                                    let id = format!("chrome-folder-{counter}");
                                    bookmarks.push(BookmarkItem {
                                        id: id.clone(),
                                        title: "Other Bookmarks".to_string(),
                                        url: String::new(),
                                        domain: "Folder".to_string(),
                                        category: "Folder".to_string(),
                                        favicon_kind: "volt".to_string(),
                                        is_folder: true,
                                        folder_id: None,
                                    });
                                    Some(id)
                                } else {
                                    None
                                };
                                if let Some(children) = root_node.get("children").and_then(|v| v.as_array()) {
                                    for child in children {
                                        parse_chrome_bookmark_node(child, root_folder.clone(), &mut bookmarks, &mut counter);
                                    }
                                }
                            }
                        }
                    }
                }
                Err(e) => errors.push(format!("Bookmarks parse error: {e}")),
            },
            Err(e) => errors.push(format!("Bookmarks read error: {e}")),
        }
    }

    if import_history {
        let hist_path = profile_dir.join("History");
        if hist_path.exists() {
            let tmp_path = std::env::temp_dir().join(format!(
                "kestrel_chrome_hist_{}.db",
                kestrel_core::now_epoch_secs()
            ));
            if std::fs::copy(&hist_path, &tmp_path).is_ok() {
                if let Ok(conn) = rusqlite::Connection::open_with_flags(
                    &tmp_path,
                    rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
                ) {
                    if let Ok(mut stmt) = conn.prepare(
                        "SELECT url, title FROM urls WHERE url LIKE 'http%' ORDER BY last_visit_time DESC LIMIT 250",
                    ) {
                        if let Ok(rows) = stmt.query_map([], |row| {
                            let url: String = row.get(0)?;
                            let title: String = row.get(1)?;
                            Ok((url, title))
                        }) {
                            for (idx, row) in rows.flatten().enumerate() {
                                let (url, title) = row;
                                history.push(HistoryEntry {
                                    id: format!("chrome-hist-{idx}-{}", kestrel_core::now_epoch_secs()),
                                    title: if title.trim().is_empty() { url.clone() } else { title },
                                    url,
                                    favicon_kind: "web".to_string(),
                                    visited_at: "Imported from Chrome".to_string(),
                                });
                            }
                        }
                    }
                }
                let _ = std::fs::remove_file(&tmp_path);
            } else {
                errors.push("Could not copy Chrome History database.".to_string());
            }
        }
    }

    let imported_bookmarks = bookmarks.iter().filter(|b| !b.is_folder).count();
    let imported_history = history.len();
    HostEvent::ChromeImportResult {
        bookmarks,
        history,
        imported_bookmarks,
        imported_history,
        error: if errors.is_empty() { None } else { Some(errors.join("; ")) },
    }
}

fn main() {
    #[cfg(target_os = "windows")]
    if std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none() {
        // Safety: called single-threaded at the start of main() before spawning threads.
        unsafe {
            std::env::set_var(
                "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
                "--enable-gpu-rasterization --enable-pinch --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=msWebOOUI,msPdfOOUI",
            );
        }
    }

    let start_incognito = std::env::args().any(|a| a == "--incognito");
    let is_secondary_window = start_incognito || std::env::args().any(|a| a == "--new-window");
    let launch_mode: &'static str = if start_incognito {
        "incognito"
    } else if is_secondary_window {
        "new-window"
    } else {
        "normal"
    };

    let mut last_state: Option<PersistedState> = load_state();
    if let Some(ref st) = last_state {
        apply_process_priority(st.settings.performance_mode);
    } else {
        apply_process_priority(PerformanceMode::Frugal);
    }

    let rt = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .worker_threads(1)
        .build()
        .expect("tokio runtime");

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let webdata_dir = kestrel_core::config_dir().join("webdata");
    let _ = std::fs::create_dir_all(&webdata_dir);
    let mut web_context = WebContext::new(Some(webdata_dir));
    let mut incognito_context = WebContext::new(None);

    let initial_win = create_browser_window(
        &event_loop,
        &proxy,
        &mut web_context,
        launch_mode,
        is_secondary_window,
    );
    let mut windows_map: HashMap<WindowId, BrowserWindowState> = HashMap::new();
    windows_map.insert(initial_win.window.id(), initial_win);

    // Background 3-second ticker for idle tab hibernation
    let proxy_tick = proxy.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(3));
        if proxy_tick.send_event(UserEvent::Tick).is_err() {
            break;
        }
    });

    let shield = Arc::new(TrackerShield::new());
    let shield_level = Arc::new(Mutex::new(ShieldLevel::Strict));
    let mut memory_monitor = MemoryMonitor::new();
    let mut activity = TabActivityTracker::new(180);

    event_loop.run(move |event, event_loop_target, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::NewEvents(StartCause::Init) => {}
            Event::WindowEvent {
                window_id,
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if let Some(win_state) = windows_map.get(&window_id) {
                    if !win_state.is_secondary {
                        if let Some(ref st) = last_state {
                            let _ = save_state(st);
                        }
                    }
                }
                windows_map.remove(&window_id);
                trim_working_set();
                if windows_map.is_empty() {
                    *control_flow = ControlFlow::Exit;
                }
            }
            Event::UserEvent(user_ev) => match user_ev {
                UserEvent::Host { window_id, event: host_ev } => {
                    if let Some(wid) = window_id {
                        if let Some(win_state) = windows_map.get_mut(&wid) {
                            if let HostEvent::TabUrlChanged { ref tab_id, ref url } = host_ev {
                                if let Some(managed) = win_state.content_webviews.get_mut(tab_id) {
                                    managed.url = url.clone();
                                }
                            }
                            emit_to_chrome(&win_state.chrome_webview, &host_ev);
                        }
                    } else {
                        for win_state in windows_map.values() {
                            emit_to_chrome(&win_state.chrome_webview, &host_ev);
                        }
                    }
                }
                UserEvent::Tick => {
                    if let Some(ref st) = last_state {
                        if st.settings.performance_mode == PerformanceMode::Frugal
                            && st.settings.auto_suspend_tabs
                        {
                            let mut trimmed = false;
                            for win_state in windows_map.values_mut() {
                                if win_state.current_primary_id.is_empty() {
                                    continue;
                                }
                                let idle_ids = activity.collect_idle_tabs(
                                    &st.tabs,
                                    &win_state.current_primary_id,
                                    win_state.current_secondary_id.as_deref(),
                                );
                                if !idle_ids.is_empty() {
                                    for id in &idle_ids {
                                        win_state.content_webviews.remove(id);
                                    }
                                    emit_to_chrome(
                                        &win_state.chrome_webview,
                                        &HostEvent::TabAutoSuspended { tab_ids: idle_ids },
                                    );
                                    trimmed = true;
                                }
                            }
                            if trimmed {
                                trim_working_set();
                            }
                        }
                    }
                }
                UserEvent::Ui { window_id, cmd } => match cmd {
                    UiCommand::Ready => {
                        if let Some(ref st) = last_state {
                            apply_process_priority(st.settings.performance_mode);
                        }
                        if let Some(win_state) = windows_map.get_mut(&window_id) {
                            let mem = memory_monitor.sample();
                            let platform = if cfg!(target_os = "windows") {
                                "windows"
                            } else {
                                "linux"
                            };
                            emit_to_chrome(
                                &win_state.chrome_webview,
                                &HostEvent::InitState {
                                    state: last_state.clone(),
                                    memory: mem,
                                    platform,
                                    launch_mode: win_state.launch_mode,
                                },
                            );
                            if let Some(init_url) = win_state.pending_initial_url.take() {
                                emit_to_chrome(
                                    &win_state.chrome_webview,
                                    &HostEvent::OpenNewTab { url: init_url },
                                );
                            }
                        }
                    }
                    UiCommand::DragWindow => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            let _ = win_state.window.drag_window();
                        }
                    }
                    UiCommand::WindowAction { action } => match action.as_str() {
                        "minimize" => {
                            if let Some(win_state) = windows_map.get(&window_id) {
                                win_state.window.set_minimized(true);
                                trim_working_set();
                            }
                        }
                        "toggle_maximize" => {
                            if let Some(win_state) = windows_map.get(&window_id) {
                                win_state
                                    .window
                                    .set_maximized(!win_state.window.is_maximized());
                            }
                        }
                        "toggle_fullscreen" => {
                            if let Some(win_state) = windows_map.get(&window_id) {
                                let next_fs = win_state.window.fullscreen().is_none();
                                win_state.window.set_fullscreen(if next_fs {
                                    Some(Fullscreen::Borderless(None))
                                } else {
                                    None
                                });
                                let _ = proxy.send_event(UserEvent::Host {
                                    window_id: Some(window_id),
                                    event: HostEvent::FullscreenChanged { fullscreen: next_fs },
                                });
                            }
                        }
                        "close" => {
                            if let Some(win_state) = windows_map.get(&window_id) {
                                if !win_state.is_secondary {
                                    if let Some(ref st) = last_state {
                                        let _ = save_state(st);
                                    }
                                }
                            }
                            windows_map.remove(&window_id);
                            trim_working_set();
                            if windows_map.is_empty() {
                                *control_flow = ControlFlow::Exit;
                            }
                        }
                        _ => {}
                    },
                    UiCommand::SyncViewport {
                        primary_tab_id,
                        primary_url,
                        secondary_tab_id,
                        secondary_url,
                        primary_rect,
                        secondary_rect,
                        overlay_open,
                        overlay_rect,
                        incognito,
                        shield_level: lvl,
                    } => {
                        let Some(win_state) = windows_map.get_mut(&window_id) else {
                            return;
                        };
                        *shield_level.lock().unwrap() = lvl;
                        win_state.current_primary_id = primary_tab_id.clone();
                        win_state.current_secondary_id = secondary_tab_id.clone();
                        activity.touch(&primary_tab_id);
                        if let Some(ref sec_id) = secondary_tab_id {
                            activity.touch(sec_id);
                        }

                        let hide_all = overlay_open && overlay_rect.is_none();

                        let mut desired_visible: HashMap<&str, (&str, &ViewportRect)> = HashMap::new();
                        if !hide_all {
                            if let Some(ref rect) = primary_rect {
                                if !is_internal_url(&primary_url)
                                    && (primary_url.starts_with("http://")
                                        || primary_url.starts_with("https://"))
                                {
                                    desired_visible.insert(&primary_tab_id, (&primary_url, rect));
                                }
                            }
                            if let (Some(sec_id), Some(sec_url), Some(sec_rect)) = (
                                secondary_tab_id.as_deref(),
                                secondary_url.as_deref(),
                                secondary_rect.as_ref(),
                            ) {
                                if !is_internal_url(sec_url)
                                    && (sec_url.starts_with("http://")
                                        || sec_url.starts_with("https://"))
                                {
                                    desired_visible.insert(sec_id, (sec_url, sec_rect));
                                }
                            }
                        }

                        for (tid, managed) in win_state.content_webviews.iter_mut() {
                            if !desired_visible.contains_key(tid.as_str()) && managed.visible {
                                let _ = managed.webview.set_visible(false);
                                managed.visible = false;
                            }
                        }

                        let scale = win_state.window.scale_factor();
                        let active_cutout = if overlay_open {
                            overlay_rect.as_ref()
                        } else {
                            None
                        };

                        for (tid, (turl, rect)) in desired_visible {
                            let quantized = (
                                rect.x.round() as i32,
                                rect.y.round() as i32,
                                rect.width.round() as i32,
                                rect.height.round() as i32,
                            );
                            if let Some(managed) = win_state.content_webviews.get_mut(tid) {
                                if managed.url != turl {
                                    let _ = managed.webview.load_url(turl);
                                    managed.url = turl.to_string();
                                }
                                if managed.last_rect != Some(quantized) {
                                    let _ = managed.webview.set_bounds(to_wry_rect(rect));
                                    managed.last_rect = Some(quantized);
                                }
                                if !managed.visible {
                                    let _ = managed.webview.set_visible(true);
                                    managed.visible = true;
                                }
                                apply_webview_overlay_cutout(
                                    &managed.webview,
                                    rect,
                                    active_cutout,
                                    scale,
                                );
                            } else {
                                let ctx = if incognito {
                                    &mut incognito_context
                                } else {
                                    &mut web_context
                                };
                                if let Some(wv) = build_content_webview(
                                    &win_state.window,
                                    #[cfg(target_os = "linux")]
                                    &win_state.gtk_fixed,
                                    ctx,
                                    incognito,
                                    tid,
                                    turl,
                                    rect,
                                    shield.clone(),
                                    shield_level.clone(),
                                    proxy.clone(),
                                ) {
                                    apply_webview_overlay_cutout(&wv, rect, active_cutout, scale);
                                    if let Some(&saved_zoom) = win_state.tab_zooms.get(tid) {
                                        if (saved_zoom - 1.0).abs() > f64::EPSILON {
                                            let _ = wv.zoom(saved_zoom);
                                        }
                                    }
                                    win_state.content_webviews.insert(
                                        tid.to_string(),
                                        ManagedWebView {
                                            webview: wv,
                                            url: turl.to_string(),
                                            last_rect: Some(quantized),
                                            visible: true,
                                        },
                                    );
                                }
                            }
                        }
                    }
                    UiCommand::TabNavigate { tab_id, url } => {
                        if let Some(win_state) = windows_map.get_mut(&window_id) {
                            if let Some(managed) = win_state.content_webviews.get_mut(&tab_id) {
                                if !is_internal_url(&url) {
                                    let _ = managed.webview.load_url(&url);
                                    managed.url = url;
                                } else if managed.visible {
                                    let _ = managed.webview.set_visible(false);
                                    managed.visible = false;
                                }
                            }
                        }
                    }
                    UiCommand::TabBack { tab_id } => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            if let Some(managed) = win_state.content_webviews.get(&tab_id) {
                                let _ = managed.webview.evaluate_script("window.history.back();");
                            }
                        }
                    }
                    UiCommand::TabForward { tab_id } => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            if let Some(managed) = win_state.content_webviews.get(&tab_id) {
                                let _ = managed.webview.evaluate_script("window.history.forward();");
                            }
                        }
                    }
                    UiCommand::TabReload { tab_id } => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            if let Some(managed) = win_state.content_webviews.get(&tab_id) {
                                let _ = managed.webview.evaluate_script("window.location.reload();");
                            }
                        }
                    }
                    UiCommand::SuspendTab { tab_id } => {
                        if let Some(win_state) = windows_map.get_mut(&window_id) {
                            win_state.content_webviews.remove(&tab_id);
                            trim_working_set();
                        }
                    }
                    UiCommand::CloseTab { tab_id } => {
                        if let Some(win_state) = windows_map.get_mut(&window_id) {
                            win_state.content_webviews.remove(&tab_id);
                        }
                        activity.remove(&tab_id);
                        trim_working_set();
                    }
                    UiCommand::ToggleReaderMode {
                        tab_id,
                        enabled,
                        theme,
                    } => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            if let Some(managed) = win_state.content_webviews.get(&tab_id) {
                                if enabled {
                                    let bg = if theme == "dark" { "#0F1217" } else { "#FAFAFA" };
                                    let fg = if theme == "dark" { "#E4E4E7" } else { "#18181B" };
                                    let script = format!(
                                        r#"(function(){{
                                          if (document.getElementById('__kestrel_reader')) return;
                                          const art = document.querySelector('article, main, [role="main"]') || document.body;
                                          const clone = art.cloneNode(true);
                                          clone.querySelectorAll('nav, aside, script, style, iframe, .ad, [aria-hidden="true"]').forEach(e => e.remove());
                                          const overlay = document.createElement('div');
                                          overlay.id = '__kestrel_reader';
                                          overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;overflow-y:auto;background:{bg};color:{fg};font-family:Georgia,serif;font-size:18px;line-height:1.75;padding:48px 24px;';
                                          const inner = document.createElement('div');
                                          inner.style.cssText = 'max-width:680px;margin:0 auto;';
                                          const h1 = document.createElement('h1');
                                          h1.textContent = document.title;
                                          h1.style.cssText = 'font-size:28px;font-weight:700;margin-bottom:24px;line-height:1.25;';
                                          inner.appendChild(h1);
                                          inner.appendChild(clone);
                                          overlay.appendChild(inner);
                                          document.body.appendChild(overlay);
                                        }})();"#
                                    );
                                    let _ = managed.webview.evaluate_script(&script);
                                } else {
                                    let _ = managed.webview.evaluate_script(
                                        "document.getElementById('__kestrel_reader')?.remove();",
                                    );
                                }
                            }
                        }
                    }
                    UiCommand::SaveState { state } => {
                        last_state = Some(state.clone());
                        rt.spawn_blocking(move || {
                            let _ = save_state(&state);
                        });
                    }
                    UiCommand::StartDownload { url, filename } => {
                        let proxy_dl = proxy.clone();
                        let dl_id = format!("dl-{}", kestrel_core::now_epoch_secs());
                        let dest: PathBuf = default_download_dir().join(&filename);
                        rt.spawn(async move {
                            let url_clone = url.clone();
                            let name_clone = filename.clone();
                            let id_clone = dl_id.clone();
                            let proxy_prog = proxy_dl.clone();
                            let res = download_file(&url, dest.clone(), move |pct, bytes| {
                                let mb = (bytes as f64) / (1024.0 * 1024.0);
                                let _ = proxy_prog.send_event(UserEvent::Host {
                                    window_id: None,
                                    event: HostEvent::DownloadUpdate {
                                        id: id_clone.clone(),
                                        filename: name_clone.clone(),
                                        source: url_clone.clone(),
                                        size_mb: (mb * 10.0).round() / 10.0,
                                        progress: pct,
                                        completed: pct >= 100,
                                        local_path: None,
                                    },
                                });
                            })
                            .await;

                            if let Ok((bytes, path)) = res {
                                let mb = (bytes as f64) / (1024.0 * 1024.0);
                                let _ = proxy_dl.send_event(UserEvent::Host {
                                    window_id: None,
                                    event: HostEvent::DownloadUpdate {
                                        id: dl_id,
                                        filename,
                                        source: url,
                                        size_mb: (mb * 10.0).round() / 10.0,
                                        progress: 100,
                                        completed: true,
                                        local_path: Some(path.to_string_lossy().to_string()),
                                    },
                                });
                            }
                        });
                    }
                    UiCommand::RequestMemorySnapshot => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            let mem = memory_monitor.sample();
                            emit_to_chrome(
                                &win_state.chrome_webview,
                                &HostEvent::MemorySnapshot { memory: mem },
                            );
                        }
                    }
                    UiCommand::SetPerformanceMode { mode } => {
                        apply_process_priority(mode);
                    }
                    UiCommand::ImportFromChrome {
                        import_bookmarks,
                        import_history,
                    } => {
                        let proxy_imp = proxy.clone();
                        rt.spawn_blocking(move || {
                            let ev = import_from_chrome(import_bookmarks, import_history);
                            let _ = proxy_imp.send_event(UserEvent::Host {
                                window_id: Some(window_id),
                                event: ev,
                            });
                        });
                    }
                    UiCommand::OpenNewWindow { incognito, url } => {
                        let new_mode = if incognito { "incognito" } else { "new-window" };
                        let ctx = if incognito {
                            &mut incognito_context
                        } else {
                            &mut web_context
                        };
                        let mut new_win =
                            create_browser_window(event_loop_target, &proxy, ctx, new_mode, true);
                        new_win.pending_initial_url = url;
                        new_win.window.set_focus();
                        windows_map.insert(new_win.window.id(), new_win);
                    }
                    UiCommand::SetTabZoom { tab_id, zoom } => {
                        let clamped = zoom.clamp(0.25, 3.0);
                        if let Some(win_state) = windows_map.get_mut(&window_id) {
                            win_state.tab_zooms.insert(tab_id.clone(), clamped);
                            if let Some(managed) = win_state.content_webviews.get(&tab_id) {
                                let _ = managed.webview.zoom(clamped);
                            }
                        }
                    }
                    UiCommand::FindInPage {
                        tab_id,
                        query,
                        forward,
                        clear,
                        step,
                    } => {
                        if let Some(win_state) = windows_map.get(&window_id) {
                            if let Some(managed) = win_state.content_webviews.get(&tab_id) {
                                let step_delta = step.unwrap_or(if forward { 1 } else { -1 });
                                if clear || query.is_empty() {
                                    let _ = managed.webview.evaluate_script(
                                        "window.__kestrelFind && window.__kestrelFind('', 0, true);",
                                    );
                                } else if let Ok(q_json) = serde_json::to_string(&query) {
                                    let script = format!(
                                        "window.__kestrelFind && window.__kestrelFind({q_json}, {step_delta}, false);"
                                    );
                                    let _ = managed.webview.evaluate_script(&script);
                                }
                            }
                        }
                    }
                },
            },
            _ => {}
        }
    });
}
