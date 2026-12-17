import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Grid2x2,
  Minus,
  MousePointer2,
  Square,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  AnnotationShape,
  AnnotationTool,
  clampCoordinate,
  findTopmostShapeAt,
  HandleId,
  hitTestHandle,
  isZeroSizeDrag,
  moveShape,
  renderAnnotationsOnCanvas,
  resizeShape,
  snapPointTo45Degrees,
} from "@/features/image-annotation/annotationRenderer";
import { AttachedImage } from "@/features/image-attach/ImageStrip";
import { buildUiDiagramSvgDataUrl } from "@/features/ui-glossary/uiDiagramSvg";
import { UiGlossaryPicker } from "@/features/ui-glossary/UiGlossaryPicker";
import { UiGlossaryItem } from "@/features/ui-glossary/uiPresets";
import { useI18n } from "@/i18n/LocaleContext";
import { cn } from "@/lib/utils";

const PRESET_COLORS = [
  { label: "赤", value: "#ef4444" },
  { label: "黄", value: "#eab308" },
  { label: "青", value: "#3b82f6" },
  { label: "緑", value: "#22c55e" },
  { label: "黒", value: "#111827" },
  { label: "白", value: "#ffffff" },
];

const STROKE_WIDTH_KEYS = [
  { key: "strokeThin" as const, value: 2 },
  { key: "strokeMed" as const, value: 4 },
  { key: "strokeThick" as const, value: 8 },
];

type DragInteraction =
  | {
      mode: "move";
      targetId: string;
      lastX: number;
      lastY: number;
      beforeSnapshot: AnnotationShape[];
      changed: boolean;
    }
  | {
      mode: "resize";
      targetId: string;
      handleId: HandleId;
      beforeSnapshot: AnnotationShape[];
      changed: boolean;
    };

export interface ImageAnnotationModalProps {
  image: AttachedImage;
  onApply: (updatedDataUrl: string) => void;
  onCancel: () => void;
  customUiItems?: UiGlossaryItem[];
  uiGlossaryLoading?: boolean;
  uiGlossaryError?: string | null;
  onSaveCustomUi?: (
    id: string | null,
    category: string,
    name: string,
    description: string,
    customImageUrl: string | null
  ) => Promise<boolean> | boolean;
  onDeleteCustomUi?: (id: string) => Promise<void> | void;
}

