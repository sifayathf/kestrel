use image::codecs::jpeg::JpegEncoder;
use image::ImageFormat;
use std::io::Cursor;
use std::path::PathBuf;

pub const MAX_PAGE_PT: f64 = 14400.0; // PDF user-space limit (200 inches)
pub const PX_TO_PT: f64 = 0.75; // 1 CSS px = 0.75 pt

#[derive(Clone, Debug)]
pub struct PdfSlice {
    pub jpeg_bytes: Vec<u8>,
    pub px_w: u32,
    pub px_h: u32,
    pub css_w: f64,
    pub css_h: f64,
}

pub fn crop_and_encode_slice(
    raw_jpeg: &[u8],
    crop_x: f64,
    crop_y: f64,
    crop_w: f64,
    crop_h: f64,
    dpr: f64,
    quality: u8,
) -> Result<PdfSlice, String> {
    let img = image::load_from_memory_with_format(raw_jpeg, ImageFormat::Jpeg)
        .map_err(|e| format!("Failed to decode screenshot JPEG: {e}"))?;
    let rgb = img.to_rgb8();
    let (img_w, img_h) = rgb.dimensions();
    if img_w == 0 || img_h == 0 {
        return Err("Captured screenshot has zero dimensions.".to_string());
    }

    let scale = if dpr.is_finite() && dpr > 0.1 { dpr } else { 1.0 };
    let sx = (crop_x * scale).round().max(0.0) as u32;
    let sy = (crop_y * scale).round().max(0.0) as u32;
    let sx = sx.min(img_w.saturating_sub(1));
    let sy = sy.min(img_h.saturating_sub(1));
    let sw = ((crop_w * scale).round().max(1.0) as u32).min(img_w - sx);
    let sh = ((crop_h * scale).round().max(1.0) as u32).min(img_h - sy);

    let cropped = image::imageops::crop_imm(&rgb, sx, sy, sw, sh).to_image();
    let mut out = Cursor::new(Vec::new());
    let mut enc = JpegEncoder::new_with_quality(&mut out, quality.clamp(30, 98));
    enc.encode(
        cropped.as_raw(),
        sw,
        sh,
        image::ExtendedColorType::Rgb8,
    )
    .map_err(|e| format!("Failed to encode slice JPEG: {e}"))?;

    Ok(PdfSlice {
        jpeg_bytes: out.into_inner(),
        px_w: sw,
        px_h: sh,
        css_w: (sw as f64) / scale,
        css_h: (sh as f64) / scale,
    })
}

struct PlacedSlice {
    idx: usize,
    top: f64,
    w: f64,
    h: f64,
}

