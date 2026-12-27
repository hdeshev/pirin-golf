import {
  nearestOnTrack,
  sampleTrack,
  type Track,
  type TrackSample,
} from "./track";
import { surfaceHeightAt } from "./world-geometry";

export type PinKind = "waypoint" | "place";

export interface PinPlacement {
  name: string;
  label: string;
  kind: PinKind;
  x: number;
  y: number;
  z: number;
}

const SHOULDER_OFFSET = 1.4;

type ShoulderRef = Pick<TrackSample, "x" | "z" | "tangentX" | "tangentZ">;

function chooseShoulder(
  track: Track,
  nearest: ShoulderRef,
  preferredSide: 1 | -1,
): { x: number; z: number } {
  const sideX = -nearest.tangentZ;
  const sideZ = nearest.tangentX;
  const baseOffset = track.halfWidth + SHOULDER_OFFSET;

  const angles = [0, 35, -35, 70, -70, 110, -110, 180];
  for (const extra of [0, 3, 6, 10]) {
    const offset = baseOffset + extra;
    for (const angle of angles) {
      const radians = (angle * Math.PI) / 180;
      const dirX =
        sideX * Math.cos(radians) + nearest.tangentX * Math.sin(radians);
      const dirZ =
        sideZ * Math.cos(radians) + nearest.tangentZ * Math.sin(radians);
      const x = nearest.x + dirX * preferredSide * offset;
      const z = nearest.z + dirZ * preferredSide * offset;
      const check = nearestOnTrack(track, x, z);
      if (check.distance > track.halfWidth + 0.8) {
        return { x, z };
      }
    }
  }

  const fallbackOffset = baseOffset + 10;
  return {
    x: nearest.x + sideX * preferredSide * fallbackOffset,
    z: nearest.z + sideZ * preferredSide * fallbackOffset,
  };
}

/** Roadside positions for a pin at every waypoint and place. */
export function computePinPlacements(track: Track): PinPlacement[] {
  const placements: PinPlacement[] = [];

  for (const waypoint of track.waypoints) {
    const point = track.points[waypoint.pointIndex];
    if (!point) continue;
    const nearest = nearestOnTrack(track, point.x, point.z);
    const { x, z } = chooseShoulder(track, nearest, 1);
    placements.push({
      name: waypoint.name,
      label: waypoint.name,
      kind: "waypoint",
      x,
      y: surfaceHeightAt(track, x, z),
      z,
    });
  }

  for (const place of track.places) {
    const origin = nearestOnTrack(track, place.x, place.z);
    let nearest: ShoulderRef = origin;
    const nearWaypoint = track.waypoints.some(
      (waypoint) => Math.abs(waypoint.s - origin.s) < 80,
    );
    if (nearWaypoint) {
      const s = Math.min(track.length - 5, origin.s + 120);
      const point = sampleTrack(track, s);
      const before = sampleTrack(track, s - 2);
      const after = sampleTrack(track, s + 2);
      const dx = after.x - before.x;
      const dz = after.z - before.z;
      const length = Math.hypot(dx, dz) || 1;
      nearest = {
        x: point.x,
        z: point.z,
        tangentX: dx / length,
        tangentZ: dz / length,
      };
    }
    const { x, z } = chooseShoulder(track, nearest, -1);
    placements.push({
      name: place.name,
      label: place.mapLabel,
      kind: "place",
      x,
      y: surfaceHeightAt(track, x, z),
      z,
    });
  }

  return placements;
}
