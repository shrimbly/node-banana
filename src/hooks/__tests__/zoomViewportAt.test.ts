import { describe, expect, it } from "vitest";
import { zoomViewportAt } from "../useWheelPanZoom";

const flowPoint = (v: { x: number; y: number; zoom: number }, p: { x: number; y: number }) => ({
  x: (p.x - v.x) / v.zoom,
  y: (p.y - v.y) / v.zoom,
});

describe("zoomViewportAt", () => {
  it.each([1.2, 1 / 1.2])("keeps the canvas point under the pointer still (factor %s)", (factor) => {
    const before = { x: -340, y: 120, zoom: 0.6 };
    const pointer = { x: 900, y: 250 };
    const after = zoomViewportAt(before, pointer, factor, 0.1, 4);
    expect(after.zoom).toBeCloseTo(0.6 * factor);
    expect(flowPoint(after, pointer).x).toBeCloseTo(flowPoint(before, pointer).x);
    expect(flowPoint(after, pointer).y).toBeCloseTo(flowPoint(before, pointer).y);
  });

  it("does not move the canvas at the zoom limits", () => {
    const atMax = { x: 10, y: 20, zoom: 4 };
    expect(zoomViewportAt(atMax, { x: 500, y: 500 }, 1.2, 0.1, 4)).toEqual(atMax);
  });
});
