import * as pc from "playcanvas";
import { track } from "./track";
import {
  buildLaneMarkings,
  buildRoadGeometry,
  buildTerrainGeometry,
  type MeshData,
} from "./world-geometry";

export const SKY_COLOR = new pc.Color(0.6, 0.75, 0.92);

function createMaterial(options: {
  diffuse: pc.Color;
  gloss?: number;
  emissive?: pc.Color;
}): pc.StandardMaterial {
  const material = new pc.StandardMaterial();
  material.diffuse = options.diffuse;
  material.gloss = options.gloss ?? 0.2;
  if (options.emissive) material.emissive = options.emissive;
  material.update();
  return material;
}

function createMeshEntity(
  app: pc.Application,
  name: string,
  data: MeshData,
  material: pc.Material,
): pc.Entity {
  const geometry = new pc.Geometry();
  geometry.positions = new Float32Array(data.positions);
  geometry.uvs = new Float32Array(data.uvs);
  geometry.indices = data.indices;
  geometry.calculateNormals();

  const mesh = pc.Mesh.fromGeometry(app.graphicsDevice, geometry);
  const meshInstance = new pc.MeshInstance(mesh, material);
  const entity = new pc.Entity(name);
  entity.addComponent("render", { meshInstances: [meshInstance] });
  app.root.addChild(entity);
  return entity;
}

/** Builds the Pirin Golf landscape, road surface, markings, and lighting. */
export function createEnvironment(app: pc.Application): { sun: pc.Entity } {
  app.scene.ambientLight = new pc.Color(0.58, 0.66, 0.78);
  app.scene.exposure = 1;
  app.scene.fog.type = pc.FOG_LINEAR;
  app.scene.fog.color = SKY_COLOR;
  app.scene.fog.start = 1200;
  app.scene.fog.end = 9000;

  const sun = new pc.Entity("Sun");
  sun.addComponent("light", {
    type: "directional",
    color: new pc.Color(1, 0.96, 0.86),
    intensity: 2.1,
  });
  sun.setEulerAngles(52, 35, 0);
  app.root.addChild(sun);

  const fill = new pc.Entity("Fill");
  fill.addComponent("light", {
    type: "directional",
    color: new pc.Color(0.55, 0.68, 0.9),
    intensity: 0.35,
  });
  fill.setEulerAngles(-35, -140, 0);
  app.root.addChild(fill);

  const terrainMaterial = createMaterial({
    diffuse: new pc.Color(0.24, 0.38, 0.2),
    gloss: 0.05,
  });
  createMeshEntity(
    app,
    "Terrain",
    buildTerrainGeometry(track),
    terrainMaterial,
  );

  const roadMaterial = createMaterial({
    diffuse: new pc.Color(0.11, 0.11, 0.12),
    gloss: 0.28,
  });
  createMeshEntity(app, "Road", buildRoadGeometry(track), roadMaterial);

  const paintMaterial = createMaterial({
    diffuse: new pc.Color(0.92, 0.92, 0.88),
    gloss: 0.35,
    emissive: new pc.Color(0.1, 0.1, 0.09),
  });
  createMeshEntity(
    app,
    "LaneMarkings",
    buildLaneMarkings(track),
    paintMaterial,
  );

  return { sun };
}
