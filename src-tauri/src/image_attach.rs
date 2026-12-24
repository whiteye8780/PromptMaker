#[cfg(any(target_os = "windows", test))]
use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
#[cfg(any(target_os = "windows", test))]
use image::{codecs::png::PngEncoder, ColorType, ImageEncoder};
use serde::Serialize;
#[cfg(any(target_os = "windows", test))]
use std::io::Cursor;
#[cfg(any(target_os = "windows", test))]
use std::sync::atomic::AtomicU64;
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(any(target_os = "windows", test))]
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Runtime};

use crate::tray_hotkey::{hide_launcher_window, show_launcher};

static CAPTURING_IN_PROGRESS: AtomicBool = AtomicBool::new(false);

struct CaptureGuard;

impl CaptureGuard {
    fn try_acquire() -> Option<Self> {
        CAPTURING_IN_PROGRESS
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .ok()
            .map(|_| Self)
    }
}

impl Drop for CaptureGuard {
    fn drop(&mut self) {
        CAPTURING_IN_PROGRESS.store(false, Ordering::SeqCst);
    }
}

pub const MAX_ATTACHED_IMAGES: usize = 4;

#[cfg(any(target_os = "windows", test))]
const DATA_URL_PREFIX: &str = "data:image/png;base64,";
#[cfg(any(target_os = "windows", test))]
static NEXT_IMG_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct AttachedImage {
    pub id: String,
    pub width: usize,
    pub height: usize,
    pub data_url: String,
    pub byte_size: usize,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct ImageActionResult {
    pub image: Option<AttachedImage>,
    pub error_message: Option<String>,
}

#[cfg(any(target_os = "windows", test))]
fn next_image_id() -> String {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let seq = NEXT_IMG_SEQ.fetch_add(1, Ordering::Relaxed);
    format!("img-{}-{}", ts, seq)
}

#[cfg(any(target_os = "windows", test))]
pub fn encode_rgba_to_attached_image(
    width: usize,
    height: usize,
    rgba_bytes: &[u8],
) -> Result<AttachedImage, String> {
    if width == 0 || height == 0 {
        return Err("画像サイズが不正です。".to_string());
    }
    let mut png_buf = Vec::new();
    let encoder = PngEncoder::new(Cursor::new(&mut png_buf));
    encoder
        .write_image(
            rgba_bytes,
            width as u32,
            height as u32,
            ColorType::Rgba8.into(),
        )
        .map_err(|err| format!("PNG エンコードに失敗しました: {}", err))?;

    let byte_size = png_buf.len();
    let b64 = BASE64_STANDARD.encode(&png_buf);
    Ok(AttachedImage {
        id: next_image_id(),
        width,
        height,
        data_url: format!("{}{}", DATA_URL_PREFIX, b64),
        byte_size,
    })
}

#[cfg(any(target_os = "windows", test))]
pub fn decode_png_data_url_to_rgba(data_url: &str) -> Result<(usize, usize, Vec<u8>), String> {
    let b64 = data_url
        .strip_prefix(DATA_URL_PREFIX)
        .ok_or_else(|| "未対応の画像データ形式です。".to_string())?;
    let png_bytes = BASE64_STANDARD
        .decode(b64)
        .map_err(|err| format!("Base64 デコードに失敗しました: {}", err))?;
    let dyn_img = image::load_from_memory(&png_bytes)
        .map_err(|err| format!("PNG デコードに失敗しました: {}", err))?;
    let rgba = dyn_img.to_rgba8();
    let (w, h) = rgba.dimensions();
    Ok((w as usize, h as usize, rgba.into_raw()))
}

#[cfg(target_os = "windows")]
fn read_clipboard_image_raw() -> Result<(usize, usize, Vec<u8>), String> {
    let mut clipboard = arboard::Clipboard::new()
        .map_err(|err| format!("クリップボードの初期化に失敗しました: {}", err))?;
    let img = clipboard
        .get_image()
        .map_err(|_| "クリップボードに画像が見つかりません。".to_string())?;
    Ok((img.width, img.height, img.bytes.into_owned()))
}

#[cfg(target_os = "windows")]
pub fn paste_image_from_clipboard() -> ImageActionResult {
    match read_clipboard_image_raw()
        .and_then(|(w, h, bytes)| encode_rgba_to_attached_image(w, h, &bytes))
    {
        Ok(image) => ImageActionResult {
            image: Some(image),
            error_message: None,
        },
        Err(err) => ImageActionResult {
            image: None,
            error_message: Some(err),
        },
    }
}

#[cfg(not(target_os = "windows"))]
pub fn paste_image_from_clipboard() -> ImageActionResult {
    ImageActionResult {
        image: None,
        error_message: Some(
            "クリップボードからの画像取得は Windows 環境でのみ利用できます。".to_string(),
        ),
    }
}

#[cfg(target_os = "windows")]
fn is_snipping_foreground() -> bool {
    use windows::core::PWSTR;
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};

    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.0.is_null() {
        return false;
    }
    let mut pid: u32 = 0;
    unsafe {
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
    }
    if pid == 0 {
        return false;
    }
    let Ok(handle) = (unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }) else {
        return false;
    };

    let mut buf = [0u16; 260];
    let mut len = buf.len() as u32;
    let ok = unsafe {
        QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(buf.as_mut_ptr()),
            &mut len,
        )
        .is_ok()
    };
    unsafe {
        let _ = CloseHandle(handle);
    }
    if !ok {
        return false;
    }
    let path = String::from_utf16_lossy(&buf[..len as usize]).to_ascii_lowercase();
    path.ends_with("screenclippinghost.exe") || path.ends_with("snippingtool.exe")
}

