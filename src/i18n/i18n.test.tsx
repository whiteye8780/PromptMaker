import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  SettingsPanel,
} from "@/features/app-settings/SettingsPanel";
import { UiGlossaryPicker } from "@/features/ui-glossary/UiGlossaryPicker";
import { LocaleProvider } from "@/i18n/LocaleContext";
import { resolveLocale } from "@/i18n/translations";

describe("i18n locale resolution and rendering", () => {
  it("resolves auto preference from OS language and falls back to en for unsupported locales", () => {
    expect(resolveLocale("auto", "ja-JP")).toBe("ja");
    expect(resolveLocale("auto", "zh-CN")).toBe("zh");
    expect(resolveLocale("auto", "en-US")).toBe("en");
    expect(resolveLocale("fr", "en-US")).toBe("en");
    expect(resolveLocale("ja", "en-US")).toBe("ja");
    expect(resolveLocale("zh", "ja-JP")).toBe("zh");
  });

  it("renders SettingsPanel and UiGlossaryPicker in English when preference is en", () => {
    render(
      <LocaleProvider preference="en">
        <SettingsPanel
          initialSettings={{ ...DEFAULT_APP_SETTINGS, language: "en" }}
          saving={false}
          errorMessage={null}
          onSave={vi.fn(async () => true)}
          onClose={vi.fn()}
        />
        <UiGlossaryPicker
          customItems={[]}
          loading={false}
          errorMessage={null}
          mode="insert"
          onSelect={vi.fn()}
          onSaveCustom={vi.fn(async () => true)}
          onDeleteCustom={vi.fn()}
          onClose={vi.fn()}
        />
      </LocaleProvider>
    );

    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Reset Defaults")).toBeInTheDocument();
    expect(screen.getByText("Modal Dialog")).toBeInTheDocument();
  });

  it("renders SettingsPanel and UiGlossaryPicker in Simplified Chinese when preference is zh", () => {
    render(
      <LocaleProvider preference="zh">
        <SettingsPanel
          initialSettings={{ ...DEFAULT_APP_SETTINGS, language: "zh" }}
          saving={false}
          errorMessage={null}
          onSave={vi.fn(async () => true)}
          onClose={vi.fn()}
        />
        <UiGlossaryPicker
          customItems={[]}
          loading={false}
          errorMessage={null}
          mode="insert"
          onSelect={vi.fn()}
          onSaveCustom={vi.fn(async () => true)}
          onDeleteCustom={vi.fn()}
          onClose={vi.fn()}
        />
      </LocaleProvider>
    );

    expect(screen.getByText("设置")).toBeInTheDocument();
    expect(screen.getByText("恢复默认")).toBeInTheDocument();
    expect(screen.getByText("模态弹窗")).toBeInTheDocument();
  });
});
