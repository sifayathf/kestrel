use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum WorkspaceId {
    Engineering,
    Research,
    Reading,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TabLayoutMode {
    Vertical,
    Horizontal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ShieldLevel {
    Standard,
    Strict,
    Off,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    Dark,
    Light,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ColorSchemeId {
    DefaultLight,
    DefaultDark,
    ModernDark,
    ChromeDark,
    Slate,
    Twilight,
    MidnightEmerald,
    ObsidianRose,
    AmberDusk,
    ChromeLight,
    ChromeClassicLight,
    ChromeMint,
    ChromeLavender,
    ChromeRose,
    ChromeSand,
    ChromeSky,
    ChromePeach,
    ChromeSage,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum TabShape {
    ChromeRefresh,
    ChromeSlim,
    WaveVertical,
    WaveSlant,
    Squared,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum OmniboxBorderId {
    Theme,
    ChromeBlue,
    Sky,
    Neutral,
    Violet,
    Emerald,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ToolbarBorderMode {
    Bottom,
    Top,
    Both,
    None,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum StartupBehavior {
    Ask,
    Restore,
    Fresh,
}

impl Default for StartupBehavior {
    fn default() -> Self {
        Self::Ask
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PerformanceMode {
    Frugal,
    Performance,
}

impl Default for PerformanceMode {
    fn default() -> Self {
        Self::Frugal
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserTab {
    pub id: String,
    pub workspace_id: WorkspaceId,
    pub title: String,
    pub url: String,
    pub history: Vec<String>,
    pub history_index: usize,
    #[serde(default)]
    pub pinned: bool,
    pub suspended: bool,
    pub reader_mode: bool,
    pub memory_mb: f64,
    pub threads: u32,
    pub gpu_mb: f64,
    pub pid: u32,
    pub blocked_trackers: u32,
    pub last_load_ms: u64,
    pub favicon_kind: String,
    #[serde(default)]
    pub favicon_url: Option<String>,
    #[serde(default)]
    pub zoom_level: Option<f64>,
    #[serde(default)]
    pub lifecycle_state: Option<String>,
    #[serde(default)]
    pub scroll_x: Option<f64>,
    #[serde(default)]
    pub scroll_y: Option<f64>,
    #[serde(default)]
    pub muted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserWindowSession {
    pub id: String,
    #[serde(default)]
    pub incognito: bool,
    pub tabs: Vec<BrowserTab>,
    pub active_workspace: WorkspaceId,
    pub primary_tab_id: String,
    pub secondary_tab_id: Option<String>,
    pub focused_pane: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookmarkItem {
    pub id: String,
    pub title: String,
    pub url: String,
    pub domain: String,
    pub category: String,
    pub favicon_kind: String,
    #[serde(default)]
    pub is_folder: bool,
    #[serde(default)]
    pub folder_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadItem {
    pub id: String,
    pub filename: String,
    pub source: String,
    pub size_mb: f64,
    pub progress: u8,
    pub completed: bool,
    pub timestamp: String,
    #[serde(default)]
    pub local_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: String,
    pub title: String,
    pub url: String,
    pub favicon_kind: String,
    pub visited_at: String,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserSettings {
    pub theme: ThemeMode,
    pub color_scheme: ColorSchemeId,
    pub tab_layout: TabLayoutMode,
    pub tab_shape: TabShape,
    pub tab_borders: bool,
    pub toolbar_borders: ToolbarBorderMode,
    #[serde(default)]
    pub show_bookmark_bar: bool,
    #[serde(default)]
    pub bookmark_bar_color: Option<String>,
    #[serde(default)]
    pub bookmark_bar_custom_color: Option<String>,
    #[serde(default)]
    pub bookmark_bar_text_color: Option<String>,
    #[serde(default)]
    pub bookmark_bar_custom_text_color: Option<String>,
    #[serde(default)]
    pub bookmark_bar_font: Option<String>,
    #[serde(default)]
    pub bookmark_bar_font_size: Option<u8>,
    #[serde(default)]
    pub bookmark_bar_height: Option<u16>,
    #[serde(default)]
    pub bookmark_bar_vertical_offset: Option<f64>,
    #[serde(default = "default_true")]
    pub show_split_button: bool,
    #[serde(default = "default_true")]
    pub show_themes_button: bool,
    #[serde(default = "default_true")]
    pub show_settings_button: bool,
    pub omnibox_border: OmniboxBorderId,
    #[serde(default)]
    pub active_tab_glow: Option<String>,
    #[serde(default)]
    pub tab_strip_bottom_line: Option<String>,
    #[serde(default)]
    pub active_tab_gradient: Option<String>,
    #[serde(default)]
    pub active_tab_opacity: Option<f64>,
    #[serde(default)]
    pub custom_gradient_from: Option<String>,
    #[serde(default)]
    pub custom_gradient_mid: Option<String>,
    #[serde(default)]
    pub custom_gradient_to: Option<String>,
    #[serde(default)]
    pub inactive_tab_style: Option<String>,
    #[serde(default)]
    pub inactive_tab_gradient: Option<String>,
    #[serde(default)]
    pub inactive_tab_opacity: Option<f64>,
    #[serde(default)]
    pub custom_inactive_tab_color: Option<String>,
    #[serde(default)]
    pub custom_inactive_gradient_from: Option<String>,
    #[serde(default)]
    pub custom_inactive_gradient_mid: Option<String>,
    #[serde(default)]
    pub custom_inactive_gradient_to: Option<String>,
    pub sidebar_collapsed: bool,
    pub shield_level: ShieldLevel,
    pub auto_suspend_tabs: bool,
    pub web_gpu_acceleration: bool,
    #[serde(default = "default_true")]
    pub pinch_to_zoom: bool,
    pub search_engine: String,
    pub reader_font_size: String,
    pub reader_width: String,
    #[serde(default)]
    pub startup_behavior: StartupBehavior,
    #[serde(default)]
    pub performance_mode: PerformanceMode,
}

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            theme: ThemeMode::Light,
            color_scheme: ColorSchemeId::ChromeLight,
            tab_layout: TabLayoutMode::Horizontal,
            tab_shape: TabShape::ChromeRefresh,
            tab_borders: false,
            toolbar_borders: ToolbarBorderMode::Bottom,
            show_bookmark_bar: false,
            bookmark_bar_color: None,
            bookmark_bar_custom_color: None,
            bookmark_bar_text_color: None,
            bookmark_bar_custom_text_color: None,
            bookmark_bar_font: None,
            bookmark_bar_font_size: None,
            bookmark_bar_height: None,
            bookmark_bar_vertical_offset: None,
            show_split_button: true,
            show_themes_button: true,
            show_settings_button: true,
            omnibox_border: OmniboxBorderId::Theme,
            active_tab_glow: None,
            tab_strip_bottom_line: None,
            active_tab_gradient: None,
            active_tab_opacity: None,
            custom_gradient_from: None,
            custom_gradient_mid: None,
            custom_gradient_to: None,
            inactive_tab_style: None,
            inactive_tab_gradient: None,
            inactive_tab_opacity: None,
            custom_inactive_tab_color: None,
            custom_inactive_gradient_from: None,
            custom_inactive_gradient_mid: None,
            custom_inactive_gradient_to: None,
            sidebar_collapsed: false,
            shield_level: ShieldLevel::Strict,
            auto_suspend_tabs: true,
            web_gpu_acceleration: true,
            pinch_to_zoom: true,
            search_engine: "None".to_string(),
            reader_font_size: "md".to_string(),
            reader_width: "standard".to_string(),
            startup_behavior: StartupBehavior::Ask,
            performance_mode: PerformanceMode::Frugal,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedState {
    pub settings: BrowserSettings,
    pub bookmarks: Vec<BookmarkItem>,
    pub downloads: Vec<DownloadItem>,
    #[serde(default)]
    pub history: Vec<HistoryEntry>,
    pub tabs: Vec<BrowserTab>,
    pub active_tab_id: Option<String>,
    pub active_workspace: WorkspaceId,
    #[serde(default)]
    pub windows: Vec<BrowserWindowSession>,
    #[serde(default)]
    pub active_window_index: usize,
}

impl Default for PersistedState {
    fn default() -> Self {
        Self {
            settings: BrowserSettings::default(),
            bookmarks: Vec::new(),
            downloads: Vec::new(),
            history: Vec::new(),
            tabs: Vec::new(),
            active_tab_id: None,
            active_workspace: WorkspaceId::Engineering,
            windows: Vec::new(),
            active_window_index: 0,
        }
    }
}

pub fn config_dir() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("kestrel-browser")
}

pub fn state_file_path() -> PathBuf {
    config_dir().join("state.json")
}

pub fn load_state() -> Option<PersistedState> {
    let path = state_file_path();
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str(&raw).ok()
}

pub fn save_state(state: &PersistedState) -> Result<(), String> {
    let dir = config_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("create config dir failed: {e}"))?;
    let path = state_file_path();
    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("serialize state failed: {e}"))?;
    fs::write(path, json).map_err(|e| format!("write state failed: {e}"))?;
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemMemorySnapshot {
    pub host_pid: u32,
    pub host_ram_mb: f64,
    pub renderer_ram_mb: f64,
    pub total_ram_mb: f64,
    pub renderer_process_count: usize,
}

pub struct MemoryMonitor {
    sys: System,
    host_pid: Pid,
}

impl Default for MemoryMonitor {
    fn default() -> Self {
        Self::new()
    }
}

impl MemoryMonitor {
    pub fn new() -> Self {
        let pid = Pid::from_u32(std::process::id());
        let mut sys = System::new();
        sys.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing().with_memory(),
        );
        Self { sys, host_pid: pid }
    }

    pub fn sample(&mut self) -> SystemMemorySnapshot {
        self.sys.refresh_processes_specifics(
            ProcessesToUpdate::All,
            true,
            ProcessRefreshKind::nothing().with_memory(),
        );

        let host_ram_bytes = self
            .sys
            .process(self.host_pid)
            .map(|p| p.memory())
            .unwrap_or(0);

        // Sum child processes spawned by Kestrel (e.g. WebView2 / WebKitWebProcess)
        let mut renderer_ram_bytes: u64 = 0;
        let mut renderer_count: usize = 0;
        let mut tracked_pids = vec![self.host_pid];

        // Two-pass descendant discovery so nested WebView2 helper processes are captured
        for _ in 0..2 {
            let current_set = tracked_pids.clone();
            for (&pid, proc_) in self.sys.processes() {
                if let Some(parent) = proc_.parent() {
                    if current_set.contains(&parent) && !tracked_pids.contains(&pid) {
                        tracked_pids.push(pid);
                        renderer_ram_bytes = renderer_ram_bytes.saturating_add(proc_.memory());
                        renderer_count += 1;
                    }
                }
            }
        }

        let host_ram_mb = (host_ram_bytes as f64) / (1024.0 * 1024.0);
        let renderer_ram_mb = (renderer_ram_bytes as f64) / (1024.0 * 1024.0);

        SystemMemorySnapshot {
            host_pid: self.host_pid.as_u32(),
            host_ram_mb: (host_ram_mb * 10.0).round() / 10.0,
            renderer_ram_mb: (renderer_ram_mb * 10.0).round() / 10.0,
            total_ram_mb: ((host_ram_mb + renderer_ram_mb) * 10.0).round() / 10.0,
            renderer_process_count: renderer_count,
        }
    }
}

pub fn now_epoch_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub struct TabActivityTracker {
    last_active: HashMap<String, u64>,
    idle_threshold_secs: u64,
}

impl TabActivityTracker {
    pub fn new(idle_threshold_secs: u64) -> Self {
        Self {
            last_active: HashMap::new(),
            idle_threshold_secs,
        }
    }

    pub fn touch(&mut self, tab_id: &str) {
        self.last_active.insert(tab_id.to_string(), now_epoch_secs());
    }

    pub fn remove(&mut self, tab_id: &str) {
        self.last_active.remove(tab_id);
    }

    pub fn idle_secs(&self, tab_id: &str) -> Option<u64> {
        let now = now_epoch_secs();
        self.last_active
            .get(tab_id)
            .map(|&ts| now.saturating_sub(ts))
    }

    pub fn collect_idle_tabs<'a>(
        &self,
        tabs: &'a [BrowserTab],
        primary_id: &str,
        secondary_id: Option<&str>,
    ) -> Vec<String> {
        let now = now_epoch_secs();
        tabs.iter()
            .filter(|t| !t.suspended && !t.pinned)
            .filter(|t| t.id != primary_id && secondary_id != Some(t.id.as_str()))
            .filter(|t| t.url.starts_with("http://") || t.url.starts_with("https://"))
            .filter(|t| {
                self.last_active
                    .get(&t.id)
                    .map(|&ts| now.saturating_sub(ts) >= self.idle_threshold_secs)
                    .unwrap_or(false)
            })
            .map(|t| t.id.clone())
            .collect()
    }
}

pub fn is_internal_url(url: &str) -> bool {
    url.starts_with("kestrel://") || url.starts_with("volt://")
}
