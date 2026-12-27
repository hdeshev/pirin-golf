import { describe, expect, it } from "vitest";
import {
  defaultCarParams,
  forwardFromHeading,
  headingFromDirection,
  stepCar,
  type CarInput,
  type CarState,
} from "./vehicle";

const idle: CarInput = { throttle: 0, brake: 0, steer: 0 };
const resting: CarState = { x: 0, z: 0, heading: 0, speed: 0, steer: 0 };

function drive(
  state: CarState,
  input: CarInput,
  seconds: number,
  onRoad = true,
): CarState {
  let current = state;
  for (let t = 0; t < seconds; t += 0.02) {
    current = stepCar(current, input, 0.02, defaultCarParams, onRoad);
  }
  return current;
}

describe("car physics", () => {
  it("accelerates forward and respects the top speed", () => {
    const moving = drive(resting, { ...idle, throttle: 1 }, 2);
    expect(moving.speed).toBeGreaterThan(5);
    expect(moving.z).toBeLessThan(-1);

    const flatOut = drive(resting, { ...idle, throttle: 1 }, 60);
    expect(flatOut.speed).toBeLessThanOrEqual(
      defaultCarParams.maxSpeed + 0.001,
    );
    expect(flatOut.speed).toBeGreaterThan(defaultCarParams.maxSpeed - 2);
  });

  it("brakes to a stop and then reverses", () => {
    const moving = drive(resting, { ...idle, throttle: 1 }, 3);
    const braking = drive(moving, { ...idle, brake: 1 }, 0.5);
    expect(braking.speed).toBeLessThan(moving.speed);

    const reversing = drive(resting, { ...idle, brake: 1 }, 2);
    expect(reversing.speed).toBeLessThan(0);
    expect(reversing.speed).toBeGreaterThanOrEqual(
      -defaultCarParams.maxReverseSpeed - 0.001,
    );
    expect(reversing.z).toBeGreaterThan(0);
  });

  it("stops without reversing when the handbrake is held", () => {
    const moving = drive(resting, { ...idle, throttle: 1 }, 2);
    const stopped = drive(
      moving,
      { throttle: 0, brake: 0, steer: 0, handbrake: 1 },
      3,
    );
    expect(stopped.speed).toBe(0);

    const reversing = drive(resting, { ...idle, brake: 1 }, 2);
    const fromReverse = drive(
      reversing,
      { throttle: 0, brake: 0, steer: 0, handbrake: 1 },
      3,
    );
    expect(fromReverse.speed).toBe(0);
  });

  it("coasts to a stop without input", () => {
    const moving = drive(resting, { ...idle, throttle: 1 }, 2);
    const coasting = drive(moving, idle, 40);
    expect(coasting.speed).toBe(0);
  });

  it("turns right when steering right while moving forward", () => {
    const moving = drive(resting, { ...idle, throttle: 0.7 }, 1.5);
    const turning = drive(moving, { ...idle, throttle: 0.7, steer: 1 }, 1.5);
    expect(turning.steer).toBeGreaterThan(0);
    expect(turning.heading).toBeLessThan(moving.heading);
    expect(turning.x).toBeGreaterThan(moving.x);
  });

  it("limits steering authority at high speed", () => {
    const fast: CarState = {
      ...resting,
      speed: defaultCarParams.maxSpeed,
      x: 0,
      z: 0,
    };
    const slow = drive({ ...resting, speed: 5 }, { ...idle, steer: 1 }, 0.5);
    const fastTurned = drive(fast, { ...idle, steer: 1 }, 0.5);
    expect(Math.abs(fastTurned.heading - fast.heading)).toBeLessThan(0.4);
    expect(Math.abs(fastTurned.heading - fast.heading)).toBeLessThan(
      Math.abs(slow.heading - resting.heading),
    );
  });

  it("does not turn while stationary", () => {
    const turned = drive(resting, { ...idle, steer: 1 }, 1);
    expect(turned.steer).toBeGreaterThan(0);
    expect(turned.heading).toBe(0);
    expect(turned.speed).toBe(0);
  });

  it("slows down more quickly off road", () => {
    const moving = drive(resting, { ...idle, throttle: 1 }, 4);
    const onRoad = drive(moving, { ...idle, throttle: 0.5 }, 3, true);
    const offRoad = drive(moving, { ...idle, throttle: 0.5 }, 3, false);
    expect(offRoad.speed).toBeLessThan(onRoad.speed);
  });

  it("converts between heading and direction", () => {
    const heading = headingFromDirection(0, -1);
    expect(heading).toBeCloseTo(0, 6);
    const forward = forwardFromHeading(heading);
    expect(forward.x).toBeCloseTo(0, 6);
    expect(forward.z).toBeCloseTo(-1, 6);

    const eastward = forwardFromHeading(headingFromDirection(1, 0));
    expect(eastward.x).toBeCloseTo(1, 6);
    expect(eastward.z).toBeCloseTo(0, 6);
  });

  it("ignores zero dt", () => {
    expect(stepCar(resting, { ...idle, throttle: 1 }, 0)).toBe(resting);
  });
});
