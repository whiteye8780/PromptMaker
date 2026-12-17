export type AnnotationTool = "line" | "arrow" | "rect" | "text" | "mosaic";

export interface AnnotationShape {
  id: string;
  tool: AnnotationTool;
  color: string;
  strokeWidth: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  text?: string;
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

export function renderAnnotationsOnCanvas(
  ctx: CanvasRenderingContext2D,
  baseImage: CanvasImageSource | null,
  width: number,
  height: number,
  shapes: AnnotationShape[]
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
    }

    ctx.restore();
  }
}
