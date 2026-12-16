use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, Runtime};

pub const MAX_TEMPLATE_TITLE_CHARS: usize = 80;
pub const MAX_TEMPLATE_CONTENT_CHARS: usize = 20_000;

static NEXT_TEMPLATE_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct PromptTemplate {
    pub id: String,
    pub title: String,
    pub content: String,
    pub updated_at_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct PromptTemplateStore {
    pub items: Vec<PromptTemplate>,
    #[serde(default)]
    pub error_message: Option<String>,
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn next_id() -> String {
    let ts = now_millis();
    let seq = NEXT_TEMPLATE_SEQ.fetch_add(1, Ordering::Relaxed);
    format!("tpl-{}-{}", ts, seq)
}

pub fn default_preset_templates() -> Vec<PromptTemplate> {
    let ts = now_millis();
    vec![
        PromptTemplate {
            id: "preset-code-review".to_string(),
            title: "コードレビュー".to_string(),
            content: "以下の{{language}}コードをレビューし、バグ・設計上の改善点・可読性の観点から簡潔に指摘してください。\n\n```{{language}}\n{{code}}\n```".to_string(),
            updated_at_ms: ts,
        },
        PromptTemplate {
            id: "preset-error-debug".to_string(),
            title: "エラー調査".to_string(),
            content: "次のエラーが発生しています。考えられる原因と具体的な修正手順を教えてください。\n\n環境: {{environment}}\nエラー内容:\n```\n{{error_log}}\n```".to_string(),
            updated_at_ms: ts,
        },
        PromptTemplate {
            id: "preset-summarize".to_string(),
            title: "文章要約".to_string(),
            content: "以下の文章の要点を3つの箇条書きで分かりやすく要約してください。\n\n{{text}}".to_string(),
            updated_at_ms: ts,
        },
    ]
}

pub fn validate_template_input(title: &str, content: &str) -> Result<(), String> {
    let trimmed_title = title.trim();
    if trimmed_title.is_empty() {
        return Err("テンプレートのタイトルを入力してください。".to_string());
    }
    if trimmed_title.chars().count() > MAX_TEMPLATE_TITLE_CHARS {
        return Err(format!(
            "タイトルは{}文字以内で入力してください。",
            MAX_TEMPLATE_TITLE_CHARS
        ));
    }
    if content.trim().is_empty() {
        return Err("テンプレートの本文を入力してください。".to_string());
    }
    if content.chars().count() > MAX_TEMPLATE_CONTENT_CHARS {
        return Err(format!(
            "本文は{}文字以内で入力してください。",
            MAX_TEMPLATE_CONTENT_CHARS
        ));
    }
    Ok(())
}

pub fn load_templates_from_path(path: &Path) -> PromptTemplateStore {
    if !path.exists() {
        let store = PromptTemplateStore {
            items: default_preset_templates(),
            error_message: None,
        };
        let _ = save_templates_to_path(path, &store);
        return store;
    }

    match fs::read_to_string(path) {
        Ok(content) => match serde_json::from_str::<PromptTemplateStore>(&content) {
            Ok(mut store) => {
                store.error_message = None;
                store
            }
            Err(err) => PromptTemplateStore {
                items: Vec::new(),
                error_message: Some(format!(
                    "テンプレートファイルの読み込みに失敗しました: {}",
                    err
                )),
            },
        },
        Err(err) => PromptTemplateStore {
            items: Vec::new(),
            error_message: Some(format!("テンプレートファイルを開けませんでした: {}", err)),
        },
    }
}

pub fn save_templates_to_path(path: &Path, store: &PromptTemplateStore) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|err| format!("テンプレートフォルダの作成に失敗しました: {}", err))?;
    }
    let to_save = PromptTemplateStore {
        items: store.items.clone(),
        error_message: None,
    };
    let json = serde_json::to_string_pretty(&to_save)
        .map_err(|err| format!("テンプレートデータのシリアライズに失敗しました: {}", err))?;
    fs::write(path, json)
        .map_err(|err| format!("テンプレートファイルの保存に失敗しました: {}", err))
}

