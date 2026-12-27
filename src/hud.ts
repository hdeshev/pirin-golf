import type { RouteStatus } from "./track";

export interface Hud {
  update(speed: number, status: RouteStatus): void;
}

function requireElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`HUD element ${selector} not found`);
  }
  return element;
}

export function createHud(): Hud {
  const speedValue = requireElement("#speed-value");
  const progressFill = requireElement("#progress-fill");
  const nextWaypoint = requireElement("#next-waypoint");

  let lastSpeed = "";
  let lastNext = "";

  return {
    update(speed, status) {
      const kmh = Math.round(Math.abs(speed) * 3.6).toString();
      if (kmh !== lastSpeed) {
        lastSpeed = kmh;
        speedValue.textContent = kmh;
      }

      progressFill.style.width = `${(status.progress * 100).toFixed(1)}%`;

      const next = status.nextWaypoint
        ? `Next: ${status.nextWaypoint.name} · ${(status.distanceToNext / 1000).toFixed(1)} km`
        : "Pirin Golf reached";
      if (next !== lastNext) {
        lastNext = next;
        nextWaypoint.textContent = next;
      }
    },
  };
}
