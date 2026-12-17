use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, Runtime};

pub const MAX_UI_NAME_CHARS: usize = 60;
pub const MAX_UI_DESC_CHARS: usize = 200;

static NEXT_UI_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CustomUiGlossaryItem {
    pub id: String,
    pub category: String,
    pub name: String,
    pub description: String,
    pub visual_key: String,
    pub custom_image_url: Option<String>,
    pub is_custom: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct CustomUiGlossaryStore {
    pub items: Vec<CustomUiGlossaryItem>,
    #[serde(default)]
    pub error_message: Option<String>,
}

fn next_ui_id() -> String {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let seq = NEXT_UI_SEQ.fetch_add(1, Ordering::Relaxed);
    format!("ui-custom-{}-{}", ts, seq)
}

pub fn validate_custom_ui_input(name: &str, description: &str) -> Result<(), String> {
    let trimmed_name = name.trim();
    if trimmed_name.is_empty() {
        return Err("UI名を入力してください。".to_string());
    }
    if trimmed_name.chars().count() > MAX_UI_NAME_CHARS {
        return Err(format!(
            "UI名は{}文字以内で入力してください。",
            MAX_UI_NAME_CHARS
        ));
    }
    if description.trim().chars().count() > MAX_UI_DESC_CHARS {
        return Err(format!(
            "説明は{}文字以内で入力してください。",
            MAX_UI_DESC_CHARS
        ));
    }
    Ok(())
}

pub fn load_custom_glossary_from_path(path: &Path) -> CustomUiGlossaryStore {
    if !path.exists() {
        return CustomUiGlossaryStore::default();
    }
    match fs::read_to_string(path) {
        Ok(content) => match serde_json::from_str::<CustomUiGlossaryStore>(&content) {
            Ok(mut store) => {
                store.error_message = None;
                store
            }
            Err(err) => CustomUiGlossaryStore {
                items: Vec::new(),
                error_message: Some(format!("独自UI辞典の読み込みに失敗しました: {}", err)),
            },
        },
        Err(err) => CustomUiGlossaryStore {
            items: Vec::new(),
            error_message: Some(format!("独自UI辞典ファイルを開けませんでした: {}", err)),
        },
    }
}

pub fn save_custom_glossary_to_path(
    path: &Path,
    store: &CustomUiGlossaryStore,
) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("独自UI辞典フォルダの作成に失敗しました: {}", err))?;
    }
    let to_save = CustomUiGlossaryStore {
        items: store.items.clone(),
        error_message: None,
    };
    let json = serde_json::to_string_pretty(&to_save)
        .map_err(|err| format!("独自UI辞典のシリアライズに失敗しました: {}", err))?;
    fs::write(path, json).map_err(|err| format!("独自UI辞典の保存に失敗しました: {}", err))
}

pub fn upsert_custom_ui_in_store(
    store: &mut CustomUiGlossaryStore,
    id: Option<String>,
    category: &str,
    name: &str,
    description: &str,
    custom_image_url: Option<String>,
) -> Result<(), String> {
    validate_custom_ui_input(name, description)?;
    let trimmed_name = name.trim().to_string();
    let trimmed_desc = description.trim().to_string();

    if let Some(target_id) = id {
        if let Some(existing) = store.items.iter_mut().find(|item| item.id == target_id) {
            existing.category = category.to_string();
            existing.name = trimmed_name;
            existing.description = trimmed_desc;
            existing.custom_image_url = custom_image_url;
            return Ok(());
        }
    }

    store.items.insert(
        0,
        CustomUiGlossaryItem {
            id: next_ui_id(),
            category: category.to_string(),
            name: trimmed_name,
            description: trimmed_desc,
            visual_key: "custom".to_string(),
            custom_image_url,
            is_custom: true,
        },
    );
    Ok(())
}

pub fn delete_custom_ui_in_store(store: &mut CustomUiGlossaryStore, id: &str) {
    store.items.retain(|item| item.id != id);
}

fn resolve_glossary_path<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("アプリデータディレクトリの取得に失敗しました: {}", err))?;
    Ok(dir.join("ui_glossary.json"))
}

pub fn get_custom_glossary_cmd<R: Runtime>(app: &AppHandle<R>) -> CustomUiGlossaryStore {
    match resolve_glossary_path(app) {
        Ok(path) => load_custom_glossary_from_path(&path),
        Err(err) => CustomUiGlossaryStore {
            items: Vec::new(),
            error_message: Some(err),
        },
    }
}

pub fn upsert_custom_glossary_cmd<R: Runtime>(
    app: &AppHandle<R>,
    id: Option<String>,
    category: String,
    name: String,
    description: String,
    custom_image_url: Option<String>,
) -> CustomUiGlossaryStore {
    let path = match resolve_glossary_path(app) {
        Ok(p) => p,
        Err(err) => {
            return CustomUiGlossaryStore {
                items: Vec::new(),
                error_message: Some(err),
            };
        }
    };

    let mut store = load_custom_glossary_from_path(&path);
    if store.error_message.is_some() {
        return store;
    }
    if let Err(err) = upsert_custom_ui_in_store(
        &mut store,
        id,
        &category,
        &name,
        &description,
        custom_image_url,
    ) {
        store.error_message = Some(err);
        return store;
    }
    if let Err(err) = save_custom_glossary_to_path(&path, &store) {
        store.error_message = Some(err);
    }
    store
}

pub fn delete_custom_glossary_cmd<R: Runtime>(
    app: &AppHandle<R>,
    id: &str,
) -> CustomUiGlossaryStore {
    let path = match resolve_glossary_path(app) {
        Ok(p) => p,
        Err(err) => {
            return CustomUiGlossaryStore {
                items: Vec::new(),
                error_message: Some(err),
            };
        }
    };

    let mut store = load_custom_glossary_from_path(&path);
    if store.error_message.is_some() {
        return store;
    }
    delete_custom_ui_in_store(&mut store, id);
    if let Err(err) = save_custom_glossary_to_path(&path, &store) {
        store.error_message = Some(err);
    }
    store
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_glossary_file(name: &str) -> PathBuf {
        let seq = NEXT_UI_SEQ.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!("promptmaker_ui_test_{}_{}.json", name, seq))
    }

    #[test]
    fn validates_name_and_description_limits() {
        assert!(validate_custom_ui_input("   ", "desc").is_err());
        assert!(validate_custom_ui_input(&"あ".repeat(61), "desc").is_err());
        assert!(validate_custom_ui_input("モーダル", &"あ".repeat(201)).is_err());
        assert!(validate_custom_ui_input("独自カード", "説明").is_ok());
    }

    #[test]
    fn upserts_deletes_and_persists_custom_items() {
        let path = temp_glossary_file("persist");
        let mut store = CustomUiGlossaryStore::default();

        upsert_custom_ui_in_store(
            &mut store,
            None,
            "ボタン",
            "カスタムボタン",
            "独自の強調ボタン",
            None,
        )
        .expect("upsert should succeed");
        assert_eq!(store.items.len(), 1);
        let id = store.items[0].id.clone();

        save_custom_glossary_to_path(&path, &store).expect("save should succeed");
        let mut loaded = load_custom_glossary_from_path(&path);
        assert_eq!(loaded.items.len(), 1);
        assert_eq!(loaded.items[0].name, "カスタムボタン");

        delete_custom_ui_in_store(&mut loaded, &id);
        assert!(loaded.items.is_empty());

        let _ = fs::remove_file(&path);
    }
}
