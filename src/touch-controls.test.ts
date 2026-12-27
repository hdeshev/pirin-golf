import { describe, expect, it } from "vitest";
import {
  STEER_NEUTRAL_RADIUS_RATIO,
  steeringForPointer,
} from "./touch-controls";

describe("touch steering pad", () => {
  const center = 100;
  const radius = 200 * STEER_NEUTRAL_RADIUS_RATIO;

  it("steers left on the left half and right on the right half", () => {
    expect(steeringForPointer(40, center, center, center, radius)).toBe(-1);
    expect(steeringForPointer(160, center, center, center, radius)).toBe(1);
  });

  it("is neutral in the central area", () => {
    expect(steeringForPointer(100, 100, center, center, radius)).toBe(0);
    expect(steeringForPointer(110, 110, center, center, radius)).toBe(0);
  });

  it("starts steering just outside the neutral area", () => {
    expect(
      steeringForPointer(100 - radius - 1, 100, center, center, radius),
    ).toBe(-1);
    expect(
      steeringForPointer(100 + radius + 1, 100, center, center, radius),
    ).toBe(1);
  });
});
