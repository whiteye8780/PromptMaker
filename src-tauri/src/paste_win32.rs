use serde::Serialize;
use tauri::{AppHandle, Runtime};

use crate::tray_hotkey::hide_launcher_window;

pub const MAX_PROMPT_CHARS: usize = 100_000;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct PasteResult {
    pub success: bool,
    pub clipboard_copied: bool,
    pub error_message: Option<String>,
}

pub fn validate_prompt_text(text: &str) -> Result<(), String> {
    if text.trim().is_empty() {
        return Err("プロンプトを入力してください。".to_string());
    }
    let char_count = text.chars().count();
    if char_count > MAX_PROMPT_CHARS {
        return Err(format!(
            "文字数が上限（{}文字）を超えています（現在 {}文字）。",
            MAX_PROMPT_CHARS, char_count
        ));
    }
    Ok(())
}

#[cfg(target_os = "windows")]
pub fn execute_paste<R: Runtime>(app: &AppHandle<R>, text: &str) -> PasteResult {
    use crate::tray_hotkey::SharedAppState;
    use std::thread;
    use std::time::Duration;
    use tauri::Manager;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VIRTUAL_KEY,
        VK_CONTROL, VK_V,
    };
    use windows::Win32::UI::WindowsAndMessaging::{IsWindow, SetForegroundWindow};

    if let Err(msg) = validate_prompt_text(text) {
        return PasteResult {
            success: false,
            clipboard_copied: false,
            error_message: Some(msg),
        };
    }

    let prev_hwnd = app
        .try_state::<SharedAppState>()
        .and_then(|s| s.0.lock().ok().and_then(|g| g.previous_window_handle));

    let mut clipboard = match arboard::Clipboard::new() {
        Ok(cb) => cb,
        Err(err) => {
            return PasteResult {
                success: false,
                clipboard_copied: false,
                error_message: Some(format!("クリップボードの初期化に失敗しました: {}", err)),
            };
        }
    };

    let original_clipboard = clipboard.get_text().ok();
    if let Err(err) = clipboard.set_text(text.to_string()) {
        return PasteResult {
            success: false,
            clipboard_copied: false,
            error_message: Some(format!("クリップボードへのコピーに失敗しました: {}", err)),
        };
    }

    hide_launcher_window(app);

    let paste_fallback = || -> PasteResult {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.show();
            let _ = window.set_focus();
        }
        PasteResult {
            success: false,
            clipboard_copied: true,
            error_message: Some(
                "自動貼り付けに失敗しました。クリップボードにコピー済みです（手動で Ctrl+V してください）"
                    .to_string(),
            ),
        }
    };

    let Some(raw_hwnd) = prev_hwnd else {
        return paste_fallback();
    };

    let hwnd = HWND(raw_hwnd as *mut core::ffi::c_void);
    let is_valid = unsafe { IsWindow(hwnd).as_bool() };
    if !is_valid {
        return paste_fallback();
    }

    let focused = unsafe { SetForegroundWindow(hwnd).as_bool() };
    if !focused {
        return paste_fallback();
    }

    thread::sleep(Duration::from_millis(60));

    let make_key = |vk: VIRTUAL_KEY, flags| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };

    let inputs = [
        make_key(VK_CONTROL, Default::default()),
        make_key(VK_V, Default::default()),
        make_key(VK_V, KEYEVENTF_KEYUP),
        make_key(VK_CONTROL, KEYEVENTF_KEYUP),
    ];

    let sent = unsafe { SendInput(&inputs, std::mem::size_of::<INPUT>() as i32) };
    if sent != inputs.len() as u32 {
        return paste_fallback();
    }

    thread::sleep(Duration::from_millis(120));
    if let Some(orig) = original_clipboard {
        let _ = clipboard.set_text(orig);
    }

    PasteResult {
        success: true,
        clipboard_copied: true,
        error_message: None,
    }
}

#[cfg(not(target_os = "windows"))]
pub fn execute_paste<R: Runtime>(app: &AppHandle<R>, text: &str) -> PasteResult {
    if let Err(msg) = validate_prompt_text(text) {
        return PasteResult {
            success: false,
            clipboard_copied: false,
            error_message: Some(msg),
        };
    }
    hide_launcher_window(app);
    PasteResult {
        success: true,
        clipboard_copied: true,
        error_message: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reject_empty_and_whitespace_only() {
        assert!(validate_prompt_text("").is_err());
        assert!(validate_prompt_text("   \n\t  ").is_err());
    }

    #[test]
    fn accept_valid_multiline_prompt() {
        assert!(validate_prompt_text("Hello\nWorld").is_ok());
    }

    #[test]
    fn reject_over_max_chars_and_accept_exact_boundary() {
        let exact = "a".repeat(MAX_PROMPT_CHARS);
        assert!(validate_prompt_text(&exact).is_ok());

        let over = "a".repeat(MAX_PROMPT_CHARS + 1);
        assert!(validate_prompt_text(&over).is_err());
    }
}
