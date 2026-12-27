import rawTrack from "./track-data.json";

export interface RawTrackPoint {
  readonly 0: number;
  readonly 1: number;
  readonly 2: number;
}

export interface RawTrackWaypoint {
  name: string;
  pointIndex: number;
  lat: number;
  lon: number;
  elevationM: number;
}

export interface RawTrackPlace {
  name: string;
  mapLabel?: string;
  lat: number;
  lon: number;
}

export interface TrackData {
  name: string;
  source: string;
  startS?: number;
  waypoints: RawTrackWaypoint[];
  points: [number, number, number][];
  places?: RawTrackPlace[];
}

export interface TrackPoint {
  /** Easting in metres from the track origin. */
  x: number;
  /** Height in metres above the lowest point of the track. */
  y: number;
  /** Southing in metres from the track origin. PlayCanvas forward is -Z. */
  z: number;
  lat: number;
  lon: number;
  elevationM: number;
  /** Distance along the track in metres. */
  s: number;
}

export interface TrackWaypoint {
  name: string;
  pointIndex: number;
  s: number;
}

export interface TrackPlace {
  name: string;
  mapLabel: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
}

export interface Track {
  name: string;
  source: string;
  /** Spawn distance along the track in metres. */
  startS: number;
  points: TrackPoint[];
  waypoints: TrackWaypoint[];
  places: TrackPlace[];
  length: number;
  halfWidth: number;
  originLat: number;
  originLon: number;
  baseElevationM: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TrackSample {
  index: number;
  /** Closest point on the centreline. */
  x: number;
  y: number;
  z: number;
  /** Signed lateral offset, positive to the right of the driving direction. */
  lateral: number;
  /** Unsigned distance from the centreline. */
  distance: number;
  /** Distance along the track to the closest point. */
  s: number;
  /** Unit tangent in XZ pointing along increasing s. */
  tangentX: number;
  tangentZ: number;
}

const METRES_PER_DEGREE_LAT = 111_320;

export function buildTrack(
  data: TrackData,
  options: { halfWidth?: number } = {},
): Track {
  const rawPoints = data.points;
  if (rawPoints.length < 2) {
    throw new Error("Track needs at least two points");
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minElevation = Infinity;
  let maxElevation = -Infinity;
  for (const [lat, lon, elevation] of rawPoints) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
    minElevation = Math.min(minElevation, elevation);
    maxElevation = Math.max(maxElevation, elevation);
  }

  const originLat = (minLat + maxLat) / 2;
  const originLon = (minLon + maxLon) / 2;
  const metresPerDegreeLon =
    METRES_PER_DEGREE_LAT * Math.cos((originLat * Math.PI) / 180);

  const points: TrackPoint[] = [];
  let s = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < rawPoints.length; i++) {
    const raw = rawPoints[i];
    if (!raw) continue;
    const [lat, lon, elevationM] = raw;
    const x = (lon - originLon) * metresPerDegreeLon;
    const z = -(lat - originLat) * METRES_PER_DEGREE_LAT;
    const y = elevationM - minElevation;

    if (i > 0) {
      const previous = points[i - 1];
      if (previous) {
        s += Math.hypot(x - previous.x, z - previous.z);
      }
    }

    points.push({ x, y, z, lat, lon, elevationM, s });
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }

  const waypoints: TrackWaypoint[] = data.waypoints.map((waypoint) => {
    const point = points[waypoint.pointIndex];
    if (!point) {
      throw new Error(`Waypoint ${waypoint.name} has no track point`);
    }
    return {
      name: waypoint.name,
      pointIndex: waypoint.pointIndex,
      s: point.s,
    };
  });

  const places: TrackPlace[] = (data.places ?? []).map((place) => ({
    name: place.name,
    mapLabel: place.mapLabel ?? place.name,
    lat: place.lat,
    lon: place.lon,
    x: (place.lon - originLon) * metresPerDegreeLon,
    z: -(place.lat - originLat) * METRES_PER_DEGREE_LAT,
  }));

