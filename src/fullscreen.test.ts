import { describe, expect, it } from "vitest";
import { shouldEnterFullscreen } from "./fullscreen";

describe("auto fullscreen", () => {
  it("enters fullscreen only on mobile in landscape", () => {
    expect(
      shouldEnterFullscreen({
        mobile: true,
        landscape: true,
        fullscreen: false,
      }),
    ).toBe(true);
    expect(
      shouldEnterFullscreen({
        mobile: true,
        landscape: false,
        fullscreen: false,
      }),
    ).toBe(false);
    expect(
      shouldEnterFullscreen({
        mobile: false,
        landscape: true,
        fullscreen: false,
      }),
    ).toBe(false);
  });

  it("does nothing when already fullscreen", () => {
    expect(
      shouldEnterFullscreen({
        mobile: true,
        landscape: true,
        fullscreen: true,
      }),
    ).toBe(false);
  });
});
