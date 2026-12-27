#![cfg(target_os = "windows")]

use crate::{HostEvent, UserEvent};
use tao::event_loop::EventLoopProxy;
use tao::window::WindowId;
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2, ICoreWebView2AcceleratorKeyPressedEventArgs,
    ICoreWebView2WebResourceRequestedEventArgs, ICoreWebView2_19, ICoreWebView2_2, ICoreWebView2_3,
    ICoreWebView2_8, COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_JPEG,
    COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN, COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
};
use webview2_com::{
    AcceleratorKeyPressedEventHandler, CapturePreviewCompletedHandler, ContentLoadingEventHandler,
    DOMContentLoadedEventHandler, FocusChangedEventHandler, HistoryChangedEventHandler,
    NavigationCompletedEventHandler, NavigationStartingEventHandler, TrySuspendCompletedHandler,
    WebResourceRequestedEventHandler,
};
use windows::core::{w, Interface, PWSTR};
use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT};
use wry::{WebView, WebViewExtWindows};

const AD_BLOCK_DOMAINS: &[&str] = &[
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagservices.com",
    "googletagmanager.com",
    "imasdk.googleapis.com",
    "pubmatic.com",
    "rubiconproject.com",
    "smartadserver.com",
    "openx.net",
    "3lift.com",
    "onetag-sys.com",
    "yellowblue.io",
    "ingage.tech",
    "adnxs.com",
    "criteo.com",
    "criteo.net",
    "casalemedia.com",
    "taboola.com",
    "outbrain.com",
    "scorecardresearch.com",
    "quantserve.com",
    "moatads.com",
    "amazon-adsystem.com",
    "adsafeprotected.com",
    "adform.net",
    "sharethrough.com",
    "indexww.com",
    "bidswitch.net",
    "teads.tv",
    "yieldmo.com",
    "lijit.com",
    "sovrn.com",
    "media.net",
    "advertising.com",
    "adroll.com",
    "demdex.net",
    "rlcdn.com",
    "krxd.net",
    "bluekai.com",
    "exelator.com",
    "tapad.com",
    "zemanta.com",
    "revcontent.com",
    "mgid.com",
    "zedo.com",
    "undertone.com",
    "sonobi.com",
    "gumgum.com",
    "kargo.com",
    "triplelift.com",
    "spotxchange.com",
    "springserve.com",
    "innovid.com",
    "flashtalking.com",
    "sizmek.com",
    "serving-sys.com",
];

fn is_blocked_ad_host(uri: &str) -> bool {
    let rest = if let Some(r) = uri.strip_prefix("https://") {
        r
    } else if let Some(r) = uri.strip_prefix("http://") {
        r
    } else {
        return false;
    };
    let authority = rest.split('/').next().unwrap_or("");
    let host_only = authority.split(':').next().unwrap_or("");
    let host = host_only.to_ascii_lowercase();
    for domain in AD_BLOCK_DOMAINS {
        if host == *domain
            || (host.len() > domain.len()
                && host.ends_with(domain)
                && host.as_bytes()[host.len() - domain.len() - 1] == b'.')
        {
            return true;
        }
    }
    false
}

pub fn close_webview(wv: &WebView) {
    let controller = wv.controller();
    unsafe {
        let _ = controller.Close();
    }
}

pub fn set_memory_target_low(wv: &WebView, low: bool) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            if let Ok(wv19) = core.cast::<ICoreWebView2_19>() {
                let level = if low {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                };
                let _ = wv19.SetMemoryUsageTargetLevel(level);
            }
        }
    }
}

pub fn try_suspend(wv: &WebView) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            if let Ok(wv3) = core.cast::<ICoreWebView2_3>() {
                let handler = TrySuspendCompletedHandler::create(Box::new(|_res, _ok| Ok(())));
                let _ = wv3.TrySuspend(&handler);
            }
        }
    }
}

pub fn resume(wv: &WebView) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            if let Ok(wv3) = core.cast::<ICoreWebView2_3>() {
                let _ = wv3.Resume();
            }
        }
    }
}