struct PageItem {
    idx: usize,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

struct PdfPage {
    w: f64,
    h: f64,
    items: Vec<PageItem>,
}

fn layout_pages(slices: &[PdfSlice], mode: &str) -> Vec<PdfPage> {
    let content_w = slices
        .iter()
        .map(|s| s.css_w)
        .fold(1.0_f64, f64::max)
        * PX_TO_PT;
    let mut top = 0.0_f64;
    let mut placed = Vec::with_capacity(slices.len());
    for (idx, s) in slices.iter().enumerate() {
        let h = s.css_h * PX_TO_PT;
        placed.push(PlacedSlice {
            idx,
            top,
            w: s.css_w * PX_TO_PT,
            h,
        });
        top += h;
    }
    let total_h = top;
    let page_h = if mode == "a4" {
        content_w * std::f64::consts::SQRT_2
    } else {
        total_h.min(MAX_PAGE_PT)
    };
    let page_h = page_h.max(1.0);

    let mut pages = Vec::new();
    let mut t = 0.0_f64;
    while t < total_h - 0.5 {
        let h = if mode == "a4" {
            page_h
        } else {
            page_h.min(total_h - t)
        };
        let items = placed
            .iter()
            .filter(|p| p.top < t + h && p.top + p.h > t)
            .map(|p| PageItem {
                idx: p.idx,
                x: 0.0,
                y: h - (p.top - t) - p.h,
                w: p.w,
                h: p.h,
            })
            .collect();
        pages.push(PdfPage {
            w: content_w,
            h,
            items,
        });
        t += page_h;
    }
    pages
}

fn pdf_text(s: &str) -> String {
    let mut out = String::from("<FEFF");
    for unit in s.encode_utf16() {
        out.push_str(&format!("{unit:04X}"));
    }
    out.push('>');
    out
}

fn pdf_num(v: f64) -> String {
    let r = (v * 1000.0).round() / 1000.0;
    if r == 0.0 {
        "0".to_string()
    } else {
        format!("{r}")
    }
}

fn pdf_date_now() -> String {
    use windows::Win32::System::SystemInformation::GetLocalTime;
    let st = unsafe { GetLocalTime() };
    format!(
        "D:{:04}{:02}{:02}{:02}{:02}{:02}",
        st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond
    )
}

pub fn build_pdf(
    slices: &[PdfSlice],
    layout: &str,
    title: &str,
    subject: &str,
) -> Result<(Vec<u8>, usize), String> {
    if slices.is_empty() {
        return Err("Nothing was captured.".to_string());
    }
    let pages = layout_pages(slices, layout);
    let n = slices.len();
    let total = 3 + n + 2 * pages.len();
    let mut out = Vec::with_capacity(64 * 1024);
    let mut offsets = vec![0usize; total + 1];

    let img_num = |i: usize| 4 + i;
    let page_num = |k: usize| 4 + n + 2 * k;

    out.extend_from_slice(b"%PDF-1.4\n%");
    out.extend_from_slice(&[0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);

    let put_obj = |out: &mut Vec<u8>, offsets: &mut [usize], num: usize, body: &str| {
        offsets[num] = out.len();
        out.extend_from_slice(format!("{num} 0 obj\n{body}\nendobj\n").as_bytes());
    };

    let put_stream = |out: &mut Vec<u8>, offsets: &mut [usize], num: usize, dict: &str, bytes: &[u8]| {
        offsets[num] = out.len();
        let header = if dict.is_empty() {
            format!("{num} 0 obj\n<< /Length {} >>\nstream\n", bytes.len())
        } else {
            format!("{num} 0 obj\n<< {dict} /Length {} >>\nstream\n", bytes.len())
        };
        out.extend_from_slice(header.as_bytes());
        out.extend_from_slice(bytes);
        out.extend_from_slice(b"\nendstream\nendobj\n");
    };

    put_obj(&mut out, &mut offsets, 1, "<< /Type /Catalog /Pages 2 0 R >>");
    let kids = (0..pages.len())
        .map(|k| format!("{} 0 R", page_num(k)))
        .collect::<Vec<_>>()
        .join(" ");
    put_obj(
        &mut out,
        &mut offsets,
        2,
        &format!("<< /Type /Pages /Kids [{kids}] /Count {} >>", pages.len()),
    );
    put_obj(
        &mut out,
        &mut offsets,
        3,
        &format!(
            "<< /Title {} /Subject {} /Creator (Kestrel PageClip) /Producer (Kestrel PageClip) /CreationDate ({}) >>",
            pdf_text(title),
            pdf_text(subject),
            pdf_date_now()
        ),
    );

    for (i, s) in slices.iter().enumerate() {
        let dict = format!(
            "/Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",
            s.px_w, s.px_h
        );
        put_stream(&mut out, &mut offsets, img_num(i), &dict, &s.jpeg_bytes);
    }

    for (k, p) in pages.iter().enumerate() {
        let xobjs = p
            .items
            .iter()
            .map(|it| format!("/Im{} {} 0 R", it.idx, img_num(it.idx)))
            .collect::<Vec<_>>()
            .join(" ");
        let pn = page_num(k);
        put_obj(
            &mut out,
            &mut offsets,
            pn,
            &format!(
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {} {}] /Resources << /XObject << {xobjs} >> >> /Contents {} 0 R >>",
                pdf_num(p.w),
                pdf_num(p.h),
                pn + 1
            ),
        );
        let mut content = String::new();
        for it in &p.items {
            content.push_str(&format!(
                "q {} 0 0 {} {} {} cm /Im{} Do Q\n",
                pdf_num(it.w),
                pdf_num(it.h),
                pdf_num(it.x),
                pdf_num(it.y),
                it.idx
            ));
        }
        put_stream(&mut out, &mut offsets, pn + 1, "", content.as_bytes());
    }

    let xref_at = out.len();
    out.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", total + 1).as_bytes());
    for off in offsets.iter().skip(1) {
        out.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
    }
    out.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R /Info 3 0 R >>\nstartxref\n{xref_at}\n%%EOF\n",
            total + 1
        )
        .as_bytes(),
    );

    Ok((out, pages.len()))
}

