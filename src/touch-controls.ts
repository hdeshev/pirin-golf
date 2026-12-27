export interface TouchControlState {
  throttle: number;
  steer: number;
  handbrake: number;
}

export interface TouchControls {
  read(): TouchControlState;
  destroy(): void;
}

function requireButton(selector: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(selector);
  if (!button) {
    throw new Error(`Touch control ${selector} not found`);
  }
  return button;
}

export function createTouchControls(): TouchControls {
  const controller = new AbortController();
  const signal = controller.signal;

  const bind = (selector: string) => {
    const button = requireButton(selector);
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

  const left = bind("#touch-left");
  const right = bind("#touch-right");
  const boost = bind("#touch-boost");
  const stop = bind("#touch-stop");
  const clearAll = () => {
    left.clear();
    right.clear();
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
        steer: Number(right.pressed()) - Number(left.pressed()),
        throttle: Number(boost.pressed()),
        handbrake: Number(stop.pressed()),
      };
    },
    destroy() {
      controller.abort();
    },
  };
}