export function ImageAnnotationModal({
  image,
  onApply,
  onCancel,
  customUiItems = [],
  uiGlossaryLoading = false,
  uiGlossaryError = null,
  onSaveCustomUi,
  onDeleteCustomUi,
}: ImageAnnotationModalProps) {
  const [activeTool, setActiveTool] = useState<AnnotationTool>("arrow");
  const [color, setColor] = useState("#ef4444");
  const { t } = useI18n();
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [shapes, setShapes] = useState<AnnotationShape[]>([]);
  const [historyStack, setHistoryStack] = useState<AnnotationShape[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftShape, setDraftShape] = useState<AnnotationShape | null>(null);
  const [dragInteraction, setDragInteraction] = useState<DragInteraction | null>(
    null
  );

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [pendingTextPos, setPendingTextPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [pendingText, setPendingText] = useState("");
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [stampLoadTick, setStampLoadTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);
  const stampImagesRef = useRef<Record<string, HTMLImageElement>>({});

  const commitShapesWithHistory = useCallback(
    (updater: (prev: AnnotationShape[]) => AnnotationShape[]) => {
      setShapes((prev) => {
        const next = updater(prev);
        setHistoryStack((h) => [...h, prev]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryStack((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setShapes(previous);
      setSelectedId((sel) =>
        sel && previous.some((s) => s.id === sel) ? sel : null
      );
      return h.slice(0, -1);
    });
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    const targetId = selectedId;
    commitShapesWithHistory((prev) => prev.filter((s) => s.id !== targetId));
    setSelectedId(null);
  }, [selectedId, commitShapesWithHistory]);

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
      allShapes,
      selectedId,
      stampImagesRef.current
    );
  }, [shapes, draftShape, selectedId, loading, stampLoadTick, image.width, image.height]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (pendingTextPos) {
          setPendingTextPos(null);
          setEditingTextId(null);
          setPendingText("");
        } else if (selectedId) {
          setSelectedId(null);
        } else {
          onCancel();
        }
        return;
      }
      if (pendingTextPos) return;

      if (e.ctrlKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, pendingTextPos, selectedId, handleUndo, handleDeleteSelected]);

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

  const handleSelectTool = (tool: AnnotationTool) => {
    setActiveTool(tool);
    if (tool !== "select") {
      setSelectedId(null);
    }
  };

  const handleColorChange = (nextColor: string) => {
    setColor(nextColor);
    if (selectedId) {
      const targetId = selectedId;
      commitShapesWithHistory((prev) =>
        prev.map((s) => (s.id === targetId ? { ...s, color: nextColor } : s))
      );
    }
  };

  const handleStrokeWidthChange = (nextWidth: number) => {
    setStrokeWidth(nextWidth);
    if (selectedId) {
      const targetId = selectedId;
      commitShapesWithHistory((prev) =>
        prev.map((s) =>
          s.id === targetId ? { ...s, strokeWidth: nextWidth } : s
        )
      );
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || errorMessage) return;
    const pt = toCanvasPoint(e);

    if (activeTool === "select") {
      const currentSelected = selectedId
        ? shapes.find((s) => s.id === selectedId) ?? null
        : null;
      if (currentSelected) {
        const handle = hitTestHandle(currentSelected, pt.x, pt.y);
        if (handle) {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragInteraction({
            mode: "resize",
            targetId: currentSelected.id,
            handleId: handle,
            beforeSnapshot: shapes,
            changed: false,
          });
          return;
        }
      }

      const hit = findTopmostShapeAt(shapes, pt.x, pt.y);
      if (hit) {
        setSelectedId(hit.id);
        setColor(hit.color);
        setStrokeWidth(hit.strokeWidth);
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragInteraction({
          mode: "move",
          targetId: hit.id,
          lastX: pt.x,
          lastY: pt.y,
          beforeSnapshot: shapes,
          changed: false,
        });
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (activeTool === "text") {
      setEditingTextId(null);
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
    if (dragInteraction) {
      const pt = toCanvasPoint(e);
      if (dragInteraction.mode === "move") {
        const dx = pt.x - dragInteraction.lastX;
        const dy = pt.y - dragInteraction.lastY;
        if (dx === 0 && dy === 0) return;

        setShapes((prev) =>
          prev.map((s) =>
            s.id === dragInteraction.targetId
              ? moveShape(s, dx, dy, image.width, image.height)
              : s
          )
        );
        setDragInteraction({
          ...dragInteraction,
          lastX: pt.x,
          lastY: pt.y,
          changed: true,
        });
        return;
      }

      setShapes((prev) =>
        prev.map((s) =>
          s.id === dragInteraction.targetId
            ? resizeShape(
                s,
                dragInteraction.handleId,
                pt.x,
                pt.y,
                image.width,
                image.height,
                e.ctrlKey
              )
            : s
        )
      );
      setDragInteraction({ ...dragInteraction, changed: true });
      return;
    }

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
    if (dragInteraction) {
      if (dragInteraction.changed) {
        const snapshot = dragInteraction.beforeSnapshot;
        setHistoryStack((h) => [...h, snapshot]);
      }
      setDragInteraction(null);
      return;
    }

    if (!draftShape) return;
    if (
      !isZeroSizeDrag(
        draftShape.x1,
        draftShape.y1,
        draftShape.x2,
        draftShape.y2
      )
    ) {
      const finalized = draftShape;
      commitShapesWithHistory((prev) => [...prev, finalized]);
    }
    setDraftShape(null);
  };

  const handleCanvasDoubleClick = (
    e: React.MouseEvent<HTMLCanvasElement>
  ) => {
    if (loading || errorMessage || activeTool !== "select") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pt = {
      x: clampCoordinate(
        ((e.clientX - rect.left) * image.width) / (rect.width || 1),
        image.width
      ),
      y: clampCoordinate(
        ((e.clientY - rect.top) * image.height) / (rect.height || 1),
        image.height
      ),
    };
    const hit = findTopmostShapeAt(shapes, pt.x, pt.y);
    if (hit && hit.tool === "text") {
      setSelectedId(hit.id);
      setEditingTextId(hit.id);
      setPendingTextPos({ x: hit.x1, y: hit.y1 });
      setPendingText(hit.text ?? "");
    }
  };

  const handleConfirmText = () => {
    if (!pendingTextPos) return;
    const trimmed = pendingText.trim();
    if (!trimmed) {
      setErrorMessage("テキストを入力してください。");
      return;
    }
    setErrorMessage(null);

    if (editingTextId) {
      const targetId = editingTextId;
      commitShapesWithHistory((prev) =>
        prev.map((s) =>
          s.id === targetId ? { ...s, text: trimmed, color, strokeWidth } : s
        )
      );
    } else {
      const created: AnnotationShape = {
        id: `shape-${Date.now()}`,
        tool: "text",
        color,
        strokeWidth,
        x1: pendingTextPos.x,
        y1: pendingTextPos.y,
        x2: pendingTextPos.x,
        y2: pendingTextPos.y,
        text: trimmed,
      };
      commitShapesWithHistory((prev) => [...prev, created]);
    }

    setEditingTextId(null);
    setPendingTextPos(null);
    setPendingText("");
  };

  const handleSelectGlossaryItem = (item: UiGlossaryItem) => {
    const newId = `shape-${Date.now()}`;
    const stampUrl =
      item.custom_image_url ??
      buildUiDiagramSvgDataUrl(item.visual_key, item.category);

    if (!stampImagesRef.current[stampUrl]) {
      const img = new Image();
      img.onload = () => {
        stampImagesRef.current[stampUrl] = img;
        setStampLoadTick((t) => t + 1);
      };
      img.src = stampUrl;
    }

    const stampW = Math.min(200, Math.max(140, Math.round(image.width * 0.22)));
    const stampH = Math.round(stampW * 0.65);
    const posX = Math.round(image.width * 0.12);
    const posY = Math.round(image.height * 0.12);
    const created: AnnotationShape = {
      id: newId,
      tool: "ui_stamp",
      color,
      strokeWidth,
      x1: posX,
      y1: posY,
      x2: Math.min(image.width, posX + stampW),
      y2: Math.min(image.height, posY + stampH),
      text: item.name,
      stampImageUrl: stampUrl,
    };
    commitShapesWithHistory((prev) => [...prev, created]);
    setSelectedId(newId);
    setActiveTool("select");
    setGlossaryOpen(false);
  };

  const handleApply = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMessage("キャンバスの書き出しに失敗しました。");
      return;
    }
    const ctx = canvas.getContext("2d");
    if (ctx) {
      // Re-render without selection handles before exporting PNG
      renderAnnotationsOnCanvas(
        ctx,
        baseImageRef.current,
        image.width,
        image.height,
        shapes,
        null,
        stampImagesRef.current
      );
    }
    try {
      const dataUrl = canvas.toDataURL("image/png");
      onApply(dataUrl);
    } catch {
      setErrorMessage("PNG 画像の書き出しに失敗しました。");
    }
  };

  if (glossaryOpen) {
    return (
      <UiGlossaryPicker
        customItems={customUiItems}
        loading={uiGlossaryLoading}
        errorMessage={uiGlossaryError}
        mode="annotate"
        onSelect={handleSelectGlossaryItem}
        onSaveCustom={onSaveCustomUi ?? (() => false)}
        onDeleteCustom={onDeleteCustomUi ?? (() => {})}
        onClose={() => setGlossaryOpen(false)}
      />
    );
  }

  return (
    <div
      className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
      data-testid="image-annotation-modal"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant={activeTool === "select" ? "default" : "ghost"}
            size="sm"
            aria-label={t("toolSelect")}
            title={t("toolSelect")}
            onClick={() => handleSelectTool("select")}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "line" ? "default" : "ghost"}
            size="sm"
            aria-label={t("toolLine")}
            title={t("toolLine")}
            onClick={() => handleSelectTool("line")}
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "arrow" ? "default" : "ghost"}
            size="sm"
            aria-label={t("toolArrow")}
            title={t("toolArrow")}
            onClick={() => handleSelectTool("arrow")}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "rect" ? "default" : "ghost"}
            size="sm"
            aria-label={t("toolRect")}
            title={t("toolRect")}
            onClick={() => handleSelectTool("rect")}
          >
            <Square className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "text" ? "default" : "ghost"}
            size="sm"
            aria-label={t("toolText")}
            title={t("toolText")}
            onClick={() => handleSelectTool("text")}
          >
            <Type className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={activeTool === "mosaic" ? "default" : "ghost"}
            size="sm"
            aria-label={t("toolMosaic")}
            title={t("toolMosaic")}
            onClick={() => handleSelectTool("mosaic")}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label={t("placeUiTermAria")}
            title={t("placeUiTermAria")}
            onClick={() => setGlossaryOpen(true)}
          >
            <BookOpen className="h-3.5 w-3.5" />
            {t("placeUiTermBtn")}
          </Button>

          <span className="mx-1.5 h-5 w-px bg-border" />

          <div className="flex items-center gap-1">
            {PRESET_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={`色 ${c.label}`}
                title={c.label}
                onClick={() => handleColorChange(c.value)}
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
            {STROKE_WIDTH_KEYS.map((w) => (
              <Button
                key={w.value}
                type="button"
                variant={strokeWidth === w.value ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => handleStrokeWidthChange(w.value)}
              >
                {t(w.key)}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedId && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              aria-label={t("deleteSelectedAria")}
              onClick={handleDeleteSelected}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("deleteSelected")}
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={historyStack.length === 0}
            aria-label={t("undoDrawAria")}
            onClick={handleUndo}
          >
            <Undo2 className="h-3.5 w-3.5" />
            {t("back")}
          </Button>
        </div>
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
            onDoubleClick={handleCanvasDoubleClick}
            className={cn(
              "max-h-full max-w-full object-contain shadow-sm",
              activeTool === "select" ? "cursor-move" : "cursor-crosshair"
            )}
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
                aria-label={t("inlineTextAria")}
                placeholder={t("inlineTextPlaceholder")}
                value={pendingText}
                onChange={(e) => setPendingText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.ctrlKey) {
                    e.preventDefault();
                    handleConfirmText();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setPendingTextPos(null);
                    setEditingTextId(null);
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
                    setEditingTextId(null);
                    setPendingText("");
                  }}
                >
                  {t("cancelShort")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={handleConfirmText}
                >
                  {t("place")}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {image.width} × {image.height} px / {t("drawCountLabel")}: {shapes.length}（{t("annotationHint")}）
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            {t("cancelEsc")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading || !!errorMessage}
            onClick={handleApply}
          >
            {t("apply")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
