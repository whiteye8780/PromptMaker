mod paste_win32;
mod tray_hotkey;

use std::sync::Mutex;
use tauri::{AppHandle, Manager, Runtime, State, WindowEvent};

use paste_win32::{execute_paste, PasteResult};
use tray_hotkey::{
    hide_launcher_window, setup_tray_and_hotkey, SharedAppState, TrayAndHotkeyState,
};

#[tauri::command]
fn get_hotkey_status(state: State<'_, SharedAppState>) -> TrayAndHotkeyState {
    state
        .0
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn hide_launcher<R: Runtime>(app: AppHandle<R>) {
    hide_launcher_window(&app);
}

#[tauri::command]
fn paste_prompt<R: Runtime>(app: AppHandle<R>, text: String) -> PasteResult {
    execute_paste(&app, &text)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(SharedAppState(Mutex::new(TrayAndHotkeyState::default())))
        .setup(|app| {
            setup_tray_and_hotkey(app.handle())?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                hide_launcher_window(window.app_handle());
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_hotkey_status,
            hide_launcher,
            paste_prompt
        ])
        .run(tauri::generate_context!())
        .expect("error while running PromptMaker");
}
