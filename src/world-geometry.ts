import { nearestOnTrack, sampleTrack, type Track } from "./track";

export interface MeshData {
  positions: number[];
  indices: number[];
  uvs: number[];
}

interface Frame {
  x: number;
  y: number;
  z: number;
  tangentX: number;
  tangentZ: number;
}

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const hillNoise = (x: number, z: number) =>
  Math.sin(x * 0.0013 + z * 0.0007) * 0.5 +
  Math.sin(x * 0.0007 - z * 0.0017 + 1.3) * 0.3 +
  Math.sin(x * 0.0031 + z * 0.0023 + 2.1) * 0.2;

const trackFrame = (track: Track, index: number): Frame => {
  const points = track.points;
  const point = points[index]!;
  const previous = points[Math.max(0, index - 1)]!;
  const next = points[Math.min(points.length - 1, index + 1)]!;
  let dx = next.x - previous.x;
  let dz = next.z - previous.z;
  if (dx === 0 && dz === 0) {
    dx = next.x - point.x;
    dz = next.z - point.z;
  }
  const length = Math.hypot(dx, dz) || 1;
  return {
    x: point.x,
    y: point.y,
    z: point.z,
    tangentX: dx / length,
    tangentZ: dz / length,
  };
};

const frameAtDistance = (track: Track, s: number): Frame => {
  const point = sampleTrack(track, s);
  const before = sampleTrack(track, s - 0.5);
  const after = sampleTrack(track, s + 0.5);
  let dx = after.x - before.x;
  let dz = after.z - before.z;
  const length = Math.hypot(dx, dz) || 1;
  if (length === 1 && dx === 0 && dz === 0) dz = -1;
  return {
    x: point.x,
    y: point.y,
    z: point.z,
    tangentX: dx / length,
    tangentZ: dz / length,
  };
};

/**
 * Height of the terrain at a world position. Near the road it sits just below the road
 * surface; further away it rises into the valley sides and Pirin mountain ridges.
 */
const FLAT_CORRIDOR = 260;

export function terrainHeightAt(track: Track, x: number, z: number): number {
  const nearest = nearestOnTrack(track, x, z);
  const roadY = nearest.y;
  const distance = nearest.distance;
  // Keep a wide flat floor around the road. The terrain grid is much coarser than the
  // carriageway, so hills starting near the road can poke through it between grid vertices.
  const rise = smoothstep(FLAT_CORRIDOR, 1600, distance);
  const farRise = smoothstep(1000, 3600, distance);
  const noise = 0.5 + 0.5 * hillNoise(x, z);
  const farNoise = 0.5 + 0.5 * hillNoise(x * 0.45 - 500, z * 0.45 + 200);
  const hills = rise * (120 + 260 * noise) + farRise * (180 + 360 * farNoise);
  const bump =
    0.8 *
    hillNoise(x * 0.03, z * 0.03) *
    smoothstep(FLAT_CORRIDOR, 700, distance);
  return roadY - 0.8 + bump + hills;
}

/** Ground height for the car: road surface on the carriageway, terrain off it. */
export function surfaceHeightAt(track: Track, x: number, z: number): number {
  const nearest = nearestOnTrack(track, x, z);
  const roadY = nearest.y + 0.05;
  const terrainY = terrainHeightAt(track, x, z);
  const blend = smoothstep(
    track.halfWidth - 0.5,
    track.halfWidth + 4,
    nearest.distance,
  );
  return roadY + (terrainY - roadY) * blend;
}

function pushQuad(
  mesh: MeshData,
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  c: { x: number; y: number; z: number },
  d: { x: number; y: number; z: number },
  uvs: [number, number, number, number],
) {
  const base = mesh.positions.length / 3;
  mesh.positions.push(
    a.x,
    a.y,
    a.z,
    b.x,
    b.y,
    b.z,
    c.x,
    c.y,
    c.z,
    d.x,
    d.y,
    d.z,
  );
  mesh.uvs.push(uvs[0], uvs[1], uvs[2], uvs[3], uvs[0], uvs[1], uvs[2], uvs[3]);
  mesh.indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
}

