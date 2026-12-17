export type AnnotationTool =
  | "select"
  | "line"
  | "arrow"
  | "rect"
  | "text"
  | "mosaic"
  | "ui_stamp";

export interface AnnotationShape {
  id: string;
  tool: Exclude<AnnotationTool, "select">;
  color: string;
  strokeWidth: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  text?: string;
  stampImageUrl?: string;
}

export type HandleId = "p1" | "p2" | "nw" | "ne" | "sw" | "se";

export interface HandlePoint {
  id: HandleId;
  x: number;
  y: number;
}

export function clampCoordinate(value: number, max: number): number {
  if (value < 0) return 0;
  if (value > max) return max;
  return value;
}

export function isZeroSizeDrag(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  return Math.hypot(x2 - x1, y2 - y1) < 3;
}

export function snapPointTo45Degrees(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  maxWidth: number,
  maxHeight: number
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) {
    return { x: x1, y: y1 };
  }
  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  return {
    x: clampCoordinate(x1 + Math.cos(snapped) * len, maxWidth),
    y: clampCoordinate(y1 + Math.sin(snapped) * len, maxHeight),
  };
}

function getTextBoundingBox(shape: AnnotationShape): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  const fontSize = Math.max(16, shape.strokeWidth * 6);
  const lineHeight = Math.round(fontSize * 1.25);
  const lines = (shape.text ?? "").split("\n");
  const maxChars = Math.max(1, ...lines.map((l) => l.length));
  const width = Math.max(fontSize, maxChars * fontSize * 0.85);
  const height = Math.max(lineHeight, lines.length * lineHeight);
  return {
    minX: shape.x1,
    minY: shape.y1,
    maxX: shape.x1 + width,
    maxY: shape.y1 + height,
  };
}

export function getShapeHandles(shape: AnnotationShape): HandlePoint[] {
  if (shape.tool === "line" || shape.tool === "arrow") {
    return [
      { id: "p1", x: shape.x1, y: shape.y1 },
      { id: "p2", x: shape.x2, y: shape.y2 },
    ];
  }
  if (shape.tool === "rect" || shape.tool === "mosaic" || shape.tool === "ui_stamp") {
    const minX = Math.min(shape.x1, shape.x2);
    const maxX = Math.max(shape.x1, shape.x2);
    const minY = Math.min(shape.y1, shape.y2);
    const maxY = Math.max(shape.y1, shape.y2);
    return [
      { id: "nw", x: minX, y: minY },
      { id: "ne", x: maxX, y: minY },
      { id: "sw", x: minX, y: maxY },
      { id: "se", x: maxX, y: maxY },
    ];
  }
  return [];
}

export function hitTestHandle(
  shape: AnnotationShape,
  px: number,
  py: number,
  tolerance = 12
): HandleId | null {
  for (const h of getShapeHandles(shape)) {
    if (Math.hypot(px - h.x, py - h.y) <= tolerance) {
      return h.id;
    }
  }
  return null;
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function hitTestShape(
  shape: AnnotationShape,
  px: number,
  py: number
): boolean {
  const pad = Math.max(10, shape.strokeWidth + 6);
  switch (shape.tool) {
    case "line":
    case "arrow":
      return distToSegment(px, py, shape.x1, shape.y1, shape.x2, shape.y2) <= pad;
    case "rect":
    case "mosaic":
    case "ui_stamp": {
      const minX = Math.min(shape.x1, shape.x2) - 6;
      const maxX = Math.max(shape.x1, shape.x2) + 6;
      const minY = Math.min(shape.y1, shape.y2) - 6;
      const maxY = Math.max(shape.y1, shape.y2) + 6;
      return px >= minX && px <= maxX && py >= minY && py <= maxY;
    }
    case "text": {
      const box = getTextBoundingBox(shape);
      return (
        px >= box.minX - 6 &&
        px <= box.maxX + 6 &&
        py >= box.minY - 6 &&
        py <= box.maxY + 6
      );
    }
  }
}

export function findTopmostShapeAt(
  shapes: AnnotationShape[],
  px: number,
  py: number
): AnnotationShape | null {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (hitTestShape(shapes[i], px, py)) {
      return shapes[i];
    }
  }
  return null;
}