pub fn is_playing_audio(wv: &WebView) -> bool {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            if let Ok(wv8) = core.cast::<ICoreWebView2_8>() {
                let mut playing = false.into();
                if wv8.IsDocumentPlayingAudio(&mut playing).is_ok() {
                    return playing.as_bool();
                }
            }
        }
    }
    false
}

pub fn set_muted(wv: &WebView, muted: bool) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            if let Ok(wv8) = core.cast::<ICoreWebView2_8>() {
                let _ = wv8.SetIsMuted(muted);
            }
        }
    }
}

pub fn can_go_back_forward(wv: &WebView) -> (bool, bool) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            let mut back = false.into();
            let mut fwd = false.into();
            let _ = core.CanGoBack(&mut back);
            let _ = core.CanGoForward(&mut fwd);
            return (back.as_bool(), fwd.as_bool());
        }
    }
    (false, false)
}

pub fn current_source_url(wv: &WebView) -> Option<String> {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            let mut uri = PWSTR::null();
            if core.Source(&mut uri).is_ok() && !uri.is_null() {
                let s = uri.to_string().ok();
                windows::Win32::System::Com::CoTaskMemFree(Some(uri.0 as *const _));
                return s;
            }
        }
    }
    None
}

pub fn go_back(wv: &WebView) -> bool {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            let mut can = false.into();
            if core.CanGoBack(&mut can).is_ok() && can.as_bool() {
                return core.GoBack().is_ok();
            }
        }
    }
    false
}

pub fn go_forward(wv: &WebView) -> bool {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            let mut can = false.into();
            if core.CanGoForward(&mut can).is_ok() && can.as_bool() {
                return core.GoForward().is_ok();
            }
        }
    }
    false
}

