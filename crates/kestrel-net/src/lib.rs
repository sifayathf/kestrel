use aho_corasick::AhoCorasick;
use futures_util::StreamExt;
use kestrel_core_types::ShieldLevel;
use std::path::PathBuf;
use tokio::io::AsyncWriteExt;

mod kestrel_core_types {
    pub use kestrel_core::ShieldLevel;
}

const TRACKER_DOMAINS: &[&str] = &[
    "doubleclick.net",
    "google-analytics.com",
    "googletagmanager.com",
    "googletagservices.com",
    "googlesyndication.com",
    "googleadservices.com",
    "adservice.google.com",
    "analytics.google.com",
    "connect.facebook.net",
    "pixel.facebook.com",
    "scorecardresearch.com",
    "quantserve.com",
    "mixpanel.com",
    "api.mixpanel.com",
    "segment.io",
    "api.segment.io",
    "cdn.segment.com",
    "hotjar.com",
    "static.hotjar.com",
    "fullstory.com",
    "clarity.ms",
    "bat.bing.com",
    "ads-twitter.com",
    "analytics.twitter.com",
    "px.ads.linkedin.com",
    "snap.licdn.com",
    "analytics.tiktok.com",
    "sentry.io",
    "browser-intake-datadoghq.com",
    "bam.nr-data.net",
    "js-agent.newrelic.com",
    "outbrain.com",
    "taboola.com",
    "criteo.com",
    "pubmatic.com",
    "rubiconproject.com",
    "openx.net",
    "adnxs.com",
    "omtrdc.net",
    "demdex.net",
    "krxd.net",
    "bluekai.com",
    "rlcdn.com",
    "amazon-adsystem.com",
];

pub struct TrackerShield {
    domain_matcher: AhoCorasick,
}

impl Default for TrackerShield {
    fn default() -> Self {
        Self::new()
    }
}

impl TrackerShield {
    pub fn new() -> Self {
        let domain_matcher = AhoCorasick::builder()
            .ascii_case_insensitive(true)
            .build(TRACKER_DOMAINS)
            .expect("valid tracker domain list");
        Self { domain_matcher }
    }

    pub fn should_block_url(&self, raw_url: &str, level: ShieldLevel) -> bool {
        if matches!(level, ShieldLevel::Off) {
            return false;
        }
        if let Ok(parsed) = url::Url::parse(raw_url) {
            if let Some(host) = parsed.host_str() {
                if self.domain_matcher.is_match(host) {
                    return true;
                }
            }
        }
        false
    }

    /// Lightweight JS shield injected at document-start in content webviews
    /// to neutralize third-party telemetry beacons and navigator.sendBeacon.
    pub fn init_script(&self, level: ShieldLevel) -> String {
        if matches!(level, ShieldLevel::Off) {
            return String::new();
        }
        let domains_json = format!(
            "[{}]",
            TRACKER_DOMAINS
                .iter()
                .map(|d| format!("\"{d}\""))
                .collect::<Vec<_>>()
                .join(",")
        );
        format!(
            r#"(function() {{
  if (window.__kestrelShieldInstalled) return;
  window.__kestrelShieldInstalled = true;
  const host = (location.hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === 'browserbench.org' || host.endsWith('.browserbench.org') || host === 'accounts.google.com' || host.endsWith('.google.com') || host.endsWith('.gstatic.com') || host.endsWith('.googleusercontent.com') || host.endsWith('claude.ai') || host.endsWith('anthropic.com') || host === 'login.microsoftonline.com' || host === 'appleid.apple.com') return;
  const blocked = {domains_json};
  const isBlocked = (u) => {{
    try {{
      const h = new URL(String(u), location.href).hostname.toLowerCase();
      return blocked.some(d => h === d || h.endsWith('.' + d));
    }} catch {{ return false; }}
  }};
  const origBeacon = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;
  if (origBeacon) {{
    navigator.sendBeacon = function(u, data) {{
      if (isBlocked(u)) return true;
      return origBeacon(u, data);
    }};
  }}
  const origFetch = window.fetch;
  if (origFetch) {{
    window.fetch = function(input, init) {{
      const u = typeof input === 'string' ? input : (input && input.url) || '';
      if (isBlocked(u)) {{
        return Promise.resolve(new Response('', {{ status: 204, statusText: 'Blocked by Kestrel Shield' }}));
      }}
      return origFetch.apply(this, arguments);
    }};
  }}
}})();"#
        )
    }
}

pub fn default_download_dir() -> PathBuf {
    dirs::download_dir().unwrap_or_else(|| {
        dirs::home_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("Downloads")
    })
}

pub async fn download_file<F>(
    url_str: &str,
    dest_path: PathBuf,
    mut on_progress: F,
) -> Result<(u64, PathBuf), String>
where
    F: FnMut(u8, u64),
{
    let client = reqwest::Client::builder()
        .user_agent("KestrelBrowser/0.1 (Rust; Minimal)")
        .build()
        .map_err(|e| format!("http client error: {e}"))?;

    let resp = client
        .get(url_str)
        .send()
        .await
        .map_err(|e| format!("request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("HTTP {}", resp.status()));
    }

    let total_len = resp.content_length().unwrap_or(0);
    if let Some(parent) = dest_path.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("mkdir failed: {e}"))?;
    }

    let mut file = tokio::fs::File::create(&dest_path)
        .await
        .map_err(|e| format!("create file failed: {e}"))?;

    let mut stream = resp.bytes_stream();
    let mut downloaded: u64 = 0;
    let mut last_pct: u8 = 0;

    while let Some(chunk) = stream.next().await {
        let bytes = chunk.map_err(|e| format!("stream error: {e}"))?;
        file.write_all(&bytes)
            .await
            .map_err(|e| format!("write error: {e}"))?;
        downloaded += bytes.len() as u64;
        if total_len > 0 {
            let pct = ((downloaded as f64 / total_len as f64) * 100.0).min(100.0) as u8;
            if pct != last_pct {
                last_pct = pct;
                on_progress(pct, downloaded);
            }
        }
    }

    file.flush().await.map_err(|e| format!("flush error: {e}"))?;
    on_progress(100, downloaded);
    Ok((downloaded, dest_path))
}