export function moveShape(
  shape: AnnotationShape,
  dx: number,
  dy: number,
  maxWidth: number,
  maxHeight: number
): AnnotationShape {
  return {
    ...shape,
    x1: clampCoordinate(shape.x1 + dx, maxWidth),
    y1: clampCoordinate(shape.y1 + dy, maxHeight),
    x2: clampCoordinate(shape.x2 + dx, maxWidth),
    y2: clampCoordinate(shape.y2 + dy, maxHeight),
  };
}

export function resizeShape(
  shape: AnnotationShape,
  handleId: HandleId,
  px: number,
  py: number,
  maxWidth: number,
  maxHeight: number,
  snapCtrl: boolean
): AnnotationShape {
  const cx = clampCoordinate(px, maxWidth);
  const cy = clampCoordinate(py, maxHeight);

  if (shape.tool === "line" || shape.tool === "arrow") {
    if (handleId === "p1") {
      const snapped = snapCtrl
        ? snapPointTo45Degrees(shape.x2, shape.y2, cx, cy, maxWidth, maxHeight)
        : { x: cx, y: cy };
      return { ...shape, x1: snapped.x, y1: snapped.y };
    }
    const snapped = snapCtrl
      ? snapPointTo45Degrees(shape.x1, shape.y1, cx, cy, maxWidth, maxHeight)
      : { x: cx, y: cy };
    return { ...shape, x2: snapped.x, y2: snapped.y };
  }

  let minX = Math.min(shape.x1, shape.x2);
  let maxX = Math.max(shape.x1, shape.x2);
  let minY = Math.min(shape.y1, shape.y2);
  let maxY = Math.max(shape.y1, shape.y2);

  if (handleId === "nw") {
    minX = cx;
    minY = cy;
  } else if (handleId === "ne") {
    maxX = cx;
    minY = cy;
  } else if (handleId === "sw") {
    minX = cx;
    maxY = cy;
  } else if (handleId === "se") {
    maxX = cx;
    maxY = cy;
  }

  return {
    ...shape,
    x1: Math.min(minX, maxX),
    y1: Math.min(minY, maxY),
    x2: Math.max(minX, maxX),
    y2: Math.max(minY, maxY),
  };
}

function drawMosaicRect(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  canvasWidth: number,
  canvasHeight: number
) {
  const rx = Math.max(0, Math.floor(Math.min(x1, x2)));
  const ry = Math.max(0, Math.floor(Math.min(y1, y2)));
  const rw = Math.min(canvasWidth - rx, Math.ceil(Math.abs(x2 - x1)));
  const rh = Math.min(canvasHeight - ry, Math.ceil(Math.abs(y2 - y1)));
  if (rw <= 0 || rh <= 0) return;

  const blockSize = Math.max(8, Math.round(Math.min(rw, rh) / 6));
  const imgData = ctx.getImageData(rx, ry, rw, rh);
  const data = imgData.data;

  for (let by = 0; by < rh; by += blockSize) {
    for (let bx = 0; bx < rw; bx += blockSize) {
      const bw = Math.min(blockSize, rw - bx);
      const bh = Math.min(blockSize, rh - by);
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;

      for (let py = by; py < by + bh; py++) {
        for (let px = bx; px < bx + bw; px++) {
          const idx = (py * rw + px) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          count++;
        }
      }

      if (count > 0) {
        ctx.fillStyle = `rgb(${Math.round(r / count)}, ${Math.round(
          g / count
        )}, ${Math.round(b / count)})`;
        ctx.fillRect(rx + bx, ry + by, bw, bh);
      }
    }
  }
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = Math.max(12, strokeWidth * 4);

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  shape: AnnotationShape
) {
  ctx.save();
  ctx.strokeStyle = "#3b82f6";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);

  if (shape.tool === "text") {
    const box = getTextBoundingBox(shape);
    ctx.strokeRect(
      box.minX - 4,
      box.minY - 4,
      box.maxX - box.minX + 8,
      box.maxY - box.minY + 8
    );
  } else if (
    shape.tool === "rect" ||
    shape.tool === "mosaic" ||
    shape.tool === "ui_stamp"
  ) {
    const minX = Math.min(shape.x1, shape.x2);
    const minY = Math.min(shape.y1, shape.y2);
    ctx.strokeRect(
      minX - 4,
      minY - 4,
      Math.abs(shape.x2 - shape.x1) + 8,
      Math.abs(shape.y2 - shape.y1) + 8
    );
  }

  ctx.setLineDash([]);
  for (const h of getShapeHandles(shape)) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.fillRect(h.x - 5, h.y - 5, 10, 10);
    ctx.strokeRect(h.x - 5, h.y - 5, 10, 10);
  }
  ctx.restore();
}

