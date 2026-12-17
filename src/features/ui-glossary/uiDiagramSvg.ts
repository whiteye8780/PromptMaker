export function buildUiDiagramBody(key: string, category: string): string {
  if (key === "layout-modal" || key === "micro-modal") {
    return `
      <rect x="4" y="4" width="112" height="48" rx="4" fill="#e2e8f0" />
      <rect x="24" y="12" width="72" height="32" rx="4" fill="#ffffff" stroke="#3b82f6" stroke-width="1.5" />
      <rect x="30" y="18" width="38" height="5" rx="2" fill="#1e293b" />
      <rect x="30" y="27" width="60" height="4" rx="2" fill="#94a3b8" />
      <rect x="68" y="34" width="22" height="6" rx="2" fill="#3b82f6" />
    `;
  }
  if (key === "layout-sidebar" || key === "nav-side" || key === "layout-master") {
    return `
      <rect x="4" y="4" width="28" height="48" rx="3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />
      <rect x="8" y="10" width="20" height="4" rx="1" fill="#2563eb" />
      <rect x="8" y="18" width="18" height="4" rx="1" fill="#60a5fa" />
      <rect x="8" y="26" width="18" height="4" rx="1" fill="#60a5fa" />
      <rect x="36" y="4" width="80" height="48" rx="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" />
      <rect x="42" y="10" width="44" height="6" rx="2" fill="#334155" />
      <rect x="42" y="22" width="68" height="22" rx="2" fill="#e2e8f0" />
    `;
  }
  if (key === "layout-tabs" || key === "nav-tabs" || key === "micro-tab") {
    return `
      <rect x="6" y="8" width="32" height="10" rx="2" fill="#3b82f6" />
      <rect x="42" y="8" width="32" height="10" rx="2" fill="#e2e8f0" />
      <rect x="78" y="8" width="32" height="10" rx="2" fill="#e2e8f0" />
      <rect x="6" y="20" width="108" height="30" rx="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" />
      <rect x="12" y="27" width="60" height="5" rx="1" fill="#64748b" />
      <rect x="12" y="36" width="84" height="5" rx="1" fill="#94a3b8" />
    `;
  }
  if (key === "layout-accordion" || key === "micro-accordion") {
    return `
      <rect x="8" y="6" width="104" height="12" rx="2" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />
      <rect x="8" y="18" width="104" height="16" rx="2" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" />
      <rect x="8" y="38" width="104" height="12" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1" />
    `;
  }
  if (key === "nav-breadcrumb") {
    return `
      <rect x="8" y="22" width="24" height="10" rx="2" fill="#dbeafe" />
      <text x="36" y="30" font-size="10" fill="#64748b">&gt;</text>
      <rect x="46" y="22" width="24" height="10" rx="2" fill="#dbeafe" />
      <text x="74" y="30" font-size="10" fill="#64748b">&gt;</text>
      <rect x="84" y="22" width="28" height="10" rx="2" fill="#3b82f6" />
    `;
  }
  if (key === "layout-kanban") {
    return `
      <rect x="6" y="6" width="33" height="44" rx="3" fill="#f1f5f9" />
      <rect x="43" y="6" width="33" height="44" rx="3" fill="#f1f5f9" />
      <rect x="80" y="6" width="33" height="44" rx="3" fill="#f1f5f9" />
      <rect x="10" y="12" width="25" height="10" rx="2" fill="#3b82f6" />
      <rect x="10" y="26" width="25" height="10" rx="2" fill="#93c5fd" />
      <rect x="47" y="12" width="25" height="10" rx="2" fill="#60a5fa" />
      <rect x="84" y="12" width="25" height="10" rx="2" fill="#22c55e" />
    `;
  }
  if (key === "layout-grid" || key === "layout-bento" || key === "layout-masonry") {
    return `
      <rect x="8" y="6" width="48" height="20" rx="3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />
      <rect x="64" y="6" width="48" height="20" rx="3" fill="#e2e8f0" />
      <rect x="8" y="30" width="48" height="20" rx="3" fill="#e2e8f0" />
      <rect x="64" y="30" width="48" height="20" rx="3" fill="#dbeafe" stroke="#3b82f6" stroke-width="1" />
    `;
  }

  switch (category) {
    case "レイアウト":
      return `
        <rect x="10" y="6" width="100" height="12" rx="2" fill="#3b82f6" />
        <rect x="10" y="22" width="46" height="28" rx="2" fill="#dbeafe" />
        <rect x="64" y="22" width="46" height="28" rx="2" fill="#e2e8f0" />
      `;
    case "ナビゲーション":
      return `
        <rect x="6" y="6" width="108" height="12" rx="2" fill="#1e293b" />
        <rect x="12" y="10" width="18" height="4" rx="1" fill="#38bdf8" />
        <rect x="36" y="10" width="18" height="4" rx="1" fill="#cbd5e1" />
        <rect x="60" y="10" width="18" height="4" rx="1" fill="#cbd5e1" />
        <rect x="6" y="22" width="108" height="28" rx="2" fill="#f8fafc" stroke="#cbd5e1" />
      `;
    case "カード":
      return `
        <rect x="16" y="5" width="88" height="46" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" />
        <rect x="22" y="10" width="32" height="36" rx="2" fill="#dbeafe" />
        <rect x="60" y="12" width="36" height="6" rx="1" fill="#1e293b" />
        <rect x="60" y="22" width="32" height="4" rx="1" fill="#94a3b8" />
        <rect x="60" y="34" width="24" height="8" rx="2" fill="#3b82f6" />
      `;
    case "ボタン": {
      const rx = key.includes("pill") ? 12 : 4;
      const fill =
        key.includes("outline") || key.includes("text")
          ? "#ffffff"
          : key.includes("danger")
            ? "#ef4444"
            : "#3b82f6";
      const stroke = key.includes("outline") ? "#3b82f6" : "none";
      const labelFill =
        key.includes("outline") || key.includes("text") ? "#3b82f6" : "#ffffff";
      return `
        <rect x="24" y="16" width="72" height="24" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <rect x="40" y="26" width="40" height="4" rx="2" fill="${labelFill}" />
      `;
    }
    case "フォーム":
      return `
        <rect x="16" y="8" width="34" height="5" rx="1" fill="#334155" />
        <rect x="16" y="16" width="88" height="16" rx="3" fill="#ffffff" stroke="#3b82f6" stroke-width="1.5" />
        <rect x="22" y="22" width="46" height="4" rx="1" fill="#94a3b8" />
        <rect x="16" y="36" width="56" height="4" rx="1" fill="#ef4444" />
      `;
    case "状態表示":
      return `
        <rect x="12" y="12" width="96" height="32" rx="4" fill="#ecfdf5" stroke="#22c55e" stroke-width="1.5" />
        <circle cx="28" cy="28" r="8" fill="#22c55e" />
        <rect x="42" y="22" width="54" height="5" rx="2" fill="#166534" />
        <rect x="42" y="30" width="38" height="4" rx="2" fill="#86efac" />
      `;
    case "マイクロインタラクション":
      return `
        <rect x="34" y="18" width="52" height="20" rx="10" fill="#3b82f6" />
        <circle cx="74" cy="28" r="7" fill="#ffffff" />
        <path d="M22 28 L30 28 M90 28 L98 28" stroke="#93c5fd" stroke-width="2" stroke-linecap="round" />
      `;
    default:
      return `
        <rect x="14" y="6" width="92" height="44" rx="3" fill="#fef3c7" stroke="#f59e0b" stroke-dasharray="3 2" />
        <rect x="26" y="14" width="68" height="28" rx="2" fill="#dbeafe" stroke="#3b82f6" />
        <rect x="38" y="22" width="44" height="12" rx="2" fill="#ffffff" />
      `;
  }
}

export function buildUiDiagramSvgDataUrl(
  visualKey: string,
  category: string
): string {
  const body = buildUiDiagramBody(visualKey, category);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 56" width="240" height="112"><rect width="120" height="56" rx="4" fill="#ffffff"/>${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function renderUiGlossaryItemToPng(
  visualKey: string,
  category: string,
  label: string,
  customImageUrl?: string | null
): Promise<{ width: number; height: number; data_url: string } | null> {
  const width = 240;
  const height = 148;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const src = customImageUrl ?? buildUiDiagramSvgDataUrl(visualKey, category);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("UI図解の読み込みに失敗しました"));
    el.src = src;
  }).catch(() => null);

  if (!img) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);
  ctx.drawImage(img, 8, 8, width - 16, 104);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, width / 2, 130, width - 16);

  return {
    width,
    height,
    data_url: canvas.toDataURL("image/png"),
  };
}
