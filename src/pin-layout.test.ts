import { describe, expect, it } from "vitest";
import { computePinPlacements } from "./pin-layout";
import { nearestOnTrack, track } from "./track";
import { surfaceHeightAt } from "./world-geometry";

describe("pin placements", () => {
  it("places one pin for every waypoint and named place", () => {
    const placements = computePinPlacements(track);
    expect(placements).toHaveLength(
      track.waypoints.length + track.places.length,
    );
    const names = placements.map((placement) => placement.name);
    expect(names).toContain("Predela");
    expect(names).toContain("Razlog");
    expect(names).toContain("Bansko");
    expect(names).toContain("Pirin Golf");
    expect(names).toContain("Hotel Terra");
    expect(names).toContain("Hotel Murite");
    expect(names).toContain("Bansko Ski Lift");
    expect(names).toContain("Predela-Razlog / Pirin Golf crossing");
  });

  it("puts every pin on the road shoulder at ground height", () => {
    for (const placement of computePinPlacements(track)) {
      const nearest = nearestOnTrack(track, placement.x, placement.z);
      if (nearest.distance <= track.halfWidth + 0.5) {
        throw new Error(
          `pin ${placement.name} landed on road at ${nearest.distance}`,
        );
      }
      expect(nearest.distance).toBeGreaterThan(track.halfWidth + 0.5);
      expect(nearest.distance).toBeLessThanOrEqual(track.halfWidth + 2);
      expect(placement.y).toBeCloseTo(
        surfaceHeightAt(track, placement.x, placement.z),
        5,
      );
    }
  });

  it("separates place pins that share a waypoint location", () => {
    const placements = computePinPlacements(track);
    const bansko = placements.find((p) => p.name === "Bansko")!;
    const lift = placements.find((p) => p.name === "Bansko Ski Lift")!;
    const banskoS = nearestOnTrack(track, bansko.x, bansko.z).s;
    const liftS = nearestOnTrack(track, lift.x, lift.z).s;
    expect(Math.abs(banskoS - liftS)).toBeGreaterThan(75);
  });
});
