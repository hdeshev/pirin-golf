import { track, type RouteStatus } from "./track";

export interface HudState {
  speed: number;
  x: number;
  z: number;
  heading: number;
  status: RouteStatus;
}

export interface Hud {
  update(state: HudState): void;
}

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`HUD element ${selector} not found`);
  }
  return element;
}

interface MapLabel {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlaps(a: MapLabel, b: MapLabel) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function createMinimap() {
  const canvas = requireElement<HTMLCanvasElement>("#minimap");
  const W = canvas.width;
  const H = canvas.height;
  const pad = 40;

  let minX = track.minX;
  let maxX = track.maxX;
  let minZ = track.minZ;
  let maxZ = track.maxZ;
  for (const place of track.places) {
    minX = Math.min(minX, place.x);
    maxX = Math.max(maxX, place.x);
    minZ = Math.min(minZ, place.z);
    maxZ = Math.max(maxZ, place.z);
  }

  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxZ - minZ);
  const scale = Math.min((W - pad * 2) / width, (H - pad * 2) / height);
  const offsetX = (W - width * scale) / 2 - minX * scale;
  const offsetY = (H - height * scale) / 2 - minZ * scale;
  const mapPoint = (x: number, z: number): [number, number] => [
    x * scale + offsetX,
    z * scale + offsetY,
  ];

  const routePoints = track.points.map((point) => mapPoint(point.x, point.z));
  const waypointDots = track.waypoints
    .map((waypoint) => {
      const point = track.points[waypoint.pointIndex];
      return point
        ? { label: waypoint.name, pos: mapPoint(point.x, point.z) }
        : null;
    })
    .filter(
      (item): item is { label: string; pos: [number, number] } => item !== null,
    );
  const placeDots = track.places.map((place) => ({
    label: place.mapLabel,
    pos: mapPoint(place.x, place.z),
  }));

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Minimap context not available");
  }

  const drawLabel = (
    text: string,
    px: number,
    py: number,
    placed: MapLabel[],
  ) => {
    ctx.font = "600 20px system-ui, sans-serif";
    const textWidth = ctx.measureText(text).width;
    const textHeight = 24;
    const candidates = [
      { align: "left" as const, lx: px + 12, ly: py },
      { align: "right" as const, lx: px - 12, ly: py },
      { align: "left" as const, lx: px + 12, ly: py + 20 },
      { align: "right" as const, lx: px - 12, ly: py + 20 },
      { align: "center" as const, lx: px, ly: py - 20 },
      { align: "left" as const, lx: px + 12, ly: py - 20 },
      { align: "right" as const, lx: px - 12, ly: py - 20 },
    ];

    for (const candidate of candidates) {
      const boxX =
        candidate.align === "left"
          ? candidate.lx
          : candidate.align === "right"
            ? candidate.lx - textWidth
            : candidate.lx - textWidth / 2;
      const box: MapLabel = {
        x: boxX,
        y: candidate.ly - textHeight / 2,
        width: textWidth,
        height: textHeight,
      };
      const inside =
        box.x >= 4 &&
        box.y >= 4 &&
        box.x + box.width <= W - 4 &&
        box.y + box.height <= H - 4;
      if (!inside || placed.some((other) => overlaps(box, other))) continue;

      placed.push(box);
      ctx.textAlign = candidate.align;
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(5, 10, 14, 0.9)";
      ctx.strokeText(text, candidate.lx, candidate.ly);
      ctx.fillStyle = "#f3f8fb";
      ctx.fillText(text, candidate.lx, candidate.ly);
      return;
    }
  };

  return {
    draw(x: number, z: number, heading: number) {
      ctx.clearRect(0, 0, W, H);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      ctx.beginPath();
      for (let i = 0; i < routePoints.length; i++) {
        const point = routePoints[i]!;
        if (i === 0) ctx.moveTo(point[0], point[1]);
        else ctx.lineTo(point[0], point[1]);
      }
      ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = "#e9eff5";
      ctx.lineWidth = 6;
      ctx.stroke();

      const placed: MapLabel[] = [];

      for (const dot of waypointDots) {
        ctx.beginPath();
        ctx.arc(dot.pos[0], dot.pos[1], 6, 0, Math.PI * 2);
        ctx.fillStyle = "#0b1116";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(dot.pos[0], dot.pos[1], 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd35a";
        ctx.fill();
      }
      for (const dot of waypointDots) {
        drawLabel(dot.label, dot.pos[0], dot.pos[1], placed);
      }

      for (const dot of placeDots) {
        ctx.save();
        ctx.translate(dot.pos[0], dot.pos[1]);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#ff9a3c";
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#0b1116";
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.restore();
      }
      for (const dot of placeDots) {
        drawLabel(dot.label, dot.pos[0], dot.pos[1], placed);
      }

      const [carX, carY] = mapPoint(x, z);
      const forwardX = -Math.sin(heading);
      const forwardZ = -Math.cos(heading);
      ctx.save();
      ctx.translate(carX, carY);
      ctx.rotate(Math.atan2(forwardZ, forwardX));
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, 9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, -9);
      ctx.closePath();
      ctx.fillStyle = "#ff5b3d";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.restore();
    },
  };
}

export function createHud(): Hud {
  const speedValue = requireElement("#speed-value");
  const progressFill = requireElement("#progress-fill");
  const nextWaypoint = requireElement("#next-waypoint");
  const minimap = createMinimap();

  let lastSpeed = "";
  let lastNext = "";

  return {
    update(state) {
      const kmh = Math.round(Math.abs(state.speed) * 3.6).toString();
      if (kmh !== lastSpeed) {
        lastSpeed = kmh;
        speedValue.textContent = kmh;
      }

      progressFill.style.width = `${(state.status.progress * 100).toFixed(1)}%`;

      const next = state.status.nextWaypoint
        ? `Next: ${state.status.nextWaypoint.name} · ${(state.status.distanceToNext / 1000).toFixed(1)} km`
        : "Hotel Terra reached";
      if (next !== lastNext) {
        lastNext = next;
        nextWaypoint.textContent = next;
      }

      minimap.draw(state.x, state.z, state.heading);
    },
  };
}
