import { describe, expect, it } from "vitest";
import {
  buildTrack,
  latLonToWorld,
  nearestOnTrack,
  routeStatus,
  sampleTrack,
  track,
} from "./track";

describe("OSM track", () => {
  it("follows the road from Predela through Razlog and Bansko to Hotel Terra", () => {
    expect(track.waypoints.map((waypoint) => waypoint.name)).toEqual([
      "Predela",
      "Razlog",
      "Bansko",
      "Pirin Golf",
      "Hotel Terra",
    ]);
    const distances = track.waypoints.map((waypoint) => waypoint.s);
    for (let i = 1; i < distances.length; i++) {
      expect(distances[i]!).toBeGreaterThan(distances[i - 1]!);
    }
    expect(track.length).toBeGreaterThan(25_000);
    expect(track.length).toBeLessThan(33_000);
  });

  it("spawns 4 km downhill from Predela towards Razlog", () => {
    expect(track.startS).toBe(4000);
    const spawn = sampleTrack(track, track.startS);
    expect(spawn.s).toBe(4000);
    expect(spawn.elevationM).toBeCloseTo(900.5, 0);
    expect(spawn.lat).toBeCloseTo(41.8748, 3);
    expect(spawn.lon).toBeCloseTo(23.4144, 3);
  });

  it("includes the named places on the map", () => {
    const names = track.places.map((place) => place.name);
    expect(names).toContain("Hotel Murite");
    expect(names).toContain("Bansko Ski Lift");
    expect(names).toContain("Predela-Razlog / Pirin Golf crossing");
    expect(track.waypoints.map((waypoint) => waypoint.name)).toContain(
      "Hotel Terra",
    );
    for (const place of track.places) {
      const world = latLonToWorld(track, place.lat, place.lon);
      expect(place.x).toBeCloseTo(world.x, 3);
      expect(place.z).toBeCloseTo(world.z, 3);
    }
  });

  it("starts at Predela pass and ends at Hotel Terra", () => {
    const first = track.points[0]!;
    const last = track.points.at(-1)!;
    expect(first.lat).toBeCloseTo(41.88398, 4);
    expect(first.lon).toBeCloseTo(23.369128, 4);
    expect(first.elevationM).toBe(1140);
    expect(last.lat).toBeCloseTo(41.857157, 4);
    expect(last.lon).toBeCloseTo(23.413832, 4);
    expect(last.elevationM).toBe(859);
  });

  it("projects every track point into local metres at the same spot", () => {
    for (const point of track.points) {
      const world = latLonToWorld(
        track,
        point.lat,
        point.lon,
        point.elevationM,
      );
      expect(world.x).toBeCloseTo(point.x, 3);
      expect(world.y).toBeCloseTo(point.y, 6);
      expect(world.z).toBeCloseTo(point.z, 3);
    }
  });

  it("measures distance along the track", () => {
    for (let i = 1; i < track.points.length; i++) {
      const previous = track.points[i - 1]!;
      const point = track.points[i]!;
      const step = Math.hypot(point.x - previous.x, point.z - previous.z);
      expect(point.s - previous.s).toBeCloseTo(step, 3);
    }
  });

  it("finds the nearest centreline point and lateral offset", () => {
    const a = track.points[10]!;
    const b = track.points[11]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const normalX = -dz / length;
    const normalZ = dx / length;

    const onLine = nearestOnTrack(track, a.x, a.z);
    expect(onLine.distance).toBeCloseTo(0, 4);
    expect(onLine.s).toBeCloseTo(a.s, 3);

    const right = nearestOnTrack(
      track,
      (a.x + b.x) / 2 + normalX * 7,
      (a.z + b.z) / 2 + normalZ * 7,
    );
    expect(right.distance).toBeCloseTo(7, 3);
    expect(Math.abs(right.lateral)).toBeCloseTo(7, 3);
  });

  it("samples the centreline by distance", () => {
    const start = sampleTrack(track, 0);
    expect(start.s).toBe(0);
    expect(start.x).toBeCloseTo(track.points[0]!.x, 6);

    const middle = sampleTrack(track, track.length / 2);
    const nearest = nearestOnTrack(track, middle.x, middle.z);
    expect(nearest.distance).toBeLessThan(0.01);
    expect(nearest.s).toBeCloseTo(track.length / 2, 1);

    const end = sampleTrack(track, track.length + 1000);
    expect(end.s).toBe(track.length);
    expect(end.x).toBeCloseTo(track.points.at(-1)!.x, 6);
  });

  it("reports route progress and the next waypoint", () => {
    const start = routeStatus(track, 0);
    expect(start.progress).toBe(0);
    expect(start.nextWaypoint?.name).toBe("Razlog");
    expect(start.distanceToNext).toBeCloseTo(track.waypoints[1]!.s, 3);

    const mid = routeStatus(track, track.waypoints[1]!.s + 100);
    expect(mid.nextWaypoint?.name).toBe("Bansko");

    const end = routeStatus(track, track.length);
    expect(end.progress).toBe(1);
    expect(end.nextWaypoint).toBeNull();
    expect(end.distanceToNext).toBe(0);
  });

  it("rejects a track with fewer than two points", () => {
    expect(() =>
      buildTrack({
        name: "bad",
        source: "test",
        waypoints: [],
        points: [[41.8, 23.4, 800]],
      }),
    ).toThrow();
  });
});
