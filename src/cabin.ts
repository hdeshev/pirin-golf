import * as pc from "playcanvas";
import { SKY_COLOR } from "./scene";
import type { RouteStatus } from "./track";

export interface DashboardDisplay {
  update(speed: number, status: RouteStatus): void;
}

export interface CarCabin {
  root: pc.Entity;
  camera: pc.Entity;
  steeringWheel: pc.Entity;
  dashboard: DashboardDisplay;
}

interface ScreenSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: pc.Texture;
  material: pc.StandardMaterial;
}

function makeMaterial(
  red: number,
  green: number,
  blue: number,
  gloss = 0.25,
  emissive?: [number, number, number],
): pc.StandardMaterial {
  const material = new pc.StandardMaterial();
  material.diffuse = new pc.Color(red, green, blue);
  material.gloss = gloss;
  if (emissive) {
    material.emissive = new pc.Color(emissive[0], emissive[1], emissive[2]);
  }
  material.update();
  return material;
}

function createScreenSurface(
  device: pc.GraphicsDevice,
  name: string,
  width: number,
  height: number,
): ScreenSurface {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(`Could not create ${name} canvas context`);
  }

  const texture = new pc.Texture(device, {
    name,
    width,
    height,
    format: pc.PIXELFORMAT_RGBA8,
    srgb: true,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
  });

  texture.setSource(canvas);

  const material = new pc.StandardMaterial();
  material.diffuse = new pc.Color(0, 0, 0);
  material.emissive = new pc.Color(1, 1, 1);
  material.emissiveMap = texture;
  material.emissiveIntensity = 1.25;
  material.gloss = 0.5;
  material.update();

  return { canvas, ctx, texture, material };
}

function drawScreenChrome(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  ctx.fillStyle = "#031317";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(95, 245, 232, 0.4)";
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, width - 6, height - 6);
}

function drawClusterScreen(surface: ScreenSurface, speed: number) {
  const { ctx, canvas, texture } = surface;
  const { width, height } = canvas;
  drawScreenChrome(ctx, width, height);

  const kmh = Math.round(Math.abs(speed) * 3.6);
  const gear = speed < -0.3 ? "R" : Math.abs(speed) < 0.1 ? "N" : "D";
  const gearLabel =
    gear === "R" ? "REVERSE" : gear === "N" ? "NEUTRAL" : "DRIVE";

  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.fillStyle = "#5ff5e8";
  ctx.font = "700 66px ui-monospace, monospace";
  ctx.fillText(kmh.toString(), width - 98, height * 0.54);

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#8ab8bd";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText("km/h", width - 88, height * 0.48);

  ctx.fillStyle = "#c8d8da";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText("ROAD 19", 16, 14);
  ctx.fillStyle = "#ffd35a";
  ctx.font = "700 34px ui-monospace, monospace";
  ctx.fillText(gear, 16, 40);
  ctx.fillStyle = "#8ab8bd";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.fillText(gearLabel, 16, 78);

  texture.upload();
}

function drawCenterScreen(surface: ScreenSurface, status: RouteStatus) {
  const { ctx, canvas, texture } = surface;
  const { width, height } = canvas;
  drawScreenChrome(ctx, width, height);

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = "#8ab8bd";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText("PIRIN GOLF · ROUTE 19", 16, 14);

  ctx.fillStyle = "#8ab8bd";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillText("NEXT", 16, 44);

  const name = status.nextWaypoint?.name ?? "Hotel Terra";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 38px system-ui, sans-serif";
  ctx.fillText(name, 16, 60);

  if (status.nextWaypoint) {
    ctx.fillStyle = "#5ff5e8";
    ctx.font = "600 24px ui-monospace, monospace";
    ctx.fillText(`${(status.distanceToNext / 1000).toFixed(1)} km`, 16, 108);
  } else {
    ctx.fillStyle = "#ffd35a";
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.fillText("ROUTE COMPLETE", 16, 110);
  }

  const barX = 16;
  const barY = height - 24;
  const barWidth = width - 32;
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fillRect(barX, barY, barWidth, 8);
  ctx.fillStyle = "#ffd35a";
  ctx.fillRect(barX, barY, barWidth * status.progress, 8);

  texture.upload();
}

