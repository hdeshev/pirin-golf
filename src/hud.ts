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

function createMinimap() {
  const canvas = requireElement<HTMLCanvasElement>("#minimap");
  const W = canvas.width;
  const H = canvas.height;
  const pad = 28;
  const width = Math.max(1, track.maxX - track.minX);
  const height = Math.max(1, track.maxZ - track.minZ);
  const scale = Math.min((W - pad * 2) / width, (H - pad * 2) / height);
  const offsetX = (W - width * scale) / 2 - track.minX * scale;
  const offsetY = (H - height * scale) / 2 - track.minZ * scale;
  const mapPoint = (x: number, z: number): [number, number] => [
    x * scale + offsetX,
    z * scale + offsetY,
  ];

  const routePoints = track.points.map((point) => mapPoint(point.x, point.z));
  const waypointDots = track.waypoints.map((waypoint) => {
    const point = track.points[waypoint.pointIndex];
    return point ? mapPoint(point.x, point.z) : null;
  });

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Minimap context not available");
  }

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
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.strokeStyle = "#e9eff5";
      ctx.lineWidth = 5;
      ctx.stroke();

      for (const dot of waypointDots) {
        if (!dot) continue;
        ctx.beginPath();
        ctx.arc(dot[0], dot[1], 6, 0, Math.PI * 2);
        ctx.fillStyle = "#0b1116";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(dot[0], dot[1], 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd35a";
        ctx.fill();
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
        : "Pirin Golf reached";
      if (next !== lastNext) {
        lastNext = next;
        nextWaypoint.textContent = next;
      }

      minimap.draw(state.x, state.z, state.heading);
    },
  };
}