  return {
    name: data.name,
    source: data.source,
    startS: Math.max(0, Math.min(s, data.startS ?? 0)),
    points,
    waypoints,
    places,
    length: s,
    halfWidth: options.halfWidth ?? 4,
    originLat,
    originLon,
    baseElevationM: minElevation,
    minX,
    maxX,
    minZ,
    maxZ,
  };
}

/**
 * Project a latitude/longitude pair into the same local XZ space as the track.
 * Elevation is supplied separately because OSM carries no height data.
 */
export function latLonToWorld(
  track: Track,
  lat: number,
  lon: number,
  elevationM = track.baseElevationM,
): { x: number; y: number; z: number } {
  const metresPerDegreeLon =
    METRES_PER_DEGREE_LAT * Math.cos((track.originLat * Math.PI) / 180);
  return {
    x: (lon - track.originLon) * metresPerDegreeLon,
    y: elevationM - track.baseElevationM,
    z: -(lat - track.originLat) * METRES_PER_DEGREE_LAT,
  };
}

/** Find the closest point on the track centreline to a world XZ position. */
export function nearestOnTrack(
  track: Track,
  x: number,
  z: number,
): TrackSample {
  let bestDistanceSq = Infinity;
  let best: TrackSample = {
    index: 0,
    x: 0,
    y: 0,
    z: 0,
    lateral: 0,
    distance: Infinity,
    s: 0,
    tangentX: 0,
    tangentZ: -1,
  };

  const points = track.points;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    const t =
      lengthSq === 0
        ? 0
        : Math.max(
            0,
            Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq),
          );
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const pz = a.z + dz * t;
    const ox = x - px;
    const oz = z - pz;
    const distanceSq = ox * ox + oz * oz;
    if (distanceSq >= bestDistanceSq) continue;

    const segmentLength = Math.sqrt(lengthSq);
    const tangentX = segmentLength === 0 ? 0 : dx / segmentLength;
    const tangentZ = segmentLength === 0 ? -1 : dz / segmentLength;
    // Positive lateral is to the right of the tangent: cross(tangent, offset).
    const lateral = tangentX * oz - tangentZ * ox;

    bestDistanceSq = distanceSq;
    best = {
      index: i,
      x: px,
      y: py,
      z: pz,
      lateral,
      distance: Math.sqrt(distanceSq),
      s: a.s + (b.s - a.s) * t,
      tangentX,
      tangentZ,
    };
  }

  return best;
}

/** Sample the centreline at a distance along the track. */
export function sampleTrack(track: Track, s: number): TrackPoint {
  const clamped = Math.max(0, Math.min(track.length, s));
  const points = track.points;
  let low = 0;
  let high = points.length - 1;
  while (low < high - 1) {
    const mid = (low + high) >> 1;
    const point = points[mid];
    if (point && point.s <= clamped) low = mid;
    else high = mid;
  }
  const a = points[low] ?? points[0];
  const b = points[high] ?? a;
  if (!a) {
    throw new Error("Track has no points");
  }
  if (!b || b.s <= a.s) return a;
  const t = (clamped - a.s) / (b.s - a.s);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    lat: a.lat + (b.lat - a.lat) * t,
    lon: a.lon + (b.lon - a.lon) * t,
    elevationM: a.elevationM + (b.elevationM - a.elevationM) * t,
    s: clamped,
  };
}

export interface RouteStatus {
  /** Completed fraction of the track, 0..1. */
  progress: number;
  /** Next waypoint ahead of the car, or null after the last one. */
  nextWaypoint: TrackWaypoint | null;
  /** Distance to the next waypoint in metres, or 0 when finished. */
  distanceToNext: number;
}

/** Progress and next named waypoint at a distance along the track. */
export function routeStatus(track: Track, s: number): RouteStatus {
  const clamped = Math.max(0, Math.min(track.length, s));
  const nextWaypoint =
    track.waypoints.find((waypoint) => waypoint.s > clamped + 25) ?? null;
  return {
    progress: track.length === 0 ? 1 : clamped / track.length,
    nextWaypoint,
    distanceToNext: nextWaypoint ? Math.max(0, nextWaypoint.s - clamped) : 0,
  };
}

export const track: Track = buildTrack(rawTrack as TrackData);
