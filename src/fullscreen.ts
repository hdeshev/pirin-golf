export interface AutoFullscreen {
  destroy(): void;
}

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function shouldEnterFullscreen(state: {
  mobile: boolean;
  landscape: boolean;
  fullscreen: boolean;
}): boolean {
  return state.mobile && state.landscape && !state.fullscreen;
}

function isMobileDevice(): boolean {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const touch = navigator.maxTouchPoints > 0;
  const shortestSide = Math.min(window.screen.width, window.screen.height);
  return (coarse || touch) && shortestSide <= 1000;
}

function isLandscape(): boolean {
  return (
    window.matchMedia("(orientation: landscape)").matches ||
    window.innerWidth > window.innerHeight
  );
}

function fullscreenElement(): Element | null {
  const doc = document as WebkitFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

async function requestAppFullscreen(): Promise<boolean> {
  const root = document.documentElement as WebkitFullscreenElement;
  try {
    if (root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: "hide" });
      return true;
    }
    if (root.webkitRequestFullscreen) {
      await root.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Browsers reject fullscreen requests without a user gesture.
  }
  return false;
}

async function exitAppFullscreen(): Promise<void> {
  const doc = document as WebkitFullscreenDocument;
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
  } catch {
    // Ignore exit failures when the document is already not fullscreen.
  }
}

/**
 * Enters fullscreen when a mobile device is in landscape. Browsers need a
 * user gesture for fullscreen, so it tries on orientation changes and on the
 * first touch or key press.
 */
export function createAutoFullscreen(): AutoFullscreen {
  const controller = new AbortController();
  const { signal } = controller;
  let autoEntered = false;
  let requesting = false;

  const tryEnter = () => {
    if (
      requesting ||
      !shouldEnterFullscreen({
        mobile: isMobileDevice(),
        landscape: isLandscape(),
        fullscreen: Boolean(fullscreenElement()),
      })
    ) {
      return;
    }
    requesting = true;
    void requestAppFullscreen().then((entered) => {
      requesting = false;
      if (entered) autoEntered = true;
    });
  };

  const onOrientationChange = () => {
    if (isMobileDevice() && isLandscape()) {
      tryEnter();
    } else if (autoEntered && fullscreenElement()) {
      autoEntered = false;
      void exitAppFullscreen();
    }
  };

  window.addEventListener("pointerdown", tryEnter, {
    signal,
    capture: true,
    passive: true,
  });
  window.addEventListener("keydown", tryEnter, {
    signal,
    capture: true,
    passive: true,
  });
  window.addEventListener("orientationchange", onOrientationChange, { signal });
  window.addEventListener("resize", onOrientationChange, { signal });
  screen.orientation?.addEventListener("change", onOrientationChange, {
    signal,
  });
  document.addEventListener(
    "fullscreenchange",
    () => {
      if (!fullscreenElement()) autoEntered = false;
    },
    { signal },
  );

  onOrientationChange();

  return {
    destroy() {
      controller.abort();
    },
  };
}
