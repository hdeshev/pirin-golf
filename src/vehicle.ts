export interface CarState {
  /** World X in metres. */
  x: number;
  /** World Z in metres. */
  z: number;
  /** Yaw in radians. 0 faces -Z; positive turns left. */
  heading: number;
  /** Signed forward speed in metres per second. */
  speed: number;
  /** Current steering input, -1 full left to 1 full right. */
  steer: number;
}

export interface CarInput {
  /** Forward throttle, 0..1. */
  throttle: number;
  /** Brake / reverse, 0..1. */
  brake: number;
  /** Steering, -1 left to 1 right. */
  steer: number;
  /** Stop brake that slows to zero without engaging reverse, 0..1. */
  handbrake?: number;
}

export interface CarParams {
  maxSpeed: number;
  maxReverseSpeed: number;
  engineAcceleration: number;
  brakeDeceleration: number;
  reverseAcceleration: number;
  drag: number;
  rollingResistance: number;
  maxSteerAngle: number;
  /** Reduces steering lock as speed rises so high-speed input stays controllable. */
  steerSpeedFalloff: number;
  steerRate: number;
  steerReturnRate: number;
  wheelBase: number;
  offRoadMaxSpeed: number;
  offRoadDrag: number;
}

export const defaultCarParams: CarParams = {
  maxSpeed: 36,
  maxReverseSpeed: 10,
  engineAcceleration: 8,
  brakeDeceleration: 14,
  reverseAcceleration: 4,
  drag: 0.0005,
  rollingResistance: 0.35,
  maxSteerAngle: 0.55,
  steerSpeedFalloff: 0.01,
  steerRate: 3.2,
  steerReturnRate: 4.5,
  wheelBase: 2.7,
  offRoadMaxSpeed: 12,
  offRoadDrag: 2.5,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const moveToward = (value: number, target: number, maxDelta: number) => {
  if (value < target) return Math.min(target, value + maxDelta);
  return Math.max(target, value - maxDelta);
};

export function headingFromDirection(
  tangentX: number,
  tangentZ: number,
): number {
  return Math.atan2(-tangentX, -tangentZ);
}

export function forwardFromHeading(heading: number): {
  x: number;
  z: number;
} {
  return { x: -Math.sin(heading), z: -Math.cos(heading) };
}

/** Advance the car by one step. Large dt values are clamped to stay stable. */
export function stepCar(
  state: CarState,
  input: CarInput,
  dt: number,
  params: CarParams = defaultCarParams,
  onRoad = true,
): CarState {
  const step = Math.min(Math.max(dt, 0), 0.05);
  if (step === 0) return state;

  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const handbrake = clamp(input.handbrake ?? 0, 0, 1);
  const targetSteer = clamp(input.steer, -1, 1);
  const steerRate =
    targetSteer === 0 ? params.steerReturnRate : params.steerRate;
  const steer = moveToward(state.steer, targetSteer, steerRate * step);

  let speed = state.speed;

  if (throttle > 0) {
    if (speed < -0.2) {
      speed = Math.min(0, speed + params.brakeDeceleration * throttle * step);
    } else {
      const ratio = Math.max(0, speed / params.maxSpeed);
      const headroom = Math.max(0, 1 - ratio * ratio * ratio * ratio);
      const acceleration = params.engineAcceleration * throttle * headroom;
      speed = Math.min(params.maxSpeed, speed + acceleration * step);
    }
  }

  if (brake > 0) {
    if (speed > 0.2) {
      speed = Math.max(0, speed - params.brakeDeceleration * brake * step);
    } else {
      speed = Math.max(
        -params.maxReverseSpeed,
        speed - params.reverseAcceleration * brake * step,
      );
    }
  }

  if (handbrake > 0) {
    speed = moveToward(speed, 0, params.brakeDeceleration * handbrake * step);
  }

  const dragDecel = params.rollingResistance + params.drag * speed * speed;
  speed = moveToward(speed, 0, dragDecel * step);

  if (!onRoad) {
    const excess = Math.max(0, Math.abs(speed) - params.offRoadMaxSpeed);
    const offRoadDecel =
      params.offRoadDrag * (excess + Math.abs(speed) * 0.05) * step;
    speed = moveToward(speed, 0, offRoadDecel);
  }

  const steerAngle =
    (steer * params.maxSteerAngle) /
    (1 + params.steerSpeedFalloff * speed * speed);
  const yawRate = (-speed * Math.tan(steerAngle)) / params.wheelBase;
  const heading = state.heading + yawRate * step;
  const forward = forwardFromHeading(heading);

  return {
    x: state.x + forward.x * speed * step,
    z: state.z + forward.z * speed * step,
    heading,
    speed,
    steer,
  };
}
