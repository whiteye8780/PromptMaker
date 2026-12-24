use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut};

use crate::history::{
    update_history_max_items, DEFAULT_MAX_HISTORY_ITEMS, MAX_HISTORY_ITEMS, MIN_HISTORY_ITEMS,
};
use crate::tray_hotkey::{
    register_shortcuts_from_settings, update_tray_menu_locale, DEFAULT_CAPTURE_SHORTCUT_LABEL,
    DEFAULT_SHORTCUT_LABEL, PASTE_SHORTCUT_LABEL,
};

fn default_capture_shortcut() -> String {
    DEFAULT_CAPTURE_SHORTCUT_LABEL.to_string()
}

fn default_language() -> String {
    "auto".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AppSettings {
    pub summon_shortcut: String,
    pub paste_shortcut: String,
    #[serde(default = "default_capture_shortcut")]
    pub capture_shortcut: String,
    pub history_max_items: usize,
    pub auto_start: bool,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default)]
    pub error_message: Option<String>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            summon_shortcut: DEFAULT_SHORTCUT_LABEL.to_string(),
            paste_shortcut: PASTE_SHORTCUT_LABEL.to_string(),
            capture_shortcut: default_capture_shortcut(),
            history_max_items: DEFAULT_MAX_HISTORY_ITEMS,
            auto_start: false,
            language: default_language(),
            error_message: None,
        }
    }
}

fn parse_key_code(token: &str) -> Option<Code> {
    match token.to_ascii_uppercase().as_str() {
        "SPACE" => Some(Code::Space),
        "ENTER" | "RETURN" => Some(Code::Enter),
        "TAB" => Some(Code::Tab),
        "BACKSPACE" => Some(Code::Backspace),
        "A" => Some(Code::KeyA),
        "B" => Some(Code::KeyB),
        "C" => Some(Code::KeyC),
        "D" => Some(Code::KeyD),
        "E" => Some(Code::KeyE),
        "F" => Some(Code::KeyF),
        "G" => Some(Code::KeyG),
        "H" => Some(Code::KeyH),
        "I" => Some(Code::KeyI),
        "J" => Some(Code::KeyJ),
        "K" => Some(Code::KeyK),
        "L" => Some(Code::KeyL),
        "M" => Some(Code::KeyM),
        "N" => Some(Code::KeyN),
        "O" => Some(Code::KeyO),
        "P" => Some(Code::KeyP),
        "Q" => Some(Code::KeyQ),
        "R" => Some(Code::KeyR),
        "S" => Some(Code::KeyS),
        "T" => Some(Code::KeyT),
        "U" => Some(Code::KeyU),
        "V" => Some(Code::KeyV),
        "W" => Some(Code::KeyW),
        "X" => Some(Code::KeyX),
        "Y" => Some(Code::KeyY),
        "Z" => Some(Code::KeyZ),
        "0" => Some(Code::Digit0),
        "1" => Some(Code::Digit1),
        "2" => Some(Code::Digit2),
        "3" => Some(Code::Digit3),
        "4" => Some(Code::Digit4),
        "5" => Some(Code::Digit5),
        "6" => Some(Code::Digit6),
        "7" => Some(Code::Digit7),
        "8" => Some(Code::Digit8),
        "9" => Some(Code::Digit9),
        "F1" => Some(Code::F1),
        "F2" => Some(Code::F2),
        "F3" => Some(Code::F3),
        "F4" => Some(Code::F4),
        "F5" => Some(Code::F5),
        "F6" => Some(Code::F6),
        "F7" => Some(Code::F7),
        "F8" => Some(Code::F8),
        "F9" => Some(Code::F9),
        "F10" => Some(Code::F10),
        "F11" => Some(Code::F11),
        "F12" => Some(Code::F12),
        _ => None,
    }
}

pub fn parse_shortcut_str(raw: &str) -> Result<Shortcut, String> {
    let parts: Vec<&str> = raw
        .split('+')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect();
    if parts.len() < 2 {
        return Err(format!(
            "ショートカット「{}」には修飾キー（Ctrl/Alt/Shift）とキーの組み合わせが必要です。",
            raw
        ));
    }

    let mut mods = Modifiers::empty();
    let mut key_code: Option<Code> = None;

    for part in parts {
        match part.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => mods |= Modifiers::CONTROL,
            "shift" => mods |= Modifiers::SHIFT,
            "alt" => mods |= Modifiers::ALT,
            _ => {
                if key_code.is_some() {
                    return Err(format!(
                        "ショートカット「{}」に複数のキーが指定されています。",
                        raw
                    ));
                }
                key_code = parse_key_code(part);
                if key_code.is_none() {
                    return Err(format!("サポートされていないキーです: {}", part));
                }
            }
        }
    }

    if mods.is_empty() {
        return Err(format!(
            "ショートカット「{}」には修飾キー（Ctrl/Alt/Shift）を含めてください。",
            raw
        ));
    }

    let code = key_code.ok_or_else(|| {
        format!(
            "ショートカット「{}」に有効なキーが指定されていません。",
            raw
        )
    })?;

    Ok(Shortcut::new(Some(mods), code))
}

