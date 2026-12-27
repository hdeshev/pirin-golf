export interface BallState {
  /** Center height of the ball. */
  y: number;
  /** Vertical velocity, positive upward. */
  vy: number;
}

export interface BounceParams {
  gravity: number;
  floorY: number;
  radius: number;
  /** Fraction of speed kept after each bounce, 0..1. */
  restitution: number;
  /** Bounce speed below which the ball settles on the floor. */
  restSpeed: number;
}

export const defaultBounceParams: BounceParams = {
  gravity: 9.81,
  floorY: 0,
  radius: 1,
  restitution: 0.75,
  restSpeed: 0.5,
};

/** Advance the ball by one step. Large dt values are clamped to stay stable. */
export function stepBall(
  state: BallState,
  dt: number,
  params: BounceParams = defaultBounceParams,
): BallState {
  const step = Math.min(Math.max(dt, 0), 0.05);
  const { gravity, floorY, radius, restitution, restSpeed } = params;
  const floorCenter = floorY + radius;

  let vy = state.vy - gravity * step;
  let y = state.y + vy * step;

  if (y <= floorCenter && vy <= 0) {
    y = floorCenter;
    vy = Math.abs(vy) < restSpeed ? 0 : -vy * restitution;
  }

  return { y, vy };
}
