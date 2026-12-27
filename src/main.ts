import * as pc from "playcanvas";
import { createCarCabin } from "./cabin";
import { createAutoFullscreen } from "./fullscreen";
import { createHud } from "./hud";
import { createPins } from "./pins";
import { createEnvironment } from "./scene";
import { createTouchControls } from "./touch-controls";
import { nearestOnTrack, routeStatus, sampleTrack, track } from "./track";
import {
  defaultCarParams,
  headingFromDirection,
  stepCar,
  type CarInput,
  type CarState,
} from "./vehicle";
import { surfaceHeightAt } from "./world-geometry";

const canvas = document.querySelector<HTMLCanvasElement>("#app");
if (!canvas) {
  throw new Error("Canvas #app not found");
}

const keyboard = new pc.Keyboard(window);
const app = new pc.Application(canvas, {
  keyboard,
  graphicsDeviceOptions: { antialias: true, alpha: false },
});
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
app.start();

createEnvironment(app);
const cabin = createCarCabin(app);
const pins = createPins(app);
const hud = createHud();
const touch = createTouchControls();
const autoFullscreen = createAutoFullscreen();

const start = sampleTrack(track, track.startS);
const behind = sampleTrack(track, Math.max(0, track.startS - 2));
const ahead = sampleTrack(track, track.startS + 2);

let carState: CarState = {
  x: start.x,
  z: start.z,
  heading: headingFromDirection(ahead.x - behind.x, ahead.z - behind.z),
  speed: 0,
  steer: 0,
};

const placeCar = () => {
  cabin.root.setPosition(
    carState.x,
    surfaceHeightAt(track, carState.x, carState.z),
    carState.z,
  );
  cabin.root.setEulerAngles(0, (carState.heading * 180) / Math.PI, 0);
  cabin.steeringWheel.setLocalEulerAngles(0, -carState.steer * 160, 0);
};
placeCar();
pins.update(cabin.camera.getPosition());
cabin.dashboard.update(0, routeStatus(track, track.startS));

let hudTimer = 0;

app.on("update", (dt: number) => {
  if (keyboard.wasPressed(pc.KEY_R)) {
    const nearest = nearestOnTrack(track, carState.x, carState.z);
    carState = {
      x: nearest.x,
      z: nearest.z,
      heading: headingFromDirection(nearest.tangentX, nearest.tangentZ),
      speed: 0,
      steer: 0,
    };
  }

  const touchState = touch.read();
  const forward = Math.max(
    Number(keyboard.isPressed(pc.KEY_W) || keyboard.isPressed(pc.KEY_UP)),
    touchState.throttle,
  );
  const back = Number(
    keyboard.isPressed(pc.KEY_S) || keyboard.isPressed(pc.KEY_DOWN),
  );
  const right = Number(
    keyboard.isPressed(pc.KEY_D) || keyboard.isPressed(pc.KEY_RIGHT),
  );
  const left = Number(
    keyboard.isPressed(pc.KEY_A) || keyboard.isPressed(pc.KEY_LEFT),
  );
  const input: CarInput = {
    throttle: forward,
    brake: back,
    steer: Math.max(-1, Math.min(1, right - left + touchState.steer)),
    handbrake: touchState.handbrake,
  };

  const nearest = nearestOnTrack(track, carState.x, carState.z);
  const onRoad = nearest.distance <= track.halfWidth + 0.8;
  carState = stepCar(carState, input, dt, defaultCarParams, onRoad);
  placeCar();
  pins.update(cabin.camera.getPosition());

  hudTimer += dt;
  if (hudTimer >= 0.1) {
    hudTimer = 0;
    const status = routeStatus(
      track,
      nearestOnTrack(track, carState.x, carState.z).s,
    );
    hud.update({
      speed: carState.speed,
      x: carState.x,
      z: carState.z,
      heading: carState.heading,
      status,
    });
    cabin.dashboard.update(carState.speed, status);
  }
});

const resize = () => app.resizeCanvas();
window.addEventListener("resize", resize);
app.on("destroy", () => {
  window.removeEventListener("resize", resize);
  keyboard.detach();
  touch.destroy();
  autoFullscreen.destroy();
});
