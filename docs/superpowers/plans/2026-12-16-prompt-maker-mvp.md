# PromptMaker MVP 実装計画

## 1. 概要と関連仕様
AI 問い合わせ時の誤 `Enter` 送信を防ぐ Windows 常駐ランチャーアプリ（Tauri v2 + React / TypeScript / Tailwind CSS / shadcn/ui）の MVP 実装計画。

- アーキテクチャ仕様:
  - [overview.md](file:///home/user/stacks/PromptMaker/specs/00_architecture/overview.md)
  - [0001-tech-stack.md](file:///home/user/stacks/PromptMaker/specs/00_architecture/adr/0001-tech-stack.md)
  - [ui-conventions.md](file:///home/user/stacks/PromptMaker/specs/00_architecture/ui-conventions.md)
- 機能仕様:
  - `tray-and-hotkey`: [spec.md](file:///home/user/stacks/PromptMaker/specs/features/tray-and-hotkey/spec.md) / [ui.md](file:///home/user/stacks/PromptMaker/specs/features/tray-and-hotkey/ui.md) / [schema.yaml](file:///home/user/stacks/PromptMaker/specs/features/tray-and-hotkey/schema.yaml)
  - `prompt-editor-paste`: [spec.md](file:///home/user/stacks/PromptMaker/specs/features/prompt-editor-paste/spec.md) / [ui.md](file:///home/user/stacks/PromptMaker/specs/features/prompt-editor-paste/ui.md) / [schema.yaml](file:///home/user/stacks/PromptMaker/specs/features/prompt-editor-paste/schema.yaml)

---

## 2. 作成・変更対象ファイル一覧

### Frontend (React + TypeScript + Tailwind CSS + shadcn/ui)
- `package.json`: React 18, TypeScript, Vite, Tailwind CSS, `@tauri-apps/api`, `lucide-react`, Vitest / Testing Library
- `tsconfig.json`, `vite.config.ts`, `tailwind.config.ts`, `postcss.config.js`, `index.html`
- `src/index.css`: Tailwind + shadcn/ui CSS トークン定義
- `src/components/ui/button.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/alert.tsx`: shadcn/ui 基本コンポーネント
- `src/features/prompt-editor/PromptEditor.tsx`:
  - `Enter` で改行 / `Ctrl+Enter` で確定 / `Esc` で非表示（下書き保持）
  - 最大 100,000 文字カウント、クリア・キャンセル・入力確定ボタン
  - 全 5 UI 状態（`Normal`, `Empty`, `Loading`, `Error`, `Boundary`）＋ショートカット競合バナー表示
- `src/features/prompt-editor/PromptEditor.test.tsx`: 5 UI 状態とキー操作のユニットテスト
- `src/App.tsx`, `src/main.tsx`: Tauri IPC 連携・ランチャー画面マウント

### Backend (Tauri v2 / Rust)
- `src-tauri/Cargo.toml`: `tauri` (v2, `tray-icon`), `tauri-plugin-global-shortcut`, `arboard` (または Win32 クリップボード), `windows` (`Win32_UI_WindowsAndMessaging`, `Win32_UI_Input_KeyboardAndMouse`), `serde`, `serde_json`
- `src-tauri/tauri.conf.json`: 初期非表示 (`visible: false`)、`680x360` 固定・`alwaysOnTop: true`・`center: true`・`resizable: false`
- `src-tauri/capabilities/default.json`: ウィンドウ表示/非表示・フォーカス制御権限
- `src-tauri/src/tray_hotkey.rs`:
  - システムトレイ生成（「開く」「終了」メニュー）
  - グローバルショートカット `Ctrl+Shift+Space` 登録（失敗時は `hotkey_registered: false` と `error_message` を保持しトレイは継続）
  - 表示直前のフォアグラウンドウィンドウハンドル (`HWND`) キャプチャと重複表示防止
- `src-tauri/src/paste_win32.rs`:
  - `#[cfg(target_os = "windows")]` 実装：クリップボード退避 → プロンプト設定 → ランチャー非表示 → `SetForegroundWindow` でフォーカス復帰 → 待機 → `SendInput` (`Ctrl+V`) → 待機 → 元クリップボード復元
  - 失敗時はプロンプトをクリップボードに残したままエラー返却
  - 非 Windows 環境向けスタブ（開発・テスト用）
- `src-tauri/src/lib.rs`, `src-tauri/src/main.rs`:
  - Tauri IPC コマンド公開：`get_hotkey_status`, `hide_launcher`, `paste_prompt`

### CI (Windows ビルド & テスト)
- `.github/workflows/build-windows.yml`: `windows-latest` 上で `npm ci && npm test && npm run build` および `cargo test` / `tauri build` を実行

---

## 3. 実装ステップ
1. **プロジェクト基盤・設定ファイルの作成**: `package.json`, Vite/Tailwind/TypeScript 設定、`src-tauri/` 基本構成を作成。
2. **Rust バックエンド実装 (`tray-and-hotkey` / `paste_win32`)**:
   - トレイ常駐・ショートカット登録・`HWND` 保持ロジックを実装。
   - クリップボード退避/復元付き自動ペーストシーケンスを実装。
3. **React + shadcn/ui フロントエンド実装 (`prompt-editor-paste`)**:
   - `PromptEditor.tsx` に 5 UI 状態とキー操作（`Enter` / `Ctrl+Enter` / `Esc`）を実装。
   - Tauri IPC 呼び出しとエラー時の下書き・クリップボード保持ハンドリングを接続。
4. **テスト・CI 整備と検証**:
   - UI コンポーネントテストと Rust ユニットテストを作成。
   - Windows ビルド用 GitHub Actions ワークフローを作成。

---

## 4. 検証方法（環境に関する注記）
- 現在の作業環境（Linux）には `node` / `npm` / `cargo` / `rustc` が未導入のため、ローカルでのビルド・実行は行えません。
- コード生成後、**Windows 実機** または **GitHub Actions (`windows-latest`)** 上で以下を実行して動作確認を行います：
  - `npm test`（UI 状態・キー操作テスト）
  - `cargo test --manifest-path src-tauri/Cargo.toml`（状態遷移・ロジックテスト）
  - `npm run tauri build`（Windows 実行バイナリ / インストーラ生成および実機での `Ctrl+Shift+Space` → `Ctrl+Enter` 貼付確認）
