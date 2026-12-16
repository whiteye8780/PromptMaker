use serde::Serialize;
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, Runtime,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::paste_win32::paste_staged_prompt;

pub const DEFAULT_SHORTCUT_LABEL: &str = "Ctrl+Shift+Space";
pub const PASTE_SHORTCUT_LABEL: &str = "Ctrl+Alt+V";

#[derive(Debug, Clone, Serialize)]
pub struct TrayAndHotkeyState {
    pub shortcut: String,
    pub paste_shortcut: String,
    pub is_window_visible: bool,
    pub hotkey_registered: bool,
    pub paste_hotkey_registered: bool,
    pub error_message: Option<String>,
    #[serde(skip)]
    pub staged_prompt: Option<String>,
}

impl Default for TrayAndHotkeyState {
    fn default() -> Self {
        Self {
            shortcut: DEFAULT_SHORTCUT_LABEL.to_string(),
            paste_shortcut: PASTE_SHORTCUT_LABEL.to_string(),
            is_window_visible: false,
            hotkey_registered: false,
            paste_hotkey_registered: false,
            error_message: None,
            staged_prompt: None,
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

pub fn setup_tray_and_hotkey<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "開く", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "終了", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

    let mut tray_builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("PromptMaker (開く: Ctrl+Shift+Space / 貼付: Ctrl+Alt+V)")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_launcher(app),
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

    let summon_shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
    let summon_result =
        app.global_shortcut()
            .on_shortcut(summon_shortcut, |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    show_launcher(app);
                }
            });

    let paste_shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyV);
    let paste_result =
        app.global_shortcut()
            .on_shortcut(paste_shortcut, |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    paste_staged_prompt(app);
                }
            });

    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            let mut errors = Vec::new();
            match summon_result {
                Ok(()) => guard.hotkey_registered = true,
                Err(err) => {
                    guard.hotkey_registered = false;
                    errors.push(format!("{} ({})", DEFAULT_SHORTCUT_LABEL, err));
                }
            }
            match paste_result {
                Ok(()) => guard.paste_hotkey_registered = true,
                Err(err) => {
                    guard.paste_hotkey_registered = false;
                    errors.push(format!("{} ({})", PASTE_SHORTCUT_LABEL, err));
                }
            }
            if errors.is_empty() {
                guard.error_message = None;
            } else {
                guard.error_message = Some(format!(
                    "グローバルショートカットの登録に失敗しました: {}",
                    errors.join(", ")
                ));
            }
        }
    }

    Ok(())
}
