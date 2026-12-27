import * as pc from "playcanvas";
import { SKY_COLOR } from "./scene";

export interface CarCabin {
  root: pc.Entity;
  camera: pc.Entity;
  steeringWheel: pc.Entity;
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
  mount.setLocalPosition(-0.38, 0.88, -0.27);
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
  const screenMaterial = makeMaterial(
    0.02,
    0.06,
    0.065,
    0.6,
    [0.04, 0.24, 0.22],
  );
  const glassMaterial = makeMaterial(0.2, 0.28, 0.35, 0.8, [0.03, 0.05, 0.07]);

  addBox(root, "Dashboard", dashMaterial, [0, 0.87, -0.64], [1.58, 0.18, 0.44]);
  addBox(
    root,
    "DashboardTop",
    trimMaterial,
    [0, 0.975, -0.61],
    [1.6, 0.035, 0.34],
  );
  addBox(
    root,
    "InstrumentCluster",
    screenMaterial,
    [-0.38, 0.995, -0.425],
    [0.34, 0.11, 0.015],
  );
  addBox(
    root,
    "CenterScreen",
    screenMaterial,
    [0.14, 0.995, -0.425],
    [0.26, 0.13, 0.015],
  );

  const steeringWheel = createSteeringWheel(app, root, wheelMaterial);

  addBox(
    root,
    "PillarLeft",
    trimMaterial,
    [-0.78, 1.25, -0.7],
    [0.07, 0.58, 0.07],
    [34, 0, 0],
  );
  addBox(
    root,
    "PillarRight",
    trimMaterial,
    [0.78, 1.25, -0.7],
    [0.07, 0.58, 0.07],
    [34, 0, 0],
  );
  addBox(
    root,
    "RoofHeader",
    headlinerMaterial,
    [0, 1.54, -0.52],
    [1.65, 0.1, 0.46],
  );
  addBox(
    root,
    "MirrorStem",
    dashMaterial,
    [0, 1.48, -0.68],
    [0.04, 0.08, 0.04],
  );
  addBox(
    root,
    "RearviewMirror",
    glassMaterial,
    [0, 1.42, -0.69],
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
  camera.setLocalPosition(-0.38, 1.18, 0.28);
  camera.setLocalEulerAngles(-5, 0, 0);
  root.addChild(camera);

  return { root, camera, steeringWheel };
}