/** Two-lane asphalt ribbon following the track centreline. */
export function buildRoadGeometry(track: Track, lift = 0.05): MeshData {
  const mesh: MeshData = { positions: [], indices: [], uvs: [] };
  const halfWidth = track.halfWidth;
  const rows: { left: number[]; right: number[] }[] = [];

  for (let i = 0; i < track.points.length; i++) {
    const frame = trackFrame(track, i);
    const sideX = -frame.tangentZ;
    const sideZ = frame.tangentX;
    const y = frame.y + lift;
    rows.push({
      left: [frame.x - sideX * halfWidth, y, frame.z - sideZ * halfWidth],
      right: [frame.x + sideX * halfWidth, y, frame.z + sideZ * halfWidth],
    });
  }

  const point = (
    row: { left: number[]; right: number[] },
    side: "left" | "right",
  ) => {
    const values = row[side];
    return { x: values[0]!, y: values[1]!, z: values[2]! };
  };

  for (let i = 0; i < rows.length - 1; i++) {
    const row = rows[i]!;
    const nextRow = rows[i + 1]!;
    const a = track.points[i]!;
    const b = track.points[i + 1]!;
    const v0 = a.s / 8;
    const v1 = b.s / 8;
    pushQuad(
      mesh,
      point(row, "left"),
      point(row, "right"),
      point(nextRow, "left"),
      point(nextRow, "right"),
      [0, v0, 1, v1],
    );
  }

  return mesh;
}

function pushStripe(
  mesh: MeshData,
  track: Track,
  s0: number,
  s1: number,
  lateral: number,
  width: number,
  yOffset: number,
) {
  const step = 3;
  const samples: Frame[] = [];
  for (let s = s0; s < s1; s += step) samples.push(frameAtDistance(track, s));
  samples.push(frameAtDistance(track, s1));

  const verlet: {
    left: { x: number; y: number; z: number };
    right: { x: number; y: number; z: number };
  }[] = [];
  for (const frame of samples) {
    const sideX = -frame.tangentZ;
    const sideZ = frame.tangentX;
    const cx = frame.x + sideX * lateral;
    const cz = frame.z + sideZ * lateral;
    const y = frame.y + yOffset;
    verlet.push({
      left: {
        x: cx - sideX * width * 0.5,
        y,
        z: cz - sideZ * width * 0.5,
      },
      right: {
        x: cx + sideX * width * 0.5,
        y,
        z: cz + sideZ * width * 0.5,
      },
    });
  }

  for (let i = 0; i < verlet.length - 1; i++) {
    const a = verlet[i]!;
    const b = verlet[i + 1]!;
    pushQuad(mesh, a.left, a.right, b.left, b.right, [0, 0, 1, 1]);
  }
}

/** Solid edge lines and a dashed centre line painted above the road. */
export function buildLaneMarkings(track: Track): MeshData {
  const mesh: MeshData = { positions: [], indices: [], uvs: [] };
  const edgeInset = track.halfWidth - 0.35;
  pushStripe(mesh, track, 0, track.length, -edgeInset, 0.14, 0.07);
  pushStripe(mesh, track, 0, track.length, edgeInset, 0.14, 0.07);

  const dashLength = 3.2;
  const gapLength = 6.4;
  const cycle = dashLength + gapLength;
  for (let s = 0; s + dashLength < track.length; s += cycle) {
    pushStripe(mesh, track, s, s + dashLength, 0, 0.16, 0.08);
  }
  return mesh;
}

/** Terrain grid around the whole track, with the road corridor cut flat. */
export function buildTerrainGeometry(
  track: Track,
  options: { resolution?: number; margin?: number } = {},
): MeshData & { resolution: number; margin: number } {
  const resolution = options.resolution ?? 180;
  const margin = options.margin ?? 3200;
  const minX = track.minX - margin;
  const maxX = track.maxX + margin;
  const minZ = track.minZ - margin;
  const maxZ = track.maxZ + margin;
  const nx = resolution + 1;
  const nz = resolution + 1;
  const stepX = (maxX - minX) / resolution;
  const stepZ = (maxZ - minZ) / resolution;

  const mesh: MeshData = { positions: [], indices: [], uvs: [] };
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const x = minX + ix * stepX;
      const z = minZ + iz * stepZ;
      mesh.positions.push(x, terrainHeightAt(track, x, z), z);
      mesh.uvs.push(ix / resolution, iz / resolution);
    }
  }

  for (let iz = 0; iz < resolution; iz++) {
    for (let ix = 0; ix < resolution; ix++) {
      const a = iz * nx + ix;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      // Winding matches an upward-facing surface in PlayCanvas' right-handed space.
      mesh.indices.push(a, b, c, b, d, c);
    }
  }

  return { ...mesh, resolution, margin };
}