pub fn attach_com_handlers(
    wv: &WebView,
    tab_id: String,
    win_id: WindowId,
    proxy: EventLoopProxy<UserEvent>,
    block_ads: bool,
) {
    let controller = wv.controller();
    let tab_focus = tab_id.clone();
    let proxy_focus = proxy.clone();
    unsafe {
        let mut focus_token = Default::default();
        let focus_handler = FocusChangedEventHandler::create(Box::new(move |_ctrl, _args| {
            let _ = proxy_focus.send_event(UserEvent::Host {
                window_id: Some(win_id),
                event: HostEvent::WebviewFocused {
                    tab_id: tab_focus.clone(),
                },
            });
            Ok(())
        }));
        let _ = controller.add_GotFocus(&focus_handler, &mut focus_token);

        let proxy_accel = proxy.clone();
        let mut accel_token = Default::default();
        let accel_handler = AcceleratorKeyPressedEventHandler::create(Box::new(
            move |_ctrl, args: Option<ICoreWebView2AcceleratorKeyPressedEventArgs>| {
                if let Some(arg) = args {
                    let mut kind = Default::default();
                    let mut vkey = 0u32;
                    if arg.KeyEventKind(&mut kind).is_ok()
                        && (kind == COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN
                            || kind == COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN)
                        && arg.VirtualKey(&mut vkey).is_ok()
                        && vkey == 0x46
                    {
                        let ctrl = GetKeyState(VK_CONTROL.0 as i32) < 0;
                        let alt = GetKeyState(VK_MENU.0 as i32) < 0;
                        let shift = GetKeyState(VK_SHIFT.0 as i32) < 0;
                        if ctrl && !alt && !shift {
                            let _ = arg.SetHandled(true);
                            let _ = proxy_accel.send_event(UserEvent::Host {
                                window_id: Some(win_id),
                                event: HostEvent::ShortcutTriggered {
                                    action: "find".to_string(),
                                },
                            });
                        }
                    }
                }
                Ok(())
            },
        ));
        let _ = controller.add_AcceleratorKeyPressed(&accel_handler, &mut accel_token);

        if let Ok(core) = controller.CoreWebView2() {
            let tab_hist = tab_id.clone();
            let proxy_hist = proxy.clone();
            let mut hist_token = Default::default();
            let hist_handler =
                HistoryChangedEventHandler::create(Box::new(move |sender: Option<ICoreWebView2>, _| {
                    if let Some(core_wv) = sender {
                        let mut back = false.into();
                        let mut fwd = false.into();
                        let _ = core_wv.CanGoBack(&mut back);
                        let _ = core_wv.CanGoForward(&mut fwd);
                        let mut uri = PWSTR::null();
                        let url = if core_wv.Source(&mut uri).is_ok() && !uri.is_null() {
                            let s = uri.to_string().ok();
                            windows::Win32::System::Com::CoTaskMemFree(Some(uri.0 as *const _));
                            s.filter(|u| u != "about:blank" && !u.starts_with("about:"))
                        } else {
                            None
                        };
                        let _ = proxy_hist.send_event(UserEvent::Host {
                            window_id: Some(win_id),
                            event: HostEvent::TabHistoryChanged {
                                tab_id: tab_hist.clone(),
                                can_go_back: back.as_bool(),
                                can_go_forward: fwd.as_bool(),
                                url,
                            },
                        });
                    }
                    Ok(())
                }));
            let _ = core.add_HistoryChanged(&hist_handler, &mut hist_token);

            // Loading phase handlers: NavigationStarting -> ContentLoading -> DOMContentLoaded -> NavigationCompleted
            let tab_ns = tab_id.clone();
            let proxy_ns = proxy.clone();
            let mut ns_token = Default::default();
            let ns_handler = NavigationStartingEventHandler::create(Box::new(move |_, _| {
                let _ = proxy_ns.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabLoadingChanged {
                        tab_id: tab_ns.clone(),
                        loading: true,
                        load_ms: None,
                        phase: Some("connecting".to_string()),
                    },
                });
                Ok(())
            }));
            let _ = core.add_NavigationStarting(&ns_handler, &mut ns_token);

            let tab_cl = tab_id.clone();
            let proxy_cl = proxy.clone();
            let mut cl_token = Default::default();
            let cl_handler = ContentLoadingEventHandler::create(Box::new(move |_, _| {
                let _ = proxy_cl.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabLoadingChanged {
                        tab_id: tab_cl.clone(),
                        loading: true,
                        load_ms: None,
                        phase: Some("loading".to_string()),
                    },
                });
                Ok(())
            }));
            let _ = core.add_ContentLoading(&cl_handler, &mut cl_token);

            let tab_dc = tab_id.clone();
            let proxy_dc = proxy.clone();
            let mut dc_token = Default::default();
            let dc_handler = DOMContentLoadedEventHandler::create(Box::new(move |_, _| {
                let _ = proxy_dc.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabLoadingChanged {
                        tab_id: tab_dc.clone(),
                        loading: true,
                        load_ms: None,
                        phase: Some("dom_ready".to_string()),
                    },
                });
                Ok(())
            }));
            if let Ok(core2) = core.cast::<ICoreWebView2_2>() {
                let _ = core2.add_DOMContentLoaded(&dc_handler, &mut dc_token);
            }

            let tab_nc = tab_id;
            let proxy_nc = proxy;
            let mut nc_token = Default::default();
            let nc_handler = NavigationCompletedEventHandler::create(Box::new(move |_, _| {
                let _ = proxy_nc.send_event(UserEvent::Host {
                    window_id: Some(win_id),
                    event: HostEvent::TabLoadingChanged {
                        tab_id: tab_nc.clone(),
                        loading: false,
                        load_ms: None,
                        phase: Some("idle".to_string()),
                    },
                });
                Ok(())
            }));
            let _ = core.add_NavigationCompleted(&nc_handler, &mut nc_token);

            if block_ads {
                let _ = core.AddWebResourceRequestedFilter(
                    w!("*"),
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                );
                let mut req_token = Default::default();
                let req_handler = WebResourceRequestedEventHandler::create(Box::new(
                    move |sender: Option<ICoreWebView2>,
                          args: Option<ICoreWebView2WebResourceRequestedEventArgs>| {
                        if let (Some(core_wv), Some(req_args)) = (sender, args) {
                            if let Ok(req) = req_args.Request() {
                                let mut uri = PWSTR::null();
                                if req.Uri(&mut uri).is_ok() && !uri.is_null() {
                                    let uri_str = uri.to_string().unwrap_or_default();
                                    windows::Win32::System::Com::CoTaskMemFree(Some(
                                        uri.0 as *const _,
                                    ));
                                    if is_blocked_ad_host(&uri_str) {
                                        if let Ok(wv2) = core_wv.cast::<ICoreWebView2_2>() {
                                            if let Ok(env) = wv2.Environment() {
                                                if let Ok(resp) = env.CreateWebResourceResponse(
                                                    None,
                                                    403,
                                                    w!("Blocked"),
                                                    w!(""),
                                                ) {
                                                    let _ = req_args.SetResponse(&resp);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        Ok(())
                    },
                ));
                let _ = core.add_WebResourceRequested(&req_handler, &mut req_token);
            }
        }
    }
}

pub fn open_devtools(wv: &WebView) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            let _ = core.OpenDevToolsWindow();
        }
    }
}

pub fn stop_navigation(wv: &WebView) {
    let controller = wv.controller();
    unsafe {
        if let Ok(core) = controller.CoreWebView2() {
            let _ = core.Stop();
        }
    }
}

pub fn system_memory_load_percent() -> u32 {
    unsafe {
        let mut status = MEMORYSTATUSEX {
            dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
            ..Default::default()
        };
        if GlobalMemoryStatusEx(&mut status).is_ok() {
            status.dwMemoryLoad
        } else {
            0
        }
    }
}

pub fn capture_preview_jpeg(
    wv: &WebView,
    win_id: WindowId,
    tab_id: String,
    proxy: EventLoopProxy<UserEvent>,
) {
    use windows::Win32::Foundation::HGLOBAL;
    use windows::Win32::System::Com::StructuredStorage::CreateStreamOnHGlobal;
    use windows::Win32::System::Com::STREAM_SEEK_SET;

    let controller = wv.controller();
    unsafe {
        let core = match controller.CoreWebView2() {
            Ok(c) => c,
            Err(e) => {
                let _ = proxy.send_event(UserEvent::PageClipShot {
                    window_id: win_id,
                    tab_id,
                    result: Err(format!("CoreWebView2 unavailable: {e}")),
                });
                return;
            }
        };
        let stream = match CreateStreamOnHGlobal(HGLOBAL::default(), true) {
            Ok(s) => s,
            Err(e) => {
                let _ = proxy.send_event(UserEvent::PageClipShot {
                    window_id: win_id,
                    tab_id,
                    result: Err(format!("CreateStreamOnHGlobal failed: {e}")),
                });
                return;
            }
        };
        let stream_for_cb = stream.clone();
        let handler = CapturePreviewCompletedHandler::create(Box::new(move |err| {
            let res = if let Err(e) = err {
                Err(format!("CapturePreview failed: {e}"))
            } else {
                let mut seek_pos = 0u64;
                if let Err(e) = stream_for_cb.Seek(0, STREAM_SEEK_SET, Some(&mut seek_pos)) {
                    Err(format!("Stream seek failed: {e}"))
                } else {
                    let mut bytes = Vec::new();
                    let mut buf = [0u8; 65536];
                    loop {
                        let mut read = 0u32;
                        let hr = stream_for_cb.Read(
                            buf.as_mut_ptr() as *mut _,
                            buf.len() as u32,
                            Some(&mut read),
                        );
                        if hr.is_err() || read == 0 {
                            break;
                        }
                        bytes.extend_from_slice(&buf[..read as usize]);
                    }
                    if bytes.is_empty() {
                        Err("Captured screenshot was empty.".to_string())
                    } else {
                        Ok(bytes)
                    }
                }
            };
            let _ = proxy.send_event(UserEvent::PageClipShot {
                window_id: win_id,
                tab_id: tab_id.clone(),
                result: res,
            });
            Ok(())
        }));
        if let Err(e) = core.CapturePreview(
            COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_JPEG,
            &stream,
            &handler,
        ) {
            // Note: handler may not fire if CapturePreview returns Err immediately
            let _ = e;
        }
    }
}
