import * as pc from "playcanvas";
import { type BallState, defaultBounceParams, stepBall } from "./bounce";

const canvas = document.querySelector<HTMLCanvasElement>("#app");
if (!canvas) {
  throw new Error("Canvas #app not found");
}

const app = new pc.Application(canvas, {
  graphicsDeviceOptions: { antialias: true, alpha: false },
});
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
app.start();

const camera = new pc.Entity("camera");
camera.addComponent("camera", {
  clearColor: new pc.Color(0.06, 0.08, 0.1),
  fov: 45,
  nearClip: 0.1,
  farClip: 100,
});
camera.setPosition(6, 4, 9);
camera.lookAt(new pc.Vec3(0, 1, 0));
app.root.addChild(camera);

const light = new pc.Entity("sun");
light.addComponent("light", {
  type: "directional",
  color: new pc.Color(1, 1, 1),
  intensity: 1.5,
});
light.setEulerAngles(45, 30, 0);
app.root.addChild(light);

const ambient = new pc.Entity("ambient");
ambient.addComponent("light", {
  type: "directional",
  color: new pc.Color(0.5, 0.6, 0.8),
  intensity: 0.4,
});
ambient.setEulerAngles(-45, -140, 0);
app.root.addChild(ambient);

const groundMaterial = new pc.StandardMaterial();
groundMaterial.diffuse = new pc.Color(0.16, 0.35, 0.2);
groundMaterial.gloss = 0.2;
groundMaterial.update();

const ground = new pc.Entity("ground");
ground.addComponent("render", { type: "box", material: groundMaterial });
ground.setLocalScale(20, 0.2, 20);
ground.setPosition(0, -0.1, 0);
app.root.addChild(ground);

const ballMaterial = new pc.StandardMaterial();
ballMaterial.diffuse = new pc.Color(0.95, 0.55, 0.15);
ballMaterial.gloss = 0.7;
ballMaterial.update();

const ball = new pc.Entity("ball");
ball.addComponent("render", { type: "sphere", material: ballMaterial });
ball.setLocalScale(2, 2, 2);
app.root.addChild(ball);

const params = defaultBounceParams;
let state: BallState = { y: 6, vy: 0 };

app.on("update", (dt: number) => {
  state = stepBall(state, dt, params);
  const squash = state.vy === 0 ? 0.85 : 1;
  ball.setPosition(0, state.y, 0);
  ball.setLocalScale(2 * squash, 2 / squash, 2 * squash);
});

window.addEventListener("resize", () => {
  app.resizeCanvas();
});