#[cfg(target_os = "windows")]
fn launch_ms_screenclip() -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let to_wide = |s: &str| -> Vec<u16> {
        OsStr::new(s)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    };
    let verb = to_wide("open");
    let file = to_wide("ms-screenclip:");

    let hinst = unsafe {
        ShellExecuteW(
            None,
            PCWSTR(verb.as_ptr()),
            PCWSTR(file.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };
    if (hinst.0 as isize) <= 32 {
        Err(format!(
            "Windows キャプチャ機能の起動に失敗しました (code: {})",
            hinst.0 as isize
        ))
    } else {
        Ok(())
    }
}

#[cfg(target_os = "windows")]
fn run_screenclip_capture<R: Runtime>(
    app: &AppHandle<R>,
    show_on_cancel: bool,
) -> ImageActionResult {
    use std::thread;
    use std::time::{Duration, Instant};

    let baseline = read_clipboard_image_raw().ok();
    hide_launcher_window(app);

    if let Err(err) = launch_ms_screenclip() {
        show_launcher(app);
        return ImageActionResult {
            image: None,
            error_message: Some(err),
        };
    }

    let start = Instant::now();
    let launch_timeout = Duration::from_secs(4);
    let total_timeout = Duration::from_secs(30);
    let mut saw_snipping = false;
    let mut snipping_exited_at: Option<Instant> = None;
    let mut captured: Option<AttachedImage> = None;

    while start.elapsed() < total_timeout {
        thread::sleep(Duration::from_millis(80));

        if let Ok(current) = read_clipboard_image_raw() {
            let changed = match &baseline {
                None => true,
                Some(prev) => prev.0 != current.0 || prev.1 != current.1 || prev.2 != current.2,
            };
            if changed {
                if let Ok(encoded) = encode_rgba_to_attached_image(current.0, current.1, &current.2)
                {
                    captured = Some(encoded);
                    break;
                }
            }
        }

        if is_snipping_foreground() {
            saw_snipping = true;
            snipping_exited_at = None;
        } else if saw_snipping {
            // Snipping UI closed: allow brief grace period for clipboard write, then treat as canceled
            let exited_at = *snipping_exited_at.get_or_insert_with(Instant::now);
            if exited_at.elapsed() >= Duration::from_millis(350) {
                break;
            }
        } else if start.elapsed() >= launch_timeout {
            break;
        }
    }

    if captured.is_some() || show_on_cancel {
        show_launcher(app);
    }
    ImageActionResult {
        image: captured,
        error_message: None,
    }
}

#[cfg(target_os = "windows")]
pub fn capture_screenshot<R: Runtime>(app: &AppHandle<R>) -> ImageActionResult {
    let Some(_guard) = CaptureGuard::try_acquire() else {
        return ImageActionResult {
            image: None,
            error_message: None,
        };
    };
    run_screenclip_capture(app, true)
}

#[cfg(not(target_os = "windows"))]
pub fn capture_screenshot<R: Runtime>(app: &AppHandle<R>) -> ImageActionResult {
    hide_launcher_window(app);
    show_launcher(app);
    ImageActionResult {
        image: None,
        error_message: Some(
            "スクリーンショット撮影は Windows 環境でのみ利用できます。".to_string(),
        ),
    }
}

#[cfg(target_os = "windows")]
pub fn capture_screenshot_via_hotkey<R: Runtime>(app: &AppHandle<R>) {
    let Some(_guard) = CaptureGuard::try_acquire() else {
        return;
    };
    let result = run_screenclip_capture(app, false);
    if let Some(err) = result.error_message {
        let _ = app.emit("screenshot-capture-error", err);
    } else if let Some(image) = result.image {
        let _ = app.emit("screenshot-captured", image);
    }
}

#[cfg(not(target_os = "windows"))]
pub fn capture_screenshot_via_hotkey<R: Runtime>(app: &AppHandle<R>) {
    let Some(_guard) = CaptureGuard::try_acquire() else {
        return;
    };
    show_launcher(app);
    let _ = app.emit(
        "screenshot-capture-error",
        "スクリーンショット撮影は Windows 環境でのみ利用できます。",
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_and_decodes_rgba_roundtrip() {
        let rgba = vec![
            255, 0, 0, 255, // red
            0, 255, 0, 255, // green
            0, 0, 255, 255, // blue
            255, 255, 255, 255, // white
        ];
        let encoded = encode_rgba_to_attached_image(2, 2, &rgba).expect("encode should succeed");
        assert_eq!(encoded.width, 2);
        assert_eq!(encoded.height, 2);
        assert!(encoded.data_url.starts_with(DATA_URL_PREFIX));

        let (w, h, decoded) =
            decode_png_data_url_to_rgba(&encoded.data_url).expect("decode should succeed");
        assert_eq!((w, h), (2, 2));
        assert_eq!(decoded, rgba);
    }

    #[test]
    fn rejects_invalid_dimensions_or_malformed_data_url() {
        assert!(encode_rgba_to_attached_image(0, 10, &[]).is_err());
        assert!(decode_png_data_url_to_rgba("invalid").is_err());
    }
}