fn sanitize_filename_part(input: &str) -> String {
    let cleaned: String = input
        .chars()
        .map(|c| {
            if matches!(c, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control() {
                ' '
            } else {
                c
            }
        })
        .collect();
    let collapsed = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed.trim_matches(|c: char| c == '.' || c.is_whitespace()).to_string()
}

pub fn save_pdf_to_downloads(
    pdf_bytes: &[u8],
    title: &str,
    subfolder: &str,
) -> Result<(PathBuf, String), String> {
    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    let downloads_dir = home.join("Downloads");
    let sub = sanitize_filename_part(subfolder);
    let target_dir = if sub.is_empty() {
        downloads_dir
    } else {
        downloads_dir.join(&sub)
    };
    std::fs::create_dir_all(&target_dir)
        .map_err(|e| format!("Failed to create output folder: {e}"))?;

    use windows::Win32::System::SystemInformation::GetLocalTime;
    let st = unsafe { GetLocalTime() };
    let stamp = format!(
        "{:04}-{:02}-{:02}_{:02}{:02}{:02}",
        st.wYear, st.wMonth, st.wDay, st.wHour, st.wMinute, st.wSecond
    );
    let mut base = sanitize_filename_part(title);
    if base.is_empty() {
        base = "page".to_string();
    }
    if base.chars().count() > 100 {
        base = base.chars().take(100).collect::<String>().trim().to_string();
    }

    let stem = format!("{base} {stamp}");
    let mut candidate = target_dir.join(format!("{stem}.pdf"));
    let mut n = 1usize;
    while candidate.exists() {
        candidate = target_dir.join(format!("{stem} ({n}).pdf"));
        n += 1;
    }

    std::fs::write(&candidate, pdf_bytes).map_err(|e| format!("Failed to write PDF: {e}"))?;
    let file_name = candidate
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("page.pdf")
        .to_string();
    Ok((candidate, file_name))
}

pub const PAGECLIP_AGENT_JS: &str = r#"
(() => {
  if (window.__kestrelPageClip) return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nextFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const scroller = () => document.scrollingElement || document.documentElement;
  const state = { target: null, isWindow: true, startTop: 0, styleLog: [] };
  const post = (type, data) => {
    try {
      window.ipc && window.ipc.postMessage('kestrel:pageclip:' + JSON.stringify({ type, ...(data || {}) }));
    } catch (_) {}
  };

  function setImportant(el, prop, value) {
    state.styleLog.push([el, prop, el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]);
    el.style.setProperty(prop, value, 'important');
  }
  function restoreStyles() {
    for (let i = state.styleLog.length - 1; i >= 0; i--) {
      const [el, prop, val, prio] = state.styleLog[i];
      if (val) el.style.setProperty(prop, val, prio);
      else el.style.removeProperty(prop);
    }
    state.styleLog = [];
  }

  function viewportRect() {
    const de = document.documentElement;
    const w = de.clientWidth > 0 && de.clientWidth <= innerWidth ? de.clientWidth : innerWidth;
    const h = de.clientHeight > 0 && de.clientHeight <= innerHeight ? de.clientHeight : innerHeight;
    return { x: 0, y: 0, w, h };
  }

  function containerRect(el) {
    const r = el.getBoundingClientRect();
    const x = r.left + el.clientLeft;
    const y = r.top + el.clientTop;
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(innerWidth, x + el.clientWidth);
    const y1 = Math.min(innerHeight, y + el.clientHeight);
    return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  }

  function windowCanScroll() {
    const se = scroller();
    if (se.scrollHeight <= innerHeight + 20) return false;
    const htmlOv = getComputedStyle(document.documentElement).overflowY;
    const bodyOv = document.body ? getComputedStyle(document.body).overflowY : 'visible';
    const viewportOv = htmlOv !== 'visible' ? htmlOv : bodyOv;
    if (viewportOv === 'hidden' || viewportOv === 'clip') return false;
    const before = se.scrollTop;
    const probe = before > 0 ? before - 1 : before + 1;
    se.scrollTop = probe;
    const moved = se.scrollTop !== before;
    se.scrollTop = before;
    return moved;
  }

  function findBestContainer() {
    if (!document.body) return null;
    let best = null;
    for (const el of document.body.getElementsByTagName('*')) {
      if (el.clientHeight < 120 || el.scrollHeight <= el.clientHeight + 20) continue;
      if (!/(auto|scroll|overlay)/.test(getComputedStyle(el).overflowY)) continue;
      const r = el.getBoundingClientRect();
      const vw = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
      const vh = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      const area = vw * vh;
      if (!best || area > best.area) best = { el, area };
    }
    return best;
  }

  function pickTarget() {
    const vpArea = innerWidth * innerHeight;
    const best = findBestContainer();
    if (windowCanScroll()) {
      const winRange = scroller().scrollHeight - innerHeight;
      const boxRange = best ? best.el.scrollHeight - best.el.clientHeight : 0;
      if (!best || best.area < vpArea * 0.3 || winRange >= boxRange * 0.5) {
        return { el: scroller(), isWindow: true };
      }
    }
    if (best && best.area > vpArea * 0.15) return { el: best.el, isWindow: false };
    return { el: scroller(), isWindow: true };
  }

  const getTop = () => state.target.scrollTop;
  const setTop = (y) => { state.target.scrollTop = y; };
  const getHeight = () => state.target.scrollHeight;

  async function waitForImages(timeoutMs) {
    const root = state.isWindow ? document : state.target;
    const pending = [];
    for (const img of root.querySelectorAll('img')) {
      if (img.complete) continue;
      const r = img.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      pending.push(new Promise((res) => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
      }));
    }
    if (pending.length) await Promise.race([Promise.all(pending), sleep(timeoutMs)]);
  }

  window.__kestrelPageClip = {
    async viewport() {
      post('viewport', { rect: viewportRect(), dpr: window.devicePixelRatio || 1 });
    },
    async prepare() {
      setImportant(document.documentElement, 'scroll-behavior', 'auto');
      if (document.body) setImportant(document.body, 'scroll-behavior', 'auto');
      const t = pickTarget();
      state.target = t.el;
      state.isWindow = t.isWindow;
      setImportant(t.el, 'scroll-behavior', 'auto');
      setImportant(t.el, 'scroll-snap-type', 'none');
      state.startTop = getTop();
      try { await document.fonts?.ready; } catch (_) {}
      post('prepared', {
        rect: t.isWindow ? viewportRect() : containerRect(t.el),
        dpr: window.devicePixelRatio || 1,
        scrollHeight: getHeight(),
        isWindow: t.isWindow
      });
    },
    async scrollTo(y, settleMs) {
      setTop(y);
      await nextFrames();
      await sleep(settleMs || 350);
      await waitForImages(1500);
      await nextFrames();
      post('scrolled', { scrollTop: getTop(), scrollHeight: getHeight() });
    },
    async hideFixed() {
      let hiddenCount = 0;
      if (document.body) {
        const limit = innerHeight * 0.85;
        const targetRect = !state.isWindow && state.target
          ? state.target.getBoundingClientRect()
          : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
        const overlapsTarget = (r) =>
          r.right > targetRect.left && r.left < targetRect.right &&
          r.bottom > targetRect.top && r.top < targetRect.bottom;

        // Walk light DOM + any open shadowRoots
        const all = [];
        const walk = (root) => {
          const stack = [root];
          while (stack.length) {
            const node = stack.pop();
            if (!node) continue;
            const children = node.children || [];
            for (let i = 0; i < children.length; i++) {
              const child = children[i];
              all.push(child);
              if (child.shadowRoot) stack.push(child.shadowRoot);
              stack.push(child);
            }
          }
        };
        walk(document.body);

        const overlaySelector = [
          '[role="dialog"]',
          '[aria-modal="true"]',
          'button[aria-label*="scroll" i]',
          'button[aria-label*="bottom" i]',
          '[id*="cookie" i]',
          '[class*="cookie" i]',
          '[id*="consent" i]',
          '[class*="consent" i]',
          '[class*="popup" i]',
          '[class*="modal" i]',
          '[class*="snackbar" i]',
          '[class*="toast" i]',
          'ins.adsbygoogle',
          '[id^="google_ads"]',
          'iframe[id^="google_ads"]',
          'iframe[src*="doubleclick"]',
          'input-area-v2',
          'hallucination-disclaimer',
        ].join(',');

        for (const el of all) {
          if (!el || el.nodeType !== 1) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          if (!state.isWindow && state.target && (el === state.target || el.contains(state.target))) continue;

          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || r.height > limit) continue;

          const pos = cs.position;
          const isFixedOrSticky = pos === 'fixed' || pos === 'sticky';
          const insideTarget = !state.isWindow && state.target && state.target.contains(el);
          const isKnownOverlay = (() => {
            try { return el.matches(overlaySelector); } catch (_) { return false; }
          })();
          const isFloatingAbsoluteOutside =
            pos === 'absolute' && !state.isWindow && !insideTarget &&
            r.width >= 20 && r.height >= 20 && overlapsTarget(r);
          const isFloatingBarOrBtnInside =
            pos === 'absolute' && insideTarget && r.height <= 220 &&
            (r.bottom >= targetRect.bottom - 64) &&
            ((r.width >= 100 && r.height >= 32) || (r.width <= 72 && r.height <= 72));

          if (!isFixedOrSticky && !isKnownOverlay && !isFloatingAbsoluteOutside && !isFloatingBarOrBtnInside) {
            continue;
          }

          // Never hide a wrapper that occupies nearly the whole screen
          if (!isKnownOverlay && r.width > innerWidth * 0.9 && r.height > innerHeight * 0.7) continue;

          setImportant(el, 'visibility', 'hidden');
          hiddenCount++;
        }
        await nextFrames();
      }
      post('hidden', { hiddenCount });
    },
    async restore() {
      if (state.target) setTop(state.startTop);
      restoreStyles();
      post('restored', {});
    },
    selectRegion() {
      const dim = 'rgba(15,23,42,0.35)';
      const overlay = document.createElement('div');
      Object.assign(overlay.style, {
        position: 'fixed', inset: '0', zIndex: '2147483647', cursor: 'crosshair',
        background: dim, userSelect: 'none'
      });
      const box = document.createElement('div');
      Object.assign(box.style, {
        position: 'fixed', display: 'none', pointerEvents: 'none',
        border: '2px solid #6366f1', background: 'rgba(99,102,241,0.10)',
        boxShadow: '0 0 0 99999px ' + dim
      });
      const hint = document.createElement('div');
      hint.textContent = 'Drag to select an area · Esc to cancel';
      Object.assign(hint.style, {
        position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)',
        padding: '8px 14px', borderRadius: '999px', background: '#111827', color: '#fff',
        font: '600 13px system-ui, sans-serif', pointerEvents: 'none', boxShadow: '0 4px 14px rgba(0,0,0,.3)'
      });
      overlay.append(box, hint);
      let sx = 0, sy = 0, dragging = false, finished = false;
      const clampX = (v) => Math.max(0, Math.min(innerWidth, v));
      const clampY = (v) => Math.max(0, Math.min(innerHeight, v));
      const rectFrom = (e) => {
        const x1 = clampX(e.clientX), y1 = clampY(e.clientY);
        return { x: Math.min(sx, x1), y: Math.min(sy, y1), w: Math.abs(x1 - sx), h: Math.abs(y1 - sy) };
      };
      const draw = (e) => {
        const r = rectFrom(e);
        Object.assign(box.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); }
      };
      async function finish(rect) {
        if (finished) return;
        finished = true;
        document.removeEventListener('keydown', onKey, true);
        overlay.remove();
        await nextFrames();
        await sleep(60);
        post('region', rect ? { cancelled: false, rect, dpr: window.devicePixelRatio || 1 } : { cancelled: true });
      }
      overlay.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragging = true;
        sx = clampX(e.clientX);
        sy = clampY(e.clientY);
        overlay.setPointerCapture(e.pointerId);
        overlay.style.background = 'transparent';
        hint.style.display = 'none';
        box.style.display = 'block';
        draw(e);
      });
      overlay.addEventListener('pointermove', (e) => { if (dragging) draw(e); });
      overlay.addEventListener('pointerup', (e) => {
        if (!dragging) return;
        dragging = false;
        const r = rectFrom(e);
        finish(r.w >= 8 && r.h >= 8 ? r : null);
      });
      document.addEventListener('keydown', onKey, true);
      document.documentElement.appendChild(overlay);
    }
  };
})();
"#;