pub fn upsert_template_in_store(
    store: &mut PromptTemplateStore,
    id: Option<String>,
    title: &str,
    content: &str,
) -> Result<(), String> {
    validate_template_input(title, content)?;
    let ts = now_millis();
    let trimmed_title = title.trim().to_string();

    if let Some(target_id) = id {
        if let Some(existing) = store.items.iter_mut().find(|item| item.id == target_id) {
            existing.title = trimmed_title;
            existing.content = content.to_string();
            existing.updated_at_ms = ts;
            return Ok(());
        }
    }

    store.items.insert(
        0,
        PromptTemplate {
            id: next_id(),
            title: trimmed_title,
            content: content.to_string(),
            updated_at_ms: ts,
        },
    );
    Ok(())
}

pub fn delete_template_in_store(store: &mut PromptTemplateStore, id: &str) {
    store.items.retain(|item| item.id != id);
}

fn resolve_templates_path<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("アプリデータディレクトリの取得に失敗しました: {}", err))?;
    Ok(dir.join("templates.json"))
}

pub fn get_templates_store<R: Runtime>(app: &AppHandle<R>) -> PromptTemplateStore {
    match resolve_templates_path(app) {
        Ok(path) => load_templates_from_path(&path),
        Err(err) => PromptTemplateStore {
            items: Vec::new(),
            error_message: Some(err),
        },
    }
}

pub fn upsert_prompt_template_cmd<R: Runtime>(
    app: &AppHandle<R>,
    id: Option<String>,
    title: String,
    content: String,
) -> PromptTemplateStore {
    let path = match resolve_templates_path(app) {
        Ok(p) => p,
        Err(err) => {
            return PromptTemplateStore {
                items: Vec::new(),
                error_message: Some(err),
            };
        }
    };

    let mut store = load_templates_from_path(&path);
    if store.error_message.is_some() {
        return store;
    }
    if let Err(err) = upsert_template_in_store(&mut store, id, &title, &content) {
        store.error_message = Some(err);
        return store;
    }
    if let Err(err) = save_templates_to_path(&path, &store) {
        store.error_message = Some(err);
    }
    store
}

pub fn delete_prompt_template_cmd<R: Runtime>(app: &AppHandle<R>, id: &str) -> PromptTemplateStore {
    let path = match resolve_templates_path(app) {
        Ok(p) => p,
        Err(err) => {
            return PromptTemplateStore {
                items: Vec::new(),
                error_message: Some(err),
            };
        }
    };

    let mut store = load_templates_from_path(&path);
    if store.error_message.is_some() {
        return store;
    }
    delete_template_in_store(&mut store, id);
    if let Err(err) = save_templates_to_path(&path, &store) {
        store.error_message = Some(err);
    }
    store
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_templates_file(name: &str) -> PathBuf {
        let seq = NEXT_TEMPLATE_SEQ.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!("promptmaker_tpl_test_{}_{}.json", name, seq))
    }

    #[test]
    fn initializes_three_presets_when_file_missing() {
        let path = temp_templates_file("presets");
        let _ = fs::remove_file(&path);

        let store = load_templates_from_path(&path);
        assert_eq!(store.error_message, None);
        assert_eq!(store.items.len(), 3);
        assert!(path.exists());

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn validates_title_and_content_constraints() {
        assert!(validate_template_input("  ", "body").is_err());
        assert!(validate_template_input(&"a".repeat(81), "body").is_err());
        assert!(validate_template_input("title", "   ").is_err());
        assert!(validate_template_input("title", &"a".repeat(20_001)).is_err());
        assert!(validate_template_input("title", "body").is_ok());
    }

    #[test]
    fn upsert_and_delete_work_correctly() {
        let mut store = PromptTemplateStore::default();
        upsert_template_in_store(&mut store, None, "First", "Hello {{name}}")
            .expect("create should succeed");
        assert_eq!(store.items.len(), 1);
        let created_id = store.items[0].id.clone();

        upsert_template_in_store(
            &mut store,
            Some(created_id.clone()),
            "Updated",
            "Hi {{name}}",
        )
        .expect("update should succeed");
        assert_eq!(store.items.len(), 1);
        assert_eq!(store.items[0].title, "Updated");

        delete_template_in_store(&mut store, &created_id);
        assert!(store.items.is_empty());
    }

    #[test]
    fn corrupted_file_returns_error_message() {
        let path = temp_templates_file("corrupt");
        fs::write(&path, "not-json").expect("write corrupt file");

        let store = load_templates_from_path(&path);
        assert!(store.error_message.is_some());
        assert!(store.items.is_empty());

        let _ = fs::remove_file(&path);
    }
}
