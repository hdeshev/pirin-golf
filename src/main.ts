import * as pc from "playcanvas";
import { createCarCabin } from "./cabin";
import { createEnvironment } from "./scene";
import { track } from "./track";
import { headingFromDirection } from "./vehicle";

const canvas = document.querySelector<HTMLCanvasElement>("#app");
if (!canvas) {
  throw new Error("Canvas #app not found");
}

const app = new pc.Application(canvas, {
  keyboard: new pc.Keyboard(window),
  graphicsDeviceOptions: { antialias: true, alpha: false },
});
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
app.start();

createEnvironment(app);
const cabin = createCarCabin(app);

const start = track.points[0];
const next = track.points[1];
if (!start || !next) {
  throw new Error("Track has no start segment");
}
const startHeading = headingFromDirection(next.x - start.x, next.z - start.z);
cabin.root.setPosition(start.x, start.y + 0.05, start.z);
cabin.root.setEulerAngles(0, (startHeading * 180) / Math.PI, 0);

const resize = () => app.resizeCanvas();
window.addEventListener("resize", resize);
app.on("destroy", () => {
  window.removeEventListener("resize", resize);
});