pub fn normalize_language_pref(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "ja" => "ja".to_string(),
        "en" => "en".to_string(),
        "zh" => "zh".to_string(),
        _ => "auto".to_string(),
    }
}

pub fn validate_settings(settings: &AppSettings) -> Result<(), String> {
    parse_shortcut_str(&settings.summon_shortcut)?;
    parse_shortcut_str(&settings.paste_shortcut)?;
    parse_shortcut_str(&settings.capture_shortcut)?;

    let summon = settings.summon_shortcut.trim();
    let paste = settings.paste_shortcut.trim();
    let capture = settings.capture_shortcut.trim();

    if summon.eq_ignore_ascii_case(paste)
        || summon.eq_ignore_ascii_case(capture)
        || paste.eq_ignore_ascii_case(capture)
    {
        return Err(
            "起動・貼付・撮影ショートカットにはすべて別のキーを設定してください。".to_string(),
        );
    }

    if settings.history_max_items < MIN_HISTORY_ITEMS
        || settings.history_max_items > MAX_HISTORY_ITEMS
    {
        return Err(format!(
            "履歴の保存上限件数は {}〜{} の範囲で指定してください。",
            MIN_HISTORY_ITEMS, MAX_HISTORY_ITEMS
        ));
    }

    Ok(())
}

pub fn load_settings_from_path(path: &Path) -> AppSettings {
    if !path.exists() {
        return AppSettings::default();
    }
    match fs::read_to_string(path) {
        Ok(content) => match serde_json::from_str::<AppSettings>(&content) {
            Ok(mut s) => {
                s.error_message = None;
                s
            }
            Err(err) => AppSettings {
                error_message: Some(format!("設定ファイルの読み込みに失敗しました: {}", err)),
                ..Default::default()
            },
        },
        Err(err) => AppSettings {
            error_message: Some(format!("設定ファイルを開けませんでした: {}", err)),
            ..Default::default()
        },
    }
}

pub fn save_settings_to_path(path: &Path, settings: &AppSettings) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("設定フォルダの作成に失敗しました: {}", err))?;
    }
    let clean = AppSettings {
        summon_shortcut: settings.summon_shortcut.trim().to_string(),
        paste_shortcut: settings.paste_shortcut.trim().to_string(),
        capture_shortcut: settings.capture_shortcut.trim().to_string(),
        history_max_items: settings.history_max_items,
        auto_start: settings.auto_start,
        language: normalize_language_pref(&settings.language),
        error_message: None,
    };
    let json = serde_json::to_string_pretty(&clean)
        .map_err(|err| format!("設定データのシリアライズに失敗しました: {}", err))?;
    fs::write(path, json).map_err(|err| format!("設定ファイルの保存に失敗しました: {}", err))
}

#[cfg(target_os = "windows")]
fn apply_windows_autostart(enabled: bool) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::ERROR_FILE_NOT_FOUND;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
        KEY_SET_VALUE, REG_SZ,
    };

    fn to_wide(s: &str) -> Vec<u16> {
        OsStr::new(s)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect()
    }

    let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
    let value_name = to_wide("PromptMaker");
    let mut hkey = HKEY::default();

    let open_status = unsafe {
        RegOpenKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(subkey.as_ptr()),
            0,
            KEY_SET_VALUE,
            &mut hkey,
        )
    };
    if open_status.is_err() {
        return Err(format!(
            "レジストリのオープンに失敗しました: {:?}",
            open_status
        ));
    }

    let result = if enabled {
        let exe_path = std::env::current_exe()
            .map_err(|e| format!("実行ファイルパスの取得に失敗しました: {}", e))?;
        let quoted = format!("\"{}\"", exe_path.display());
        let wide_val = to_wide(&quoted);
        let bytes: &[u8] = unsafe {
            std::slice::from_raw_parts(wide_val.as_ptr() as *const u8, wide_val.len() * 2)
        };
        let status =
            unsafe { RegSetValueExW(hkey, PCWSTR(value_name.as_ptr()), 0, REG_SZ, Some(bytes)) };
        if status.is_err() {
            Err(format!("自動起動の登録に失敗しました: {:?}", status))
        } else {
            Ok(())
        }
    } else {
        let status = unsafe { RegDeleteValueW(hkey, PCWSTR(value_name.as_ptr())) };
        if status.is_err() && status != ERROR_FILE_NOT_FOUND {
            Err(format!("自動起動の解除に失敗しました: {:?}", status))
        } else {
            Ok(())
        }
    };

    unsafe {
        let _ = RegCloseKey(hkey);
    }
    result
}

#[cfg(not(target_os = "windows"))]
fn apply_windows_autostart(_enabled: bool) -> Result<(), String> {
    Ok(())
}

