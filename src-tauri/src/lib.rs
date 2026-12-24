mod history;
mod image_attach;
mod paste_win32;
mod settings;
mod templates;
mod tray_hotkey;
mod ui_glossary;

use std::sync::Mutex;
use tauri::{AppHandle, Manager, Runtime, State, WindowEvent};

use history::{clear_history, delete_history_item, get_history_store, PromptHistoryStore};
use image_attach::{capture_screenshot, paste_image_from_clipboard, ImageActionResult};
use paste_win32::{stage_prompt, PasteResult};
use settings::{load_app_settings, save_and_apply_settings, AppSettings};
use templates::{
    delete_prompt_template_cmd, get_templates_store, upsert_prompt_template_cmd,
    PromptTemplateStore,
};
use tray_hotkey::{
    hide_launcher_window, setup_tray_and_hotkey, SharedAppState, TrayAndHotkeyState,
};
use ui_glossary::{
    delete_custom_glossary_cmd, get_custom_glossary_cmd, upsert_custom_glossary_cmd,
    CustomUiGlossaryStore,
};

#[tauri::command]
fn get_hotkey_status(state: State<'_, SharedAppState>) -> TrayAndHotkeyState {
    state.0.lock().map(|g| g.clone()).unwrap_or_default()
}

#[tauri::command]
fn hide_launcher<R: Runtime>(app: AppHandle<R>) {
    hide_launcher_window(&app);
}

#[tauri::command]
fn paste_prompt<R: Runtime>(
    app: AppHandle<R>,
    text: String,
    images: Option<Vec<String>>,
) -> PasteResult {
    stage_prompt(&app, &text, images.unwrap_or_default())
}

#[tauri::command]
fn paste_clipboard_image() -> ImageActionResult {
    paste_image_from_clipboard()
}

#[tauri::command]
async fn capture_screenshot_image<R: Runtime>(app: AppHandle<R>) -> ImageActionResult {
    tauri::async_runtime::spawn_blocking(move || capture_screenshot(&app))
        .await
        .unwrap_or_else(|err| ImageActionResult {
            image: None,
            error_message: Some(format!("キャプチャ処理が中断されました: {}", err)),
        })
}

#[tauri::command]
fn get_custom_ui_glossary<R: Runtime>(app: AppHandle<R>) -> CustomUiGlossaryStore {
    get_custom_glossary_cmd(&app)
}

#[tauri::command]
fn upsert_custom_ui_glossary<R: Runtime>(
    app: AppHandle<R>,
    id: Option<String>,
    category: String,
    name: String,
    description: String,
    custom_image_url: Option<String>,
) -> CustomUiGlossaryStore {
    upsert_custom_glossary_cmd(&app, id, category, name, description, custom_image_url)
}

#[tauri::command]
fn delete_custom_ui_glossary<R: Runtime>(app: AppHandle<R>, id: String) -> CustomUiGlossaryStore {
    delete_custom_glossary_cmd(&app, &id)
}

#[tauri::command]
fn get_prompt_history<R: Runtime>(app: AppHandle<R>) -> PromptHistoryStore {
    get_history_store(&app)
}

#[tauri::command]
fn delete_prompt_history_item<R: Runtime>(app: AppHandle<R>, id: String) -> PromptHistoryStore {
    delete_history_item(&app, &id)
}

#[tauri::command]
fn clear_prompt_history<R: Runtime>(app: AppHandle<R>) -> PromptHistoryStore {
    clear_history(&app)
}

#[tauri::command]
fn get_prompt_templates<R: Runtime>(app: AppHandle<R>) -> PromptTemplateStore {
    get_templates_store(&app)
}

#[tauri::command]
fn upsert_prompt_template<R: Runtime>(
    app: AppHandle<R>,
    id: Option<String>,
    title: String,
    content: String,
) -> PromptTemplateStore {
    upsert_prompt_template_cmd(&app, id, title, content)
}

#[tauri::command]
fn delete_prompt_template<R: Runtime>(app: AppHandle<R>, id: String) -> PromptTemplateStore {
    delete_prompt_template_cmd(&app, &id)
}

#[tauri::command]
fn get_app_settings<R: Runtime>(app: AppHandle<R>) -> AppSettings {
    load_app_settings(&app)
}

#[tauri::command]
fn save_app_settings<R: Runtime>(app: AppHandle<R>, settings: AppSettings) -> AppSettings {
    save_and_apply_settings(&app, settings)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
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
            paste_prompt,
            get_prompt_history,
            delete_prompt_history_item,
            clear_prompt_history,
            get_prompt_templates,
            upsert_prompt_template,
            delete_prompt_template,
            get_app_settings,
            save_app_settings,
            paste_clipboard_image,
            capture_screenshot_image,
            get_custom_ui_glossary,
            upsert_custom_ui_glossary,
            delete_custom_ui_glossary
        ])
        .run(tauri::generate_context!())
        .expect("error while running PromptMaker");
}