function addBox(
  parent: pc.Entity,
  name: string,
  material: pc.Material,
  position: [number, number, number],
  scale: [number, number, number],
  rotation?: [number, number, number],
): pc.Entity {
  const entity = new pc.Entity(name);
  entity.addComponent("render", { type: "box", material });
  entity.setLocalPosition(...position);
  entity.setLocalScale(...scale);
  if (rotation) entity.setLocalEulerAngles(...rotation);
  parent.addChild(entity);
  return entity;
}

function addGeometryEntity(
  device: pc.GraphicsDevice,
  parent: pc.Entity,
  name: string,
  geometry: pc.Geometry,
  material: pc.Material,
  position: [number, number, number],
): pc.Entity {
  geometry.calculateNormals();
  const mesh = pc.Mesh.fromGeometry(device, geometry);
  const meshInstance = new pc.MeshInstance(mesh, material);
  const entity = new pc.Entity(name);
  entity.addComponent("render", { meshInstances: [meshInstance] });
  entity.setLocalPosition(...position);
  parent.addChild(entity);
  return entity;
}

function createSteeringWheel(
  app: pc.Application,
  parent: pc.Entity,
  wheelMaterial: pc.Material,
): pc.Entity {
  const mount = new pc.Entity("SteeringWheelMount");
  mount.setLocalPosition(-0.38, 0.8, -0.27);
  mount.setLocalEulerAngles(72, 0, 0);
  parent.addChild(mount);

  const wheel = new pc.Entity("SteeringWheel");
  mount.addChild(wheel);

  const ring = new pc.TorusGeometry({
    ringRadius: 0.16,
    tubeRadius: 0.02,
    segments: 32,
    sides: 12,
  });
  addGeometryEntity(
    app.graphicsDevice,
    wheel,
    "SteeringWheelRing",
    ring,
    wheelMaterial,
    [0, 0, 0],
  );
  addBox(
    wheel,
    "SpokeHorizontal",
    wheelMaterial,
    [0, 0, 0],
    [0.28, 0.02, 0.035],
  );
  addBox(wheel, "SpokeVertical", wheelMaterial, [0, 0, 0], [0.035, 0.02, 0.28]);
  addBox(wheel, "Hub", wheelMaterial, [0, 0, 0], [0.08, 0.032, 0.08]);

  return wheel;
}