export function renderAnnotationsOnCanvas(
  ctx: CanvasRenderingContext2D,
  baseImage: CanvasImageSource | null,
  width: number,
  height: number,
  shapes: AnnotationShape[],
  selectedShapeId: string | null = null,
  stampImages: Record<string, HTMLImageElement> = {}
) {
  ctx.clearRect(0, 0, width, height);
  if (baseImage) {
    ctx.drawImage(baseImage, 0, 0, width, height);
  }

  for (const shape of shapes) {
    ctx.save();
    ctx.strokeStyle = shape.color;
    ctx.fillStyle = shape.color;
    ctx.lineWidth = shape.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (shape.tool) {
      case "line":
        ctx.beginPath();
        ctx.moveTo(shape.x1, shape.y1);
        ctx.lineTo(shape.x2, shape.y2);
        ctx.stroke();
        break;
      case "arrow":
        drawArrow(ctx, shape.x1, shape.y1, shape.x2, shape.y2, shape.strokeWidth);
        break;
      case "rect":
        ctx.strokeRect(
          Math.min(shape.x1, shape.x2),
          Math.min(shape.y1, shape.y2),
          Math.abs(shape.x2 - shape.x1),
          Math.abs(shape.y2 - shape.y1)
        );
        break;
      case "mosaic":
        drawMosaicRect(
          ctx,
          shape.x1,
          shape.y1,
          shape.x2,
          shape.y2,
          width,
          height
        );
        break;
      case "text":
        if (shape.text) {
          const fontSize = Math.max(16, shape.strokeWidth * 6);
          const lineHeight = Math.round(fontSize * 1.25);
          const outlineColor =
            shape.color.toLowerCase() === "#ffffff" ? "#111827" : "#ffffff";
          ctx.font = `bold ${fontSize}px sans-serif`;
          ctx.textBaseline = "top";
          ctx.lineJoin = "round";
          ctx.miterLimit = 2;
          ctx.strokeStyle = outlineColor;
          ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.22));
          const lines = shape.text.split("\n");
          lines.forEach((line, index) => {
            const lineY = shape.y1 + index * lineHeight;
            ctx.strokeText(line, shape.x1, lineY);
            ctx.fillText(line, shape.x1, lineY);
          });
        }
        break;
      case "ui_stamp": {
        const rx = Math.min(shape.x1, shape.x2);
        const ry = Math.min(shape.y1, shape.y2);
        const rw = Math.max(40, Math.abs(shape.x2 - shape.x1));
        const rh = Math.max(40, Math.abs(shape.y2 - shape.y1));
        const labelHeight = Math.max(22, Math.round(rh * 0.24));

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = shape.color;
        ctx.lineWidth = Math.max(2, shape.strokeWidth);
        ctx.strokeRect(rx, ry, rw, rh);

        const imgEl = shape.stampImageUrl
          ? stampImages[shape.stampImageUrl]
          : undefined;
        if (imgEl) {
          ctx.drawImage(
            imgEl,
            rx + 4,
            ry + 4,
            Math.max(10, rw - 8),
            Math.max(10, rh - labelHeight - 6)
          );
        }

        if (shape.text) {
          const fontSize = Math.max(12, Math.round(labelHeight * 0.65));
          ctx.font = `bold ${fontSize}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#0f172a";
          ctx.fillText(
            shape.text,
            rx + rw / 2,
            ry + rh - labelHeight / 2,
            Math.max(16, rw - 8)
          );
        }
        break;
      }
    }

    ctx.restore();
  }

  if (selectedShapeId) {
    const selected = shapes.find((s) => s.id === selectedShapeId);
    if (selected) {
      drawSelectionOverlay(ctx, selected);
    }
  }
}
