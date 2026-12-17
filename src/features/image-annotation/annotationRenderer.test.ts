import { describe, expect, it } from "vitest";
import {
  AnnotationShape,
  clampCoordinate,
  findTopmostShapeAt,
  hitTestHandle,
  isZeroSizeDrag,
  moveShape,
  resizeShape,
  snapPointTo45Degrees,
} from "./annotationRenderer";

describe("annotationRenderer helpers", () => {
  it("clamps coordinates strictly within bounds", () => {
    expect(clampCoordinate(-15, 800)).toBe(0);
    expect(clampCoordinate(400, 800)).toBe(400);
    expect(clampCoordinate(950, 800)).toBe(800);
  });

  it("ignores zero-size or tiny accidental drags", () => {
    expect(isZeroSizeDrag(10, 10, 11, 11)).toBe(true);
    expect(isZeroSizeDrag(10, 10, 30, 30)).toBe(false);
  });

  it("snaps endpoints to 0, 45, and 90 degrees when Ctrl is held", () => {
    const horiz = snapPointTo45Degrees(100, 100, 200, 112, 800, 600);
    expect(horiz.y).toBeCloseTo(100, 1);
    expect(horiz.x).toBeGreaterThan(190);

    const vert = snapPointTo45Degrees(100, 100, 108, 200, 800, 600);
    expect(vert.x).toBeCloseTo(100, 1);
    expect(vert.y).toBeGreaterThan(190);

    const diag = snapPointTo45Degrees(100, 100, 200, 195, 800, 600);
    expect(Math.abs(diag.x - diag.y)).toBeLessThan(1);
  });

  it("hit-tests, moves, and resizes shapes cleanly", () => {
    const arrow: AnnotationShape = {
      id: "s1",
      tool: "arrow",
      color: "#ef4444",
      strokeWidth: 4,
      x1: 50,
      y1: 50,
      x2: 150,
      y2: 50,
    };
    const rect: AnnotationShape = {
      id: "s2",
      tool: "rect",
      color: "#3b82f6",
      strokeWidth: 4,
      x1: 100,
      y1: 100,
      x2: 200,
      y2: 200,
    };

    expect(findTopmostShapeAt([arrow, rect], 100, 50)?.id).toBe("s1");
    expect(findTopmostShapeAt([arrow, rect], 150, 150)?.id).toBe("s2");
    expect(hitTestHandle(arrow, 152, 52)).toBe("p2");

    const moved = moveShape(arrow, 20, 30, 800, 600);
    expect(moved.x1).toBe(70);
    expect(moved.y2).toBe(80);

    const resized = resizeShape(rect, "se", 260, 240, 800, 600, false);
    expect(resized.x2).toBe(260);
    expect(resized.y2).toBe(240);
  });
});