fn resolve_settings_path<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("アプリデータディレクトリの取得に失敗しました: {}", err))?;
    Ok(dir.join("settings.json"))
}

pub fn load_app_settings<R: Runtime>(app: &AppHandle<R>) -> AppSettings {
    match resolve_settings_path(app) {
        Ok(path) => load_settings_from_path(&path),
        Err(err) => AppSettings {
            error_message: Some(err),
            ..Default::default()
        },
    }
}

pub fn save_and_apply_settings<R: Runtime>(
    app: &AppHandle<R>,
    incoming: AppSettings,
) -> AppSettings {
    if let Err(err) = validate_settings(&incoming) {
        return AppSettings {
            error_message: Some(err),
            ..incoming
        };
    }

    let path = match resolve_settings_path(app) {
        Ok(p) => p,
        Err(err) => {
            return AppSettings {
                error_message: Some(err),
                ..incoming
            };
        }
    };

    let previous = load_settings_from_path(&path);

    if let Err(err) = register_shortcuts_from_settings(
        app,
        &incoming.summon_shortcut,
        &incoming.paste_shortcut,
        &incoming.capture_shortcut,
    ) {
        let _ = register_shortcuts_from_settings(
            app,
            &previous.summon_shortcut,
            &previous.paste_shortcut,
            &previous.capture_shortcut,
        );
        return AppSettings {
            error_message: Some(err),
            ..incoming
        };
    }

    if let Err(err) = apply_windows_autostart(incoming.auto_start) {
        return AppSettings {
            error_message: Some(err),
            ..incoming
        };
    }

    if let Err(err) = update_history_max_items(app, incoming.history_max_items) {
        return AppSettings {
            error_message: Some(err),
            ..incoming
        };
    }

    if let Err(err) = save_settings_to_path(&path, &incoming) {
        return AppSettings {
            error_message: Some(err),
            ..incoming
        };
    }

    let normalized_lang = normalize_language_pref(&incoming.language);
    let _ = update_tray_menu_locale(app, &normalized_lang);

    AppSettings {
        language: normalized_lang,
        error_message: None,
        ..incoming
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_SEQ: AtomicU64 = AtomicU64::new(1);

    fn temp_settings_file(name: &str) -> PathBuf {
        let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!("promptmaker_settings_test_{}_{}.json", name, seq))
    }

    #[test]
    fn parses_valid_shortcuts_and_rejects_invalid_ones() {
        assert!(parse_shortcut_str("Ctrl+Shift+Space").is_ok());
        assert!(parse_shortcut_str("Ctrl+Alt+V").is_ok());
        assert!(parse_shortcut_str("Ctrl").is_err());
        assert!(parse_shortcut_str("Space").is_err());
        assert!(parse_shortcut_str("Ctrl+UnknownKey").is_err());
    }

    #[test]
    fn validates_duplicate_shortcuts_and_history_bounds() {
        let same = AppSettings {
            summon_shortcut: "Ctrl+Alt+V".to_string(),
            paste_shortcut: "ctrl+alt+v".to_string(),
            ..Default::default()
        };
        assert!(validate_settings(&same).is_err());

        let same_capture = AppSettings {
            summon_shortcut: "Ctrl+Shift+S".to_string(),
            capture_shortcut: "ctrl+shift+s".to_string(),
            ..Default::default()
        };
        assert!(validate_settings(&same_capture).is_err());

        let zero_limit = AppSettings {
            history_max_items: 0,
            ..Default::default()
        };
        assert!(validate_settings(&zero_limit).is_err());

        let over_limit = AppSettings {
            history_max_items: 501,
            ..Default::default()
        };
        assert!(validate_settings(&over_limit).is_err());

        assert!(validate_settings(&AppSettings::default()).is_ok());
    }

    #[test]
    fn saves_and_loads_settings_across_restarts() {
        let path = temp_settings_file("persist");
        let custom = AppSettings {
            summon_shortcut: "Ctrl+Alt+P".to_string(),
            paste_shortcut: "Ctrl+Shift+Y".to_string(),
            capture_shortcut: "Ctrl+Alt+S".to_string(),
            history_max_items: 50,
            auto_start: true,
            language: "en".to_string(),
            error_message: None,
        };

        save_settings_to_path(&path, &custom).expect("save should succeed");
        let loaded = load_settings_from_path(&path);
        assert_eq!(loaded, custom);

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn defaults_capture_shortcut_for_legacy_settings_json() {
        let path = temp_settings_file("legacy");
        let legacy_json = r#"{
            "summon_shortcut": "Ctrl+Shift+Space",
            "paste_shortcut": "Ctrl+Alt+V",
            "history_max_items": 20,
            "auto_start": false,
            "language": "ja"
        }"#;
        fs::write(&path, legacy_json).expect("write should succeed");
        let loaded = load_settings_from_path(&path);
        assert_eq!(loaded.capture_shortcut, DEFAULT_CAPTURE_SHORTCUT_LABEL);
        let _ = fs::remove_file(&path);
    }
}
