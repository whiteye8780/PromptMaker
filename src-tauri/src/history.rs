use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, Runtime};

pub const DEFAULT_MAX_HISTORY_ITEMS: usize = 20;
pub const MIN_HISTORY_ITEMS: usize = 1;
pub const MAX_HISTORY_ITEMS: usize = 500;
const PREVIEW_MAX_CHARS: usize = 120;

static NEXT_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PromptHistoryItem {
    pub id: String,
    pub text: String,
    pub preview: String,
    pub created_at_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PromptHistoryStore {
    pub max_items: usize,
    pub items: Vec<PromptHistoryItem>,
    #[serde(default)]
    pub error_message: Option<String>,
}

impl Default for PromptHistoryStore {
    fn default() -> Self {
        Self {
            max_items: DEFAULT_MAX_HISTORY_ITEMS,
            items: Vec::new(),
            error_message: None,
        }
    }
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn build_preview(text: &str) -> String {
    let normalized: String = text
        .chars()
        .map(|c| if c == '\n' || c == '\r' { ' ' } else { c })
        .collect();
    let trimmed = normalized.trim();
    let mut chars = trimmed.chars();
    let head: String = chars.by_ref().take(PREVIEW_MAX_CHARS).collect();
    if chars.next().is_some() {
        format!("{}...", head)
    } else {
        head
    }
}

pub fn clamp_max_items(max_items: usize) -> usize {
    max_items.clamp(MIN_HISTORY_ITEMS, MAX_HISTORY_ITEMS)
}

pub fn load_store_from_path(path: &Path) -> PromptHistoryStore {
    if !path.exists() {
        return PromptHistoryStore::default();
    }
    match fs::read_to_string(path) {
        Ok(content) => match serde_json::from_str::<PromptHistoryStore>(&content) {
            Ok(mut store) => {
                store.max_items = clamp_max_items(store.max_items);
                store.items.truncate(store.max_items);
                store.error_message = None;
                store
            }
            Err(err) => PromptHistoryStore {
                error_message: Some(format!("履歴ファイルの読み込みに失敗しました: {}", err)),
                ..Default::default()
            },
        },
        Err(err) => PromptHistoryStore {
            error_message: Some(format!("履歴ファイルを開けませんでした: {}", err)),
            ..Default::default()
        },
    }
}

pub fn save_store_to_path(path: &Path, store: &PromptHistoryStore) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("履歴フォルダの作成に失敗しました: {}", err))?;
    }
    let to_save = PromptHistoryStore {
        max_items: clamp_max_items(store.max_items),
        items: store.items.clone(),
        error_message: None,
    };
    let json = serde_json::to_string_pretty(&to_save)
        .map_err(|err| format!("履歴データのシリアライズに失敗しました: {}", err))?;
    fs::write(path, json).map_err(|err| format!("履歴ファイルの保存に失敗しました: {}", err))
}

pub fn push_history_item(store: &mut PromptHistoryStore, text: &str) {
    let ts = now_millis();
    let seq = NEXT_SEQ.fetch_add(1, Ordering::Relaxed);
    let item = PromptHistoryItem {
        id: format!("{}-{}", ts, seq),
        text: text.to_string(),
        preview: build_preview(text),
        created_at_ms: ts,
    };

    // Deduplicate identical text if it already exists, moving newest to the top
    store.items.retain(|existing| existing.text != text);
    store.items.insert(0, item);
    let limit = clamp_max_items(store.max_items);
    store.items.truncate(limit);
}

pub fn delete_history_item_in_store(store: &mut PromptHistoryStore, id: &str) {
    store.items.retain(|item| item.id != id);
}

pub fn clear_history_in_store(store: &mut PromptHistoryStore) {
    store.items.clear();
}

fn resolve_history_path<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("アプリデータディレクトリの取得に失敗しました: {}", err))?;
    Ok(dir.join("history.json"))
}

pub fn record_prompt_to_history<R: Runtime>(app: &AppHandle<R>, text: &str) {
    let Ok(path) = resolve_history_path(app) else {
        return;
    };
    let mut store = load_store_from_path(&path);
    push_history_item(&mut store, text);
    let _ = save_store_to_path(&path, &store);
}

