use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime};

use crate::history::record_prompt_to_history;
use crate::image_attach::MAX_ATTACHED_IMAGES;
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

pub fn take_staged_payload_from_state(
    state: &mut TrayAndHotkeyState,
) -> (Option<String>, Vec<String>) {
    let text = state.staged_prompt.take();
    let images = std::mem::take(&mut state.staged_images);
    (text, images)
}

pub fn stage_prompt<R: Runtime>(
    app: &AppHandle<R>,
    text: &str,
    images: Vec<String>,
) -> PasteResult {
    let has_text = !text.trim().is_empty();
    if !has_text && images.is_empty() {
        return PasteResult {
            success: false,
            clipboard_copied: false,
            error_message: Some("プロンプトまたは画像を1つ以上入力してください。".to_string()),
        };
    }

    if has_text {
        if let Err(msg) = validate_prompt_text(text) {
            return PasteResult {
                success: false,
                clipboard_copied: false,
                error_message: Some(msg),
            };
        }
    }

    if images.len() > MAX_ATTACHED_IMAGES {
        return PasteResult {
            success: false,
            clipboard_copied: false,
            error_message: Some(format!(
                "画像は最大{}枚まで添付できます。",
                MAX_ATTACHED_IMAGES
            )),
        };
    }

    if let Some(shared) = app.try_state::<SharedAppState>() {
        match shared.0.lock() {
            Ok(mut guard) => {
                guard.staged_prompt = if has_text {
                    Some(text.to_string())
                } else {
                    None
                };
                guard.staged_images = images;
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

    if has_text {
        record_prompt_to_history(app, text);
    }
    hide_launcher_window(app);
    PasteResult {
        success: true,
        clipboard_copied: false,
        error_message: None,
    }
}

#[cfg(target_os = "windows")]
fn release_modifier_keys() {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VIRTUAL_KEY,
        VK_CONTROL, VK_LCONTROL, VK_LMENU, VK_LSHIFT, VK_MENU, VK_RCONTROL, VK_RMENU, VK_RSHIFT,
        VK_SHIFT,
    };

    let make_up = |vk: VIRTUAL_KEY| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: KEYEVENTF_KEYUP,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };

    let inputs = [
        make_up(VK_MENU),
        make_up(VK_LMENU),
        make_up(VK_RMENU),
        make_up(VK_CONTROL),
        make_up(VK_LCONTROL),
        make_up(VK_RCONTROL),
        make_up(VK_SHIFT),
        make_up(VK_LSHIFT),
        make_up(VK_RSHIFT),
    ];

    unsafe {
        let _ = SendInput(&inputs, std::mem::size_of::<INPUT>() as i32);
    }
}

#[cfg(target_os = "windows")]
fn send_ctrl_v_only() -> bool {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VIRTUAL_KEY,
        VK_CONTROL, VK_V,
    };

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
    sent == inputs.len() as u32
}

#[cfg(target_os = "windows")]
pub fn paste_staged_prompt<R: Runtime>(app: &AppHandle<R>) {
    use crate::image_attach::decode_png_data_url_to_rgba;
    use std::borrow::Cow;
    use std::thread;
    use std::time::Duration;

    let (staged_text, staged_images) = app
        .try_state::<SharedAppState>()
        .and_then(|s| {
            s.0.lock()
                .ok()
                .map(|mut g| take_staged_payload_from_state(&mut g))
        })
        .unwrap_or((None, Vec::new()));

    if staged_text.is_none() && staged_images.is_empty() {
        return;
    }

    let mut clipboard = match arboard::Clipboard::new() {
        Ok(cb) => cb,
        Err(_) => return,
    };

    let original_clipboard = clipboard.get_text().ok();

    // Release all physical modifier keys from the trigger hotkey and wait before pasting
    release_modifier_keys();
    thread::sleep(Duration::from_millis(60));

    if let Some(text) = staged_text {
        if clipboard.set_text(text).is_ok() {
            thread::sleep(Duration::from_millis(80));
            let _ = send_ctrl_v_only();
            thread::sleep(Duration::from_millis(220));
        }
    }

    for data_url in staged_images {
        if let Ok((width, height, rgba)) = decode_png_data_url_to_rgba(&data_url) {
            let img_data = arboard::ImageData {
                width,
                height,
                bytes: Cow::Owned(rgba),
            };
            if clipboard.set_image(img_data).is_ok() {
                thread::sleep(Duration::from_millis(80));
                let _ = send_ctrl_v_only();
                thread::sleep(Duration::from_millis(250));
            }
        }
    }

    if let Some(orig) = original_clipboard {
        let _ = clipboard.set_text(orig);
    }
}

#[cfg(not(target_os = "windows"))]
pub fn paste_staged_prompt<R: Runtime>(app: &AppHandle<R>) {
    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            let _ = take_staged_payload_from_state(&mut guard);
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
    fn staged_payload_is_cleared_after_single_take() {
        let mut state = TrayAndHotkeyState {
            staged_prompt: Some("Prompt to paste".to_string()),
            staged_images: vec!["data:image/png;base64,abc".to_string()],
            ..Default::default()
        };

        let (text, images) = take_staged_payload_from_state(&mut state);
        assert_eq!(text, Some("Prompt to paste".to_string()));
        assert_eq!(images, vec!["data:image/png;base64,abc".to_string()]);

        let (text2, images2) = take_staged_payload_from_state(&mut state);
        assert_eq!(text2, None);
        assert!(images2.is_empty());
    }
}
