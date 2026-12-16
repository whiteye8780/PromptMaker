use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime};

use crate::history::record_prompt_to_history;
use crate::tray_hotkey::{hide_launcher_window, SharedAppState, TrayAndHotkeyState};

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

pub fn take_staged_prompt_from_state(state: &mut TrayAndHotkeyState) -> Option<String> {
    state.staged_prompt.take()
}

pub fn stage_prompt<R: Runtime>(app: &AppHandle<R>, text: &str) -> PasteResult {
    if let Err(msg) = validate_prompt_text(text) {
        return PasteResult {
            success: false,
            clipboard_copied: false,
            error_message: Some(msg),
        };
    }

    if let Some(shared) = app.try_state::<SharedAppState>() {
        match shared.0.lock() {
            Ok(mut guard) => {
                guard.staged_prompt = Some(text.to_string());
            }
            Err(_) => {
                return PasteResult {
                    success: false,
                    clipboard_copied: false,
                    error_message: Some("待機バッファのロック取得に失敗しました。".to_string()),
                };
            }
        }
    }

    record_prompt_to_history(app, text);
    hide_launcher_window(app);
    PasteResult {
        success: true,
        clipboard_copied: false,
        error_message: None,
    }
}

#[cfg(target_os = "windows")]
pub fn paste_staged_prompt<R: Runtime>(app: &AppHandle<R>) {
    use std::thread;
    use std::time::Duration;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VIRTUAL_KEY,
        VK_CONTROL, VK_LMENU, VK_MENU, VK_RMENU, VK_V,
    };

    let staged = app.try_state::<SharedAppState>().and_then(|s| {
        s.0.lock()
            .ok()
            .and_then(|mut g| take_staged_prompt_from_state(&mut g))
    });

    let Some(text) = staged else {
        return;
    };

    let mut clipboard = match arboard::Clipboard::new() {
        Ok(cb) => cb,
        Err(_) => return,
    };

    let original_clipboard = clipboard.get_text().ok();
    if clipboard.set_text(text).is_err() {
        return;
    }

    // Brief wait so user's Alt key release / target focus stabilizes
    thread::sleep(Duration::from_millis(40));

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

    // Release Alt keys from Ctrl+Alt+V before synthesizing Ctrl+V
    let inputs = [
        make_key(VK_MENU, KEYEVENTF_KEYUP),
        make_key(VK_LMENU, KEYEVENTF_KEYUP),
        make_key(VK_RMENU, KEYEVENTF_KEYUP),
        make_key(VK_CONTROL, Default::default()),
        make_key(VK_V, Default::default()),
        make_key(VK_V, KEYEVENTF_KEYUP),
        make_key(VK_CONTROL, KEYEVENTF_KEYUP),
    ];

    let sent = unsafe { SendInput(&inputs, std::mem::size_of::<INPUT>() as i32) };
    if sent == inputs.len() as u32 {
        thread::sleep(Duration::from_millis(140));
        if let Some(orig) = original_clipboard {
            let _ = clipboard.set_text(orig);
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn paste_staged_prompt<R: Runtime>(app: &AppHandle<R>) {
    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            let _ = take_staged_prompt_from_state(&mut guard);
        }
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

    #[test]
    fn staged_prompt_is_cleared_after_single_take() {
        let mut state = TrayAndHotkeyState {
            staged_prompt: Some("Prompt to paste".to_string()),
            ..Default::default()
        };

        assert_eq!(
            take_staged_prompt_from_state(&mut state),
            Some("Prompt to paste".to_string())
        );
        assert_eq!(take_staged_prompt_from_state(&mut state), None);
    }
}
