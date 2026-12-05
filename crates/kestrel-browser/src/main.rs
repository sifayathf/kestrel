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
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::window::{Icon, Window, WindowBuilder};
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
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum HostEvent {
    #[serde(rename_all = "camelCase")]
    InitState {
        state: Option<PersistedState>,
        memory: SystemMemorySnapshot,
        platform: &'static str,
    },
    #[serde(rename_all = "camelCase")]
    MemorySnapshot { memory: SystemMemorySnapshot },
    #[serde(rename_all = "camelCase")]
    TabTitleChanged { tab_id: String, title: String },
    #[serde(rename_all = "camelCase")]
    TabUrlChanged { tab_id: String, url: String },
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
    Ui(UiCommand),
    Host(HostEvent),
    Tick,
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
    let tab_id_nav = tab_id.to_string();
    let tab_id_title = tab_id.to_string();
    let tab_id_load = tab_id.to_string();
    let tab_id_new_win = tab_id.to_string();
    let proxy_nav = proxy.clone();
    let proxy_title = proxy.clone();
    let proxy_load = proxy.clone();
    let proxy_new_win = proxy.clone();
    let proxy_dl = proxy.clone();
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
        .with_navigation_handler(move |target_url: String| {
            let lvl = *level_nav.lock().unwrap();
            if shield_nav.should_block_url(&target_url, lvl) {
                let _ = proxy_nav.send_event(UserEvent::Host(HostEvent::TrackerBlocked {
                    tab_id: tab_id_nav.clone(),
                    delta: 1,
                }));
                return false;
            }
            true
        })
        .with_document_title_changed_handler(move |title| {
            if !title.trim().is_empty() {
                let _ = proxy_title.send_event(UserEvent::Host(HostEvent::TabTitleChanged {
                    tab_id: tab_id_title.clone(),
                    title,
                }));
            }
        })
        .with_on_page_load_handler(move |event, loaded_url| match event {
            PageLoadEvent::Started => {
                *load_start_cb.lock().unwrap() = Instant::now();
                let _ = proxy_load.send_event(UserEvent::Host(HostEvent::TabLoadingChanged {
                    tab_id: tab_id_load.clone(),
                    loading: true,
                    load_ms: None,
                }));
            }
            PageLoadEvent::Finished => {
                let elapsed = load_start_cb.lock().unwrap().elapsed().as_millis() as u64;
                if loaded_url.starts_with("http://") || loaded_url.starts_with("https://") {
                    let _ = proxy_load.send_event(UserEvent::Host(HostEvent::TabUrlChanged {
                        tab_id: tab_id_load.clone(),
                        url: loaded_url,
                    }));
                }
                let _ = proxy_load.send_event(UserEvent::Host(HostEvent::TabLoadingChanged {
                    tab_id: tab_id_load.clone(),
                    loading: false,
                    load_ms: Some(elapsed.max(1)),
                }));
            }
        })
        .with_new_window_req_handler(move |req_url: String| {
            // Allow OAuth/SSO popups (e.g., Google Sign-In on Claude) to open natively with window.opener intact
            if is_auth_popup_url(&req_url) {
                return true;
            }
            if req_url.starts_with("http://") || req_url.starts_with("https://") {
                let _ = proxy_new_win.send_event(UserEvent::Host(HostEvent::OpenNewTab {
                    url: req_url,
                }));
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
            let _ = proxy_dl.send_event(UserEvent::Host(HostEvent::DownloadUpdate {
                id: format!("dl-{}", kestrel_core::now_epoch_secs()),
                filename,
                source: dl_url,
                size_mb: 0.0,
                progress: 100,
                completed: true,
                local_path: Some(target.to_string_lossy().to_string()),
            }));
            true
        });

    let lower_url = url.to_ascii_lowercase();
    let is_exempt_url = lower_url.contains("browserbench.org")
        || lower_url.contains("://localhost")
        || lower_url.contains("://127.0.0.1");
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
                "--enable-gpu-rasterization --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=msWebOOUI,msPdfOOUI",
            );
        }
    }

    let mut last_state: Option<PersistedState> = load_state();
    if let Some(ref st) = last_state {
        apply_process_priority(st.settings.performance_mode);
    } else {
        apply_process_priority(PerformanceMode::Frugal);
    }

    let rt = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .worker_threads(2)
        .build()
        .expect("tokio runtime");

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let window = WindowBuilder::new()
        .with_title("Kestrel Browser")
        .with_window_icon(load_window_icon())
        .with_inner_size(LogicalSize::new(1280.0, 820.0))
        .with_min_inner_size(LogicalSize::new(800.0, 560.0))
        .with_resizable(true)
        .with_minimizable(true)
        .with_maximizable(true)
        .with_decorations(false)
        .build(&event_loop)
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

    let webdata_dir = kestrel_core::config_dir().join("webdata");
    let _ = std::fs::create_dir_all(&webdata_dir);
    let mut web_context = WebContext::new(Some(webdata_dir));
    let mut incognito_context = WebContext::new(None);

    #[cfg(target_os = "linux")]
    let gtk_fixed = {
        let fixed = gtk::Fixed::new();
        let vbox = window.default_vbox().expect("linux default vbox");
        vbox.pack_start(&fixed, true, true, 0);
        fixed.show_all();
        fixed
    };

    let proxy_ipc = proxy.clone();
    let chrome_builder = WebViewBuilder::new()
        .with_custom_protocol("kestrel-ui".into(), |_id, request| {
            serve_embedded_asset(request.uri().path())
        })
        .with_url("kestrel-ui://localhost/index.html")
        .with_ipc_handler(move |req| {
            if let Ok(cmd) = serde_json::from_str::<UiCommand>(req.body()) {
                let _ = proxy_ipc.send_event(UserEvent::Ui(cmd));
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

    // Background 3-second ticker for real RAM telemetry & idle tab hibernation
    let proxy_tick = proxy.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(3));
        if proxy_tick.send_event(UserEvent::Tick).is_err() {
            break;
        }
    });

    struct ManagedWebView {
        webview: WebView,
        url: String,
        last_rect: Option<(i32, i32, i32, i32)>,
        visible: bool,
    }

    let shield = Arc::new(TrackerShield::new());
    let shield_level = Arc::new(Mutex::new(ShieldLevel::Strict));
    let mut content_webviews: HashMap<String, ManagedWebView> = HashMap::new();
    let mut memory_monitor = MemoryMonitor::new();
    let mut activity = TabActivityTracker::new(180);
    let mut current_primary_id = String::new();
    let mut current_secondary_id: Option<String> = None;

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::NewEvents(StartCause::Init) => {}
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if let Some(ref st) = last_state {
                    let _ = save_state(st);
                }
                *control_flow = ControlFlow::Exit;
            }
            Event::UserEvent(user_ev) => match user_ev {
                UserEvent::Host(host_ev) => {
                    if let HostEvent::TabUrlChanged { ref tab_id, ref url } = host_ev {
                        if let Some(managed) = content_webviews.get_mut(tab_id) {
                            managed.url = url.clone();
                        }
                    }
                    emit_to_chrome(&chrome_webview, &host_ev);
                }
                UserEvent::Tick => {
                    if let Some(ref st) = last_state {
                        if st.settings.performance_mode == PerformanceMode::Frugal
                            && st.settings.auto_suspend_tabs
                            && !current_primary_id.is_empty()
                        {
                            let idle_ids = activity.collect_idle_tabs(
                                &st.tabs,
                                &current_primary_id,
                                current_secondary_id.as_deref(),
                            );
                            if !idle_ids.is_empty() {
                                for id in &idle_ids {
                                    content_webviews.remove(id);
                                }
                                emit_to_chrome(
                                    &chrome_webview,
                                    &HostEvent::TabAutoSuspended { tab_ids: idle_ids },
                                );
                            }
                        }
                    }
                }
                UserEvent::Ui(cmd) => match cmd {
                    UiCommand::Ready => {
                        if let Some(ref st) = last_state {
                            apply_process_priority(st.settings.performance_mode);
                        }
                        let mem = memory_monitor.sample();
                        let platform = if cfg!(target_os = "windows") {
                            "windows"
                        } else {
                            "linux"
                        };
                        emit_to_chrome(
                            &chrome_webview,
                            &HostEvent::InitState {
                                state: last_state.clone(),
                                memory: mem,
                                platform,
                            },
                        );
                    }
                    UiCommand::DragWindow => {
                        let _ = window.drag_window();
                    }
                    UiCommand::WindowAction { action } => match action.as_str() {
                        "minimize" => window.set_minimized(true),
                        "toggle_maximize" => window.set_maximized(!window.is_maximized()),
                        "close" => {
                            if let Some(ref st) = last_state {
                                let _ = save_state(st);
                            }
                            *control_flow = ControlFlow::Exit;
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
                        *shield_level.lock().unwrap() = lvl;
                        current_primary_id = primary_tab_id.clone();
                        current_secondary_id = secondary_tab_id.clone();
                        activity.touch(&primary_tab_id);
                        if let Some(ref sec_id) = secondary_tab_id {
                            activity.touch(sec_id);
                        }

                        // Keep live webpages visible when a floating dropdown/popover has an overlay_rect cutout;
                        // only hide all webviews for full-screen overlays (overlay_open && overlay_rect.is_none()).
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

                        // Hide only webviews that should NOT be visible
                        for (tid, managed) in content_webviews.iter_mut() {
                            if !desired_visible.contains_key(tid.as_str()) && managed.visible {
                                let _ = managed.webview.set_visible(false);
                                managed.visible = false;
                            }
                        }

                        let scale = window.scale_factor();
                        let active_cutout = if overlay_open {
                            overlay_rect.as_ref()
                        } else {
                            None
                        };

                        // Show/update only webviews that SHOULD be visible
                        for (tid, (turl, rect)) in desired_visible {
                            let quantized = (
                                rect.x.round() as i32,
                                rect.y.round() as i32,
                                rect.width.round() as i32,
                                rect.height.round() as i32,
                            );
                            if let Some(managed) = content_webviews.get_mut(tid) {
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
                                    &window,
                                    #[cfg(target_os = "linux")]
                                    &gtk_fixed,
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
                                    content_webviews.insert(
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
                        if let Some(managed) = content_webviews.get_mut(&tab_id) {
                            if !is_internal_url(&url) {
                                let _ = managed.webview.load_url(&url);
                                managed.url = url;
                            } else if managed.visible {
                                let _ = managed.webview.set_visible(false);
                                managed.visible = false;
                            }
                        }
                    }
                    UiCommand::TabBack { tab_id } => {
                        if let Some(managed) = content_webviews.get(&tab_id) {
                            let _ = managed.webview.evaluate_script("window.history.back();");
                        }
                    }
                    UiCommand::TabForward { tab_id } => {
                        if let Some(managed) = content_webviews.get(&tab_id) {
                            let _ = managed.webview.evaluate_script("window.history.forward();");
                        }
                    }
                    UiCommand::TabReload { tab_id } => {
                        if let Some(managed) = content_webviews.get(&tab_id) {
                            let _ = managed.webview.evaluate_script("window.location.reload();");
                        }
                    }
                    UiCommand::SuspendTab { tab_id } => {
                        // Drop the WebView to immediately reclaim 100% of its renderer RAM
                        content_webviews.remove(&tab_id);
                    }
                    UiCommand::CloseTab { tab_id } => {
                        content_webviews.remove(&tab_id);
                        activity.remove(&tab_id);
                    }
                    UiCommand::ToggleReaderMode {
                        tab_id,
                        enabled,
                        theme,
                    } => {
                        if let Some(managed) = content_webviews.get(&tab_id) {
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
                                let _ = proxy_prog.send_event(UserEvent::Host(
                                    HostEvent::DownloadUpdate {
                                        id: id_clone.clone(),
                                        filename: name_clone.clone(),
                                        source: url_clone.clone(),
                                        size_mb: (mb * 10.0).round() / 10.0,
                                        progress: pct,
                                        completed: pct >= 100,
                                        local_path: None,
                                    },
                                ));
                            })
                            .await;

                            match res {
                                Ok((bytes, path)) => {
                                    let mb = (bytes as f64) / (1024.0 * 1024.0);
                                    let _ = proxy_dl.send_event(UserEvent::Host(
                                        HostEvent::DownloadUpdate {
                                            id: dl_id,
                                            filename,
                                            source: url,
                                            size_mb: (mb * 10.0).round() / 10.0,
                                            progress: 100,
                                            completed: true,
                                            local_path: Some(path.to_string_lossy().to_string()),
                                        },
                                    ));
                                }
                                Err(_) => {}
                            }
                        });
                    }
                    UiCommand::RequestMemorySnapshot => {
                        let mem = memory_monitor.sample();
                        emit_to_chrome(&chrome_webview, &HostEvent::MemorySnapshot { memory: mem });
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
                            let _ = proxy_imp.send_event(UserEvent::Host(ev));
                        });
                    }
                },
            },
            _ => {}
        }
    });
}
