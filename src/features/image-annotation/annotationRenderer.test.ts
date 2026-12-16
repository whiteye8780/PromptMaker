import { describe, expect, it } from "vitest";
import { clampCoordinate, isZeroSizeDrag } from "./annotationRenderer";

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
});