/** Builds the car root, the in-cabin POV camera, and the cockpit visuals. */
export function createCarCabin(app: pc.Application): CarCabin {
  const root = new pc.Entity("Car");
  app.root.addChild(root);

  const dashMaterial = makeMaterial(0.12, 0.13, 0.15, 0.35);
  const trimMaterial = makeMaterial(0.19, 0.2, 0.23, 0.3);
  const headlinerMaterial = makeMaterial(0.42, 0.43, 0.45, 0.08);
  const wheelMaterial = makeMaterial(0.09, 0.09, 0.1, 0.45);
  const hoodMaterial = makeMaterial(0.32, 0.08, 0.065, 0.65);
  const glassMaterial = makeMaterial(0.2, 0.28, 0.35, 0.8, [0.03, 0.05, 0.07]);

  const clusterScreen = createScreenSurface(
    app.graphicsDevice,
    "InstrumentClusterScreen",
    320,
    104,
  );
  const centerScreen = createScreenSurface(
    app.graphicsDevice,
    "CenterScreenDisplay",
    320,
    160,
  );

  addBox(
    root,
    "Dashboard",
    dashMaterial,
    [0, 0.865, -0.64],
    [1.58, 0.17, 0.44],
  );
  addBox(
    root,
    "DashboardTop",
    trimMaterial,
    [0, 0.978, -0.61],
    [1.6, 0.036, 0.34],
  );
  addBox(
    root,
    "InstrumentCluster",
    clusterScreen.material,
    [-0.38, 0.995, -0.4],
    [0.34, 0.11, 0.012],
  );
  addBox(
    root,
    "CenterScreen",
    centerScreen.material,
    [0.14, 0.995, -0.4],
    [0.26, 0.13, 0.012],
  );

  const steeringWheel = createSteeringWheel(app, root, wheelMaterial);

  addBox(
    root,
    "PillarLeft",
    trimMaterial,
    [-0.78, 1.375, -0.614],
    [0.07, 0.88, 0.07],
    [34, 0, 0],
  );
  addBox(
    root,
    "PillarRight",
    trimMaterial,
    [0.78, 1.375, -0.614],
    [0.07, 0.88, 0.07],
    [34, 0, 0],
  );
  addBox(
    root,
    "RoofHeader",
    headlinerMaterial,
    [0, 1.79, -0.52],
    [1.65, 0.1, 0.46],
  );
  addBox(
    root,
    "MirrorStem",
    dashMaterial,
    [0, 1.73, -0.68],
    [0.04, 0.08, 0.04],
  );
  addBox(
    root,
    "RearviewMirror",
    glassMaterial,
    [0, 1.67, -0.69],
    [0.28, 0.09, 0.035],
    [-8, 0, 0],
  );

  addBox(
    root,
    "DoorLeft",
    trimMaterial,
    [-0.83, 0.8, -0.05],
    [0.09, 0.56, 1.35],
  );
  addBox(
    root,
    "DoorRight",
    trimMaterial,
    [0.83, 0.8, -0.05],
    [0.09, 0.56, 1.35],
  );
  addBox(
    root,
    "WindowSillLeft",
    dashMaterial,
    [-0.82, 1.08, -0.05],
    [0.12, 0.05, 1.35],
  );
  addBox(
    root,
    "WindowSillRight",
    dashMaterial,
    [0.82, 1.08, -0.05],
    [0.12, 0.05, 1.35],
  );
  addBox(
    root,
    "CenterConsole",
    dashMaterial,
    [0.06, 0.72, -0.15],
    [0.24, 0.4, 0.95],
  );
  addBox(root, "Floor", dashMaterial, [0, 0.45, -0.1], [1.7, 0.08, 1.6]);
  addBox(root, "Firewall", dashMaterial, [0, 0.55, -0.88], [1.7, 0.75, 0.08]);

  addBox(root, "Hood", hoodMaterial, [0, 0.84, -1.75], [1.7, 0.1, 1.1]);
  addBox(
    root,
    "MirrorLeft",
    glassMaterial,
    [-1.0, 1.08, -0.82],
    [0.14, 0.09, 0.04],
  );
  addBox(
    root,
    "MirrorRight",
    glassMaterial,
    [1.0, 1.08, -0.82],
    [0.14, 0.09, 0.04],
  );

  const camera = new pc.Entity("CabinCamera");
  camera.addComponent("camera", {
    clearColor: new pc.Color(SKY_COLOR.r, SKY_COLOR.g, SKY_COLOR.b),
    fov: 68,
    nearClip: 0.03,
    farClip: 14000,
  });
  if (camera.camera) camera.camera.toneMapping = pc.TONEMAP_ACES2;
  camera.setLocalPosition(-0.38, 1.36, 0.28);
  camera.setLocalEulerAngles(-2, 0, 0);
  root.addChild(camera);

  const emptyStatus: RouteStatus = {
    progress: 0,
    nextWaypoint: null,
    distanceToNext: 0,
  };

  const dashboard: DashboardDisplay = {
    update(speed, status) {
      drawClusterScreen(clusterScreen, speed);
      drawCenterScreen(centerScreen, status);
    },
  };
  dashboard.update(0, emptyStatus);

  return { root, camera, steeringWheel, dashboard };
}
