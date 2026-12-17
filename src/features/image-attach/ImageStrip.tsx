import { X } from "lucide-react";
import { useI18n } from "@/i18n/LocaleContext";

export const MAX_ATTACHED_IMAGES = 4;

export interface AttachedImage {
  id: string;
  width: number;
  height: number;
  data_url: string;
  byte_size: number;
}

export interface ImageActionResult {
  image: AttachedImage | null;
  error_message: string | null;
}

export interface ImageStripProps {
  images: AttachedImage[];
  disabled: boolean;
  onRemove: (id: string) => void;
  onEdit?: (image: AttachedImage) => void;
}

export function ImageStrip({
  images,
  disabled,
  onRemove,
  onEdit,
}: ImageStripProps) {
  const { t } = useI18n();
  if (images.length === 0) {
    return null;
  }

  return (
    <div
      className="flex items-center gap-2 overflow-x-auto py-0.5"
      data-testid="image-strip"
    >
      {images.map((img) => (
        <div
          key={img.id}
          className="relative flex shrink-0 items-center gap-1.5 rounded-md border bg-secondary/40 p-1 pr-6"
        >
          <button
            type="button"
            disabled={disabled}
            aria-label={`画像を編集 ${img.width}x${img.height}`}
            title="クリックして画像を編集（線・枠・テキスト・モザイク）"
            onClick={() => onEdit?.(img)}
            className="flex items-center gap-1.5 text-left disabled:opacity-50"
          >
            <img
              src={img.data_url}
              alt={`添付画像 ${img.width}x${img.height}`}
              className="h-10 w-10 rounded object-cover"
            />
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {img.width}×{img.height}
            </span>
          </button>
          <button
            type="button"
            disabled={disabled}
            aria-label={t("removeImageAria")}
            onClick={() => onRemove(img.id)}
            className="absolute right-1 top-1 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-50"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
