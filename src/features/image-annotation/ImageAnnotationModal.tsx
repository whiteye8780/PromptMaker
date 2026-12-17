import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Grid2x2,
  Minus,
  Square,
  Type,
  Undo2,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  AnnotationShape,
  AnnotationTool,
  clampCoordinate,
  isZeroSizeDrag,
  renderAnnotationsOnCanvas,
  snapPointTo45Degrees,
} from "@/features/image-annotation/annotationRenderer";
import { AttachedImage } from "@/features/image-attach/ImageStrip";
import { cn } from "@/lib/utils";

const PRESET_COLORS = [
  { label: "赤", value: "#ef4444" },
  { label: "黄", value: "#eab308" },
  { label: "青", value: "#3b82f6" },
  { label: "緑", value: "#22c55e" },
  { label: "黒", value: "#111827" },
  { label: "白", value: "#ffffff" },
];

const STROKE_WIDTHS = [
  { label: "細", value: 2 },
  { label: "中", value: 4 },
  { label: "太", value: 8 },
];

export interface ImageAnnotationModalProps {
  image: AttachedImage;
  onApply: (updatedDataUrl: string) => void;
  onCancel: () => void;
}

export function ImageAnnotationModal({
  image,
  onApply,
  onCancel,
}: ImageAnnotationModalProps) {
  const [activeTool, setActiveTool] = useState<AnnotationTool>("arrow");
  const [color, setColor] = useState("#ef4444");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [shapes, setShapes] = useState<AnnotationShape[]>([]);
  const [draftShape, setDraftShape] = useState<AnnotationShape | null>(null);
  const [pendingTextPos, setPendingTextPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [pendingText, setPendingText] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setLoading(true);
    setErrorMessage(null);
    const img = new Image();
    img.onload = () => {
      baseImageRef.current = img;
      setLoading(false);
    };
    img.onerror = () => {
      baseImageRef.current = null;
      setLoading(false);
      setErrorMessage("画像の読み込みに失敗しました。");
    };
    img.src = image.data_url;
  }, [image.data_url]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const allShapes = draftShape ? [...shapes, draftShape] : shapes;
    renderAnnotationsOnCanvas(
      ctx,
      baseImageRef.current,
      image.width,
      image.height,
      allShapes
    );
  }, [shapes, draftShape, loading, image.width, image.height]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (pendingTextPos) {
          setPendingTextPos(null);
          setPendingText("");
        } else {
          onCancel();
        }
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === "z" && !pendingTextPos) {
        e.preventDefault();
        setShapes((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, pendingTextPos]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = image.width / (rect.width || 1);
    const scaleY = image.height / (rect.height || 1);
    return {
      x: clampCoordinate((e.clientX - rect.left) * scaleX, image.width),
      y: clampCoordinate((e.clientY - rect.top) * scaleY, image.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || errorMessage) return;
    const pt = toCanvasPoint(e);

    if (activeTool === "text") {
      setPendingTextPos(pt);
      setPendingText("");
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraftShape({
      id: `shape-${Date.now()}`,
      tool: activeTool,
      color,
      strokeWidth,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draftShape) return;
    const rawPt = toCanvasPoint(e);
    const shouldSnap =
      e.ctrlKey && (draftShape.tool === "line" || draftShape.tool === "arrow");
    const pt = shouldSnap
      ? snapPointTo45Degrees(
          draftShape.x1,
          draftShape.y1,
          rawPt.x,
          rawPt.y,
          image.width,
          image.height
        )
      : rawPt;
    setDraftShape((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
  };

  const handlePointerUp = () => {
    if (!draftShape) return;
    if (!isZeroSizeDrag(draftShape.x1, draftShape.y1, draftShape.x2, draftShape.y2)) {
      setShapes((prev) => [...prev, draftShape]);
    }
    setDraftShape(null);
  };

  const handleConfirmText = () => {
    if (!pendingTextPos) return;
    const trimmed = pendingText.trim();
    if (!trimmed) {
      setErrorMessage("テキストを入力してください。");
      return;
    }
    setErrorMessage(null);
    setShapes((prev) => [
      ...prev,
      {
        id: `shape-${Date.now()}`,
        tool: "text",
        color,
        strokeWidth,
        x1: pendingTextPos.x,
        y1: pendingTextPos.y,
        x2: pendingTextPos.x,
        y2: pendingTextPos.y,
        text: trimmed,
      },
    ]);
    setPendingTextPos(null);
    setPendingText("");
  };

  const handleApply = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMessage("キャンバスの書き出しに失敗しました。");
      return;
    }
    try {
      const dataUrl = canvas.toDataURL("image/png");
      onApply(dataUrl);
    } catch {
      setErrorMessage("PNG 画像の書き出しに失敗しました。");
    }
  };

  return (
    <div
      className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
      data-testid="image-annotation-modal"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant={activeTool === "line" ? "default" : "ghost"}
            size="sm"
            aria-label="直線ツール"
            title="直線"
            onClick={() => setActiveTool("line")}
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "arrow" ? "default" : "ghost"}
            size="sm"
            aria-label="矢印ツール"
            title="矢印"
            onClick={() => setActiveTool("arrow")}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "rect" ? "default" : "ghost"}
            size="sm"
            aria-label="枠線ツール"
            title="枠線 (矩形)"
            onClick={() => setActiveTool("rect")}
          >
            <Square className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "text" ? "default" : "ghost"}
            size="sm"
            aria-label="テキストツール"
            title="テキスト"
            onClick={() => setActiveTool("text")}
          >
            <Type className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "mosaic" ? "default" : "ghost"}
            size="sm"
            aria-label="モザイクツール"
            title="モザイク"
            onClick={() => setActiveTool("mosaic")}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
          </Button>

          <span className="mx-1.5 h-5 w-px bg-border" />

          <div className="flex items-center gap-1">
            {PRESET_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={`色 ${c.label}`}
                title={c.label}
                onClick={() => setColor(c.value)}
                className={cn(
                  "h-5 w-5 rounded-full border",
                  color === c.value && "ring-2 ring-ring ring-offset-1"
                )}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>

          <span className="mx-1.5 h-5 w-px bg-border" />

          <div className="flex items-center gap-1">
            {STROKE_WIDTHS.map((w) => (
              <Button
                key={w.value}
                type="button"
                variant={strokeWidth === w.value ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setStrokeWidth(w.value)}
              >
                {w.label}
              </Button>
            ))}
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={shapes.length === 0}
          aria-label="描画を戻す"
          onClick={() => setShapes((prev) => prev.slice(0, -1))}
        >
          <Undo2 className="h-3.5 w-3.5" />
          戻る
        </Button>
      </header>

      {errorMessage && (
        <Alert variant="destructive" data-testid="annotation-error-banner">
          {errorMessage}
        </Alert>
      )}

      <div className="flex flex-1 items-center justify-center overflow-hidden rounded-md border bg-muted/40 p-2">
        <div className="relative inline-flex max-h-full max-w-full items-center justify-center">
          <canvas
            ref={canvasRef}
            width={image.width}
            height={image.height}
            data-testid="annotation-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="max-h-full max-w-full cursor-crosshair object-contain shadow-sm"
          />

          {pendingTextPos && (
            <div
              data-testid="inline-text-box"
              className="absolute z-10 flex w-56 flex-col gap-1 rounded-md border bg-background/95 p-1.5 shadow-md"
              style={{
                left: `${Math.min(72, (pendingTextPos.x / image.width) * 100)}%`,
                top: `${Math.min(72, (pendingTextPos.y / image.height) * 100)}%`,
              }}
            >
              <textarea
                autoFocus
                rows={3}
                aria-label="注釈テキスト入力"
                placeholder="テキストを入力（Enter: 改行 / Ctrl+Enter: 確定）"
                value={pendingText}
                onChange={(e) => setPendingText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.ctrlKey) {
                    e.preventDefault();
                    handleConfirmText();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setPendingTextPos(null);
                    setPendingText("");
                  }
                }}
                className="w-full resize-none rounded border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <div className="flex justify-end gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    setPendingTextPos(null);
                    setPendingText("");
                  }}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={handleConfirmText}
                >
                  配置
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {image.width} × {image.height} px / 描画数: {shapes.length}（直線/矢印は Ctrl で45°固定）
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            キャンセル (Esc)
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading || !!errorMessage}
            onClick={handleApply}
          >
            適用
          </Button>
        </div>
      </footer>
    </div>
  );
}
