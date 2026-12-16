use serde::Serialize;
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, Runtime,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

pub const DEFAULT_SHORTCUT_LABEL: &str = "Ctrl+Shift+Space";

#[derive(Debug, Clone, Serialize)]
pub struct TrayAndHotkeyState {
    pub shortcut: String,
    pub is_window_visible: bool,
    pub previous_window_handle: Option<isize>,
    pub hotkey_registered: bool,
    pub error_message: Option<String>,
}

impl Default for TrayAndHotkeyState {
    fn default() -> Self {
        Self {
            shortcut: DEFAULT_SHORTCUT_LABEL.to_string(),
            is_window_visible: false,
            previous_window_handle: None,
            hotkey_registered: false,
            error_message: None,
        }
    }
}

pub struct SharedAppState(pub Mutex<TrayAndHotkeyState>);

#[cfg(target_os = "windows")]
fn capture_foreground_hwnd() -> Option<isize> {
    use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.0.is_null() {
        None
    } else {
        Some(hwnd.0 as isize)
    }
}

#[cfg(not(target_os = "windows"))]
fn capture_foreground_hwnd() -> Option<isize> {
    None
}

pub fn show_launcher<R: Runtime>(app: &AppHandle<R>, capture_previous: bool) {
    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            if capture_previous && !guard.is_window_visible {
                guard.previous_window_handle = capture_foreground_hwnd();
            } else if !capture_previous && !guard.is_window_visible {
                guard.previous_window_handle = None;
            }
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
        .tooltip("PromptMaker (Ctrl+Shift+Space)")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_launcher(app, false),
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

    let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
    let reg_result = app
        .global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                show_launcher(app, true);
            }
        });

    if let Some(shared) = app.try_state::<SharedAppState>() {
        if let Ok(mut guard) = shared.0.lock() {
            match reg_result {
                Ok(()) => {
                    guard.hotkey_registered = true;
                    guard.error_message = None;
                }
                Err(err) => {
                    guard.hotkey_registered = false;
                    guard.error_message = Some(format!(
                        "グローバルショートカット ({}) の登録に失敗しました: {}",
                        DEFAULT_SHORTCUT_LABEL, err
                    ));
                }
            }
        }
    }

    Ok(())
}
