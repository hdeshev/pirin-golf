export interface TouchControlState {
  throttle: number;
  steer: number;
  handbrake: number;
}

export interface TouchControls {
  read(): TouchControlState;
  destroy(): void;
}

export const STEER_NEUTRAL_RADIUS_RATIO = 0.19;

/** Steering value for a pointer inside the circular pad: left, right, or neutral. */
export function steeringForPointer(
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  neutralRadius: number,
): number {
  const dx = x - centerX;
  const dy = y - centerY;
  if (Math.hypot(dx, dy) <= neutralRadius) return 0;
  return dx < 0 ? -1 : 1;
}

function requireElement(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`Touch control ${selector} not found`);
  }
  return element;
}

export function createTouchControls(): TouchControls {
  const controller = new AbortController();
  const signal = controller.signal;

  const bindButton = (selector: string) => {
    const button = requireElement(selector);
    const pointers = new Set<number>();
    const sync = () => button.classList.toggle("is-pressed", pointers.size > 0);

    button.addEventListener(
      "pointerdown",
      (event) => {
        event.preventDefault();
        pointers.add(event.pointerId);
        try {
          button.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can fail for synthetic or already released pointers.
        }
        sync();
      },
      { signal },
    );

    const release = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      sync();
    };
    button.addEventListener("pointerup", release, { signal });
    button.addEventListener("pointercancel", release, { signal });
    button.addEventListener("lostpointercapture", release, { signal });
    button.addEventListener("contextmenu", (event) => event.preventDefault(), {
      signal,
    });

    return {
      pressed: () => pointers.size > 0,
      clear: () => {
        pointers.clear();
        sync();
      },
    };
  };

  const bindSteeringPad = (selector: string) => {
    const pad = requireElement(selector);
    const pointers = new Map<number, { x: number; y: number }>();
    let steer = 0;

    const sync = () => {
      if (pointers.size === 0) {
        steer = 0;
        pad.classList.remove("is-pressed", "is-left", "is-right", "is-neutral");
        return;
      }
      const rect = pad.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const neutralRadius = rect.width * STEER_NEUTRAL_RADIUS_RATIO;
      let sum = 0;
      for (const point of pointers.values()) {
        sum += steeringForPointer(
          point.x,
          point.y,
          centerX,
          centerY,
          neutralRadius,
        );
      }
      steer = Math.sign(sum);
      pad.classList.add("is-pressed");
      pad.classList.toggle("is-left", steer < 0);
      pad.classList.toggle("is-right", steer > 0);
      pad.classList.toggle("is-neutral", steer === 0);
    };

    pad.addEventListener(
      "pointerdown",
      (event) => {
        event.preventDefault();
        pointers.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        try {
          pad.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can fail for synthetic or already released pointers.
        }
        sync();
      },
      { signal },
    );
    pad.addEventListener(
      "pointermove",
      (event) => {
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        sync();
      },
      { signal },
    );

    const release = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      sync();
    };
    pad.addEventListener("pointerup", release, { signal });
    pad.addEventListener("pointercancel", release, { signal });
    pad.addEventListener("lostpointercapture", release, { signal });
    pad.addEventListener("contextmenu", (event) => event.preventDefault(), {
      signal,
    });

    return {
      value: () => steer,
      clear: () => {
        pointers.clear();
        sync();
      },
    };
  };

  const steering = bindSteeringPad("#touch-steer");
  const boost = bindButton("#touch-boost");
  const stop = bindButton("#touch-stop");
  const clearAll = () => {
    steering.clear();
    boost.clear();
    stop.clear();
  };

  window.addEventListener("blur", clearAll, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) clearAll();
    },
    { signal },
  );

  return {
    read() {
      return {
        steer: steering.value(),
        throttle: Number(boost.pressed()),
        handbrake: Number(stop.pressed()),
      };
    },
    destroy() {
      controller.abort();
    },
  };
}
