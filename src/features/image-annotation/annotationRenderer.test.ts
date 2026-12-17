import { describe, expect, it } from "vitest";
import {
  clampCoordinate,
  isZeroSizeDrag,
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
});
