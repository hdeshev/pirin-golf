import { describe, expect, it } from "vitest";
import { type BounceParams, defaultBounceParams, stepBall } from "./bounce";

const params: BounceParams = { ...defaultBounceParams };

describe("stepBall", () => {
  it("falls under gravity from rest", () => {
    const next = stepBall({ y: 5, vy: 0 }, 0.016, params);
    expect(next.y).toBeLessThan(5);
    expect(next.vy).toBeLessThan(0);
  });

  it("bounces off the floor and loses energy", () => {
    const hit = stepBall({ y: params.radius, vy: -6 }, 0.016, params);
    expect(hit.y).toBe(params.floorY + params.radius);
    expect(hit.vy).toBeGreaterThan(0);
    expect(hit.vy).toBeLessThan(6);
  });

  it("settles on the floor at low speed", () => {
    const next = stepBall({ y: params.radius, vy: -0.1 }, 0.016, params);
    expect(next.y).toBe(params.floorY + params.radius);
    expect(next.vy).toBe(0);
  });

  it("never sinks below the floor over many steps", () => {
    let state = { y: 6, vy: 0 };
    const floorCenter = params.floorY + params.radius;
    for (let i = 0; i < 2000; i += 1) {
      state = stepBall(state, 1 / 120, params);
      expect(state.y).toBeGreaterThanOrEqual(floorCenter);
    }
    expect(state.vy).toBe(0);
  });

  it("clamps negative and huge dt", () => {
    const still = { y: 4, vy: 0 };
    expect(stepBall(still, -1, params)).toEqual(still);
    const next = stepBall(still, 10, params);
    expect(next.y).toBeGreaterThan(0);
    expect(next.y).toBeLessThan(10);
  });
});
