import * as pc from "playcanvas";
import { computePinPlacements, type PinKind } from "./pin-layout";
import { track } from "./track";

export interface Pins {
  root: pc.Entity;
  update(cameraPosition: pc.Vec3): void;
}

interface PinMarker {
  entity: pc.Entity;
  label: pc.Entity;
  x: number;
  y: number;
  z: number;
}

function createMaterial(
  diffuse: [number, number, number],
  emissive?: [number, number, number],
): pc.StandardMaterial {
  const material = new pc.StandardMaterial();
  material.diffuse = new pc.Color(...diffuse);
  material.gloss = 0.55;
  if (emissive) {
    material.emissive = new pc.Color(...emissive);
    material.emissiveIntensity = 0.9;
  }
  material.update();
  return material;
}

function createLabelMaterial(
  device: pc.GraphicsDevice,
  text: string,
  accent: string,
): pc.StandardMaterial {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(`Could not create pin label canvas for ${text}`);
  }

  ctx.fillStyle = "rgba(6, 14, 18, 0.92)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  let fontSize = 36;
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > 340 && fontSize > 18) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f5f9fc";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const texture = new pc.Texture(device, {
    name: `PinLabel_${text}`,
    width: canvas.width,
    height: canvas.height,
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
  material.emissiveIntensity = 1.1;
  material.gloss = 0.3;
  material.update();
  return material;
}

function addPrimitive(
  parent: pc.Entity,
  name: string,
  type: "box" | "cone" | "cylinder" | "sphere",
  material: pc.Material,
  position: [number, number, number],
  scale: [number, number, number],
  rotation?: [number, number, number],
): pc.Entity {
  const entity = new pc.Entity(name);
  entity.addComponent("render", { type, material });
  entity.setLocalPosition(...position);
  entity.setLocalScale(...scale);
  if (rotation) entity.setLocalEulerAngles(...rotation);
  parent.addChild(entity);
  return entity;
}

/** Stylised 3D markers at every waypoint and named place. */
export function createPins(app: pc.Application): Pins {
  const root = new pc.Entity("Pins");
  app.root.addChild(root);

  const accentMaterials: Record<PinKind, pc.StandardMaterial> = {
    waypoint: createMaterial([1, 0.68, 0.12], [0.95, 0.5, 0.05]),
    place: createMaterial([1, 0.38, 0.1], [0.9, 0.26, 0.05]),
  };
  const accentColors: Record<PinKind, string> = {
    waypoint: "#ffd35a",
    place: "#ff9a3c",
  };
  const poleMaterial = createMaterial([0.86, 0.88, 0.92], [0.1, 0.1, 0.12]);
  const baseMaterial = createMaterial([0.08, 0.1, 0.12]);

  const markers: PinMarker[] = [];

  for (const placement of computePinPlacements(track)) {
    const pin = new pc.Entity(`Pin_${placement.name}`);
    pin.setLocalPosition(placement.x, placement.y, placement.z);
    root.addChild(pin);

    addPrimitive(
      pin,
      "Base",
      "cylinder",
      baseMaterial,
      [0, 0.07, 0],
      [1.5, 0.14, 1.5],
    );
    addPrimitive(
      pin,
      "Pole",
      "cylinder",
      poleMaterial,
      [0, 1.85, 0],
      [0.16, 3.7, 0.16],
    );
    const accent = accentMaterials[placement.kind];
    addPrimitive(
      pin,
      "Tip",
      "cone",
      accent,
      [0, 4.25, 0],
      [1.9, 1.5, 1.9],
      [180, 0, 0],
    );
    addPrimitive(pin, "Head", "sphere", accent, [0, 5.55, 0], [2, 2, 2]);

    const labelMaterial = createLabelMaterial(
      app.graphicsDevice,
      placement.label,
      accentColors[placement.kind],
    );
    const label = addPrimitive(
      pin,
      "Label",
      "box",
      labelMaterial,
      [0, 10.5, 0],
      [26, 5.4, 0.25],
    );
    markers.push({
      entity: pin,
      label,
      x: placement.x,
      y: placement.y,
      z: placement.z,
    });
  }

  return {
    root,
    update(cameraPosition) {
      for (const marker of markers) {
        const dx = cameraPosition.x - marker.x;
        const dz = cameraPosition.z - marker.z;
        const dy = cameraPosition.y - marker.y;
        const distance = Math.hypot(dx, dy, dz);
        const scale = Math.min(6, Math.max(0.25, distance / 90));
        marker.entity.setLocalScale(scale, scale, scale);

        const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
        marker.label.setLocalEulerAngles(0, yaw, 0);
      }
    },
  };
}
