use serde::Serialize;
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, Runtime,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::image_attach::capture_screenshot_via_hotkey;
use crate::paste_win32::paste_staged_prompt;
use crate::settings::{load_app_settings, parse_shortcut_str};

pub const DEFAULT_SHORTCUT_LABEL: &str = "Ctrl+Shift+Space";
pub const PASTE_SHORTCUT_LABEL: &str = "Ctrl+Alt+V";
pub const DEFAULT_CAPTURE_SHORTCUT_LABEL: &str = "Ctrl+Shift+S";

#[derive(Debug, Clone, Serialize)]
pub struct TrayAndHotkeyState {
    pub shortcut: String,
    pub paste_shortcut: String,
    pub capture_shortcut: String,
    pub is_window_visible: bool,
    pub hotkey_registered: bool,
    pub paste_hotkey_registered: bool,
    pub capture_hotkey_registered: bool,
    pub error_message: Option<String>,
    #[serde(skip)]
    pub staged_prompt: Option<String>,
    #[serde(skip)]
    pub staged_images: Vec<String>,
}

impl Default for TrayAndHotkeyState {
    fn default() -> Self {
        Self {
            shortcut: DEFAULT_SHORTCUT_LABEL.to_string(),
            paste_shortcut: PASTE_SHORTCUT_LABEL.to_string(),
            capture_shortcut: DEFAULT_CAPTURE_SHORTCUT_LABEL.to_string(),
            is_window_visible: false,
            hotkey_registered: false,
            paste_hotkey_registered: false,
            capture_hotkey_registered: false,
            error_message: None,
            staged_prompt: None,
            staged_images: Vec::new(),
        }
    }
}

pub struct SharedAppState(pub Mutex<TrayAndHotkeyState>);

pub fn show_launcher<R: Runtime>(app: &AppHandle<R>) {
    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            guard.is_window_visible = true;
        }
    }

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.center();
        let _ = window.show();
        let _ = window.set_focus();
        let _ = app.emit("launcher-shown", ());
    }
}

pub fn hide_launcher_window<R: Runtime>(app: &AppHandle<R>) {
    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            guard.is_window_visible = false;
        }
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

pub fn register_shortcuts_from_settings<R: Runtime>(
    app: &AppHandle<R>,
    summon_label: &str,
    paste_label: &str,
    capture_label: &str,
) -> Result<(), String> {
    let summon_shortcut = parse_shortcut_str(summon_label)?;
    let paste_shortcut = parse_shortcut_str(paste_label)?;
    let capture_shortcut = parse_shortcut_str(capture_label)?;

    let _ = app.global_shortcut().unregister_all();

    let summon_result =
        app.global_shortcut()
            .on_shortcut(summon_shortcut, |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    show_launcher(app);
                }
            });

    let paste_result =
        app.global_shortcut()
            .on_shortcut(paste_shortcut, |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    paste_staged_prompt(app);
                }
            });

    let capture_result =
        app.global_shortcut()
            .on_shortcut(capture_shortcut, |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn_blocking(move || {
                        capture_screenshot_via_hotkey(&app_handle);
                    });
                }
            });

    let mut errors = Vec::new();
    let summon_ok = match summon_result {
        Ok(()) => true,
        Err(err) => {
            errors.push(format!("{} ({})", summon_label, err));
            false
        }
    };
    let paste_ok = match paste_result {
        Ok(()) => true,
        Err(err) => {
            errors.push(format!("{} ({})", paste_label, err));
            false
        }
    };
    let capture_ok = match capture_result {
        Ok(()) => true,
        Err(err) => {
            errors.push(format!("{} ({})", capture_label, err));
            false
        }
    };

    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            guard.shortcut = summon_label.to_string();
            guard.paste_shortcut = paste_label.to_string();
            guard.capture_shortcut = capture_label.to_string();
            guard.hotkey_registered = summon_ok;
            guard.paste_hotkey_registered = paste_ok;
            guard.capture_hotkey_registered = capture_ok;
            guard.error_message = if errors.is_empty() {
                None
            } else {
                Some(format!(
                    "グローバルショートカットの登録に失敗しました: {}",
                    errors.join(", ")
                ))
            };
        }
    }

    if errors.is_empty() {
        Ok(())
    } else {
        Err(format!(
            "ショートカットの登録に失敗しました: {}",
            errors.join(", ")
        ))
    }
}

const TRAY_ID: &str = "main-tray";

fn tray_labels(lang: &str) -> (&'static str, &'static str, &'static str) {
    match lang {
        "en" => ("Open", "Settings", "Quit"),
        "zh" => ("打开", "设置", "退出"),
        _ => ("開く", "設定", "終了"),
    }
}

fn build_tray_menu<R: Runtime>(app: &AppHandle<R>, lang: &str) -> tauri::Result<Menu<R>> {
    let (open_lbl, settings_lbl, quit_lbl) = tray_labels(lang);
    let open_item = MenuItem::with_id(app, "open", open_lbl, true, None::<&str>)?;
    let settings_item = MenuItem::with_id(app, "settings", settings_lbl, true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", quit_lbl, true, None::<&str>)?;
    Menu::with_items(app, &[&open_item, &settings_item, &quit_item])
}

pub fn update_tray_menu_locale<R: Runtime>(app: &AppHandle<R>, lang: &str) -> tauri::Result<()> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let menu = build_tray_menu(app, lang)?;
        tray.set_menu(Some(menu))?;
    }
    Ok(())
}

pub fn setup_tray_and_hotkey<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let saved = load_app_settings(app);
    let menu = build_tray_menu(app, &saved.language)?;

    let mut tray_builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .tooltip("PromptMaker")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_launcher(app),
            "settings" => {
                show_launcher(app);
                let _ = app.emit("open-settings", ());
            }
            "quit" => {
                let _ = app.global_shortcut().unregister_all();
                app.exit(0);
            }
            _ => {}
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray_builder = tray_builder.icon(icon);
    }
    tray_builder.build(app)?;

    let _ = register_shortcuts_from_settings(
        app,
        &saved.summon_shortcut,
        &saved.paste_shortcut,
        &saved.capture_shortcut,
    );

    Ok(())
}
