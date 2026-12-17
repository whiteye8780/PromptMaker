import { buildUiDiagramSvgDataUrl } from "@/features/ui-glossary/uiDiagramSvg";

interface UiVisualThumbProps {
  visualKey: string;
  category: string;
  customImageUrl?: string | null;
  name: string;
}

export function UiVisualThumb({
  visualKey,
  category,
  customImageUrl,
  name,
}: UiVisualThumbProps) {
  const src = customImageUrl ?? buildUiDiagramSvgDataUrl(visualKey, category);

  return (
    <img
      src={src}
      alt={name}
      className="h-14 w-full rounded border bg-background object-contain"
    />
  );
}
