import { describe, expect, it } from "vitest";
import { nearestOnTrack, track } from "./track";
import {
  buildLaneMarkings,
  buildRoadGeometry,
  buildTerrainGeometry,
  surfaceHeightAt,
  terrainHeightAt,
} from "./world-geometry";

describe("road geometry", () => {
  it("creates a two-sided ribbon along every track segment", () => {
    const road = buildRoadGeometry(track);
    expect(road.positions.length).toBe((track.points.length - 1) * 4 * 3);
    expect(road.indices.length).toBe((track.points.length - 1) * 6);

    for (let i = 0; i < road.positions.length; i += 3) {
      const x = road.positions[i]!;
      const z = road.positions[i + 2]!;
      const nearest = nearestOnTrack(track, x, z);
      expect(nearest.distance).toBeLessThanOrEqual(track.halfWidth + 0.01);
    }
  });

  it("paints edge lines and centre dashes inside the road width", () => {
    const markings = buildLaneMarkings(track);
    expect(markings.positions.length).toBeGreaterThan(1000);
    expect(markings.indices.length).toBeGreaterThan(1000);
    expect(markings.indices.length % 6).toBe(0);

    for (let i = 0; i < markings.positions.length; i += 3) {
      const x = markings.positions[i]!;
      const z = markings.positions[i + 2]!;
      const nearest = nearestOnTrack(track, x, z);
      expect(nearest.distance).toBeLessThan(track.halfWidth);
    }
  });

  it("keeps terrain below the road corridor and raises mountains away from it", () => {
    const start = track.points[0]!;
    const near = terrainHeightAt(track, start.x, start.z);
    expect(near).toBeLessThan(start.y);

    const farX = track.minX - 2500;
    const farZ = track.minZ - 2500;
    const nearestFar = nearestOnTrack(track, farX, farZ);
    const far = terrainHeightAt(track, farX, farZ);
    expect(nearestFar.distance).toBeGreaterThan(2000);
    expect(far).toBeGreaterThan(nearestFar.y + 100);
  });

  it("uses the road surface on the carriageway and terrain off it", () => {
    const point = track.points[20]!;
    expect(surfaceHeightAt(track, point.x, point.z)).toBeCloseTo(
      point.y + 0.05,
      4,
    );

    const farX = track.minX - 2500;
    const farZ = track.minZ - 2500;
    expect(surfaceHeightAt(track, farX, farZ)).toBeCloseTo(
      terrainHeightAt(track, farX, farZ),
      4,
    );
  });

  it("builds a terrain grid covering the track with a margin", () => {
    const terrain = buildTerrainGeometry(track, { resolution: 8, margin: 500 });
    expect(terrain.positions.length).toBe(9 * 9 * 3);
    expect(terrain.indices.length).toBe(8 * 8 * 6);

    const xs: number[] = [];
    const zs: number[] = [];
    for (let i = 0; i < terrain.positions.length; i += 3) {
      xs.push(terrain.positions[i]!);
      zs.push(terrain.positions[i + 2]!);
    }
    expect(Math.min(...xs)).toBeCloseTo(track.minX - 500, 3);
    expect(Math.max(...xs)).toBeCloseTo(track.maxX + 500, 3);
    expect(Math.min(...zs)).toBeCloseTo(track.minZ - 500, 3);
    expect(Math.max(...zs)).toBeCloseTo(track.maxZ + 500, 3);
  });
});