pub fn get_history_store<R: Runtime>(app: &AppHandle<R>) -> PromptHistoryStore {
    match resolve_history_path(app) {
        Ok(path) => load_store_from_path(&path),
        Err(err) => PromptHistoryStore {
            error_message: Some(err),
            ..Default::default()
        },
    }
}

pub fn delete_history_item<R: Runtime>(app: &AppHandle<R>, id: &str) -> PromptHistoryStore {
    let path = match resolve_history_path(app) {
        Ok(p) => p,
        Err(err) => {
            return PromptHistoryStore {
                error_message: Some(err),
                ..Default::default()
            };
        }
    };
    let mut store = load_store_from_path(&path);
    if store.error_message.is_some() {
        return store;
    }
    delete_history_item_in_store(&mut store, id);
    if let Err(err) = save_store_to_path(&path, &store) {
        store.error_message = Some(err);
    }
    store
}

pub fn clear_history<R: Runtime>(app: &AppHandle<R>) -> PromptHistoryStore {
    let path = match resolve_history_path(app) {
        Ok(p) => p,
        Err(err) => {
            return PromptHistoryStore {
                error_message: Some(err),
                ..Default::default()
            };
        }
    };
    let mut store = load_store_from_path(&path);
    clear_history_in_store(&mut store);
    if let Err(err) = save_store_to_path(&path, &store) {
        store.error_message = Some(err);
    } else {
        store.error_message = None;
    }
    store
}

pub fn update_history_max_items<R: Runtime>(
    app: &AppHandle<R>,
    max_items: usize,
) -> Result<(), String> {
    let path = resolve_history_path(app)?;
    let mut store = load_store_from_path(&path);
    store.max_items = clamp_max_items(max_items);
    store.items.truncate(store.max_items);
    save_store_to_path(&path, &store)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_history_file(name: &str) -> PathBuf {
        let seq = NEXT_SEQ.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!("promptmaker_test_{}_{}.json", name, seq))
    }

    #[test]
    fn push_evicts_oldest_when_exceeding_max_items() {
        let mut store = PromptHistoryStore {
            max_items: 3,
            ..Default::default()
        };
        push_history_item(&mut store, "first");
        push_history_item(&mut store, "second");
        push_history_item(&mut store, "third");
        push_history_item(&mut store, "fourth");

        assert_eq!(store.items.len(), 3);
        assert_eq!(store.items[0].text, "fourth");
        assert_eq!(store.items[2].text, "second");
    }

    #[test]
    fn save_and_load_persists_across_restarts() {
        let path = temp_history_file("persist");
        let mut store = PromptHistoryStore::default();
        push_history_item(&mut store, "Line 1\nLine 2");

        save_store_to_path(&path, &store).expect("save should succeed");
        let loaded = load_store_from_path(&path);

        assert_eq!(loaded.error_message, None);
        assert_eq!(loaded.items.len(), 1);
        assert_eq!(loaded.items[0].text, "Line 1\nLine 2");
        assert_eq!(loaded.items[0].preview, "Line 1 Line 2");

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn delete_and_clear_update_store() {
        let mut store = PromptHistoryStore::default();
        push_history_item(&mut store, "alpha");
        push_history_item(&mut store, "beta");
        let alpha_id = store.items[1].id.clone();

        delete_history_item_in_store(&mut store, &alpha_id);
        assert_eq!(store.items.len(), 1);
        assert_eq!(store.items[0].text, "beta");

        clear_history_in_store(&mut store);
        assert!(store.items.is_empty());
    }

    #[test]
    fn corrupted_file_surfaces_error_without_panicking() {
        let path = temp_history_file("corrupt");
        fs::write(&path, "{invalid json").expect("write corrupt fixture");

        let loaded = load_store_from_path(&path);
        assert!(loaded.error_message.is_some());
        assert!(loaded.items.is_empty());

        let _ = fs::remove_file(&path);
    }
}
