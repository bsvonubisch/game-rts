import { GROUND_STEPS } from "./terrain-detail";
import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { MAP_SIZE } from "./map-size";
import { BUILDINGS } from "../game/buildings";
import { enemySite, rivalRole, taskAt } from "../game/rival";
import { createClayRiver } from "./clay-river";
import { createResourceModels } from "./resource-models";
import { TerrainSurface } from "./terrain-surface";
import { createMeadowDetails } from "./meadow-details";
import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { clayMaterial } from "../art/clay";
import { height } from "./world";
import {
  FoundationIndex,
  buildingSites,
  padLevel,
  localDistance,
  settledGround,
  type BuildingSite,
} from "./building-ground";
import { Roads } from "./roads";
import { roadStyle } from "./road-style";

export function createClayWorld(
  scene: Scene,
  shadows: ShadowGenerator,
  roads = new Roads(),
) {
  const foundations = new FoundationIndex();
  const ground = MeshBuilder.CreateGround(
    "terrain",
    {
      width: MAP_SIZE,
      height: MAP_SIZE,
      subdivisions: GROUND_STEPS,
      updatable: true,
    },
    scene,
  );
  const p = ground.getVerticesData(VertexBuffer.PositionKind)!,
    colors: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      z = p[i + 2];
    p[i + 1] = height(x, z);
    colors.push(1, 1, 1, 1);
  }
  const originalHeights = new Float32Array(p.length / 3);
  for (let i = 0; i < p.length; i += 3) originalHeights[i / 3] = p[i + 1];
  ground.updateVerticesData(VertexBuffer.PositionKind, p);
  VertexData.ComputeNormals(p, ground.getIndices()!, normals);
  ground.updateVerticesData(VertexBuffer.NormalKind, normals);
  ground.setVerticesData(VertexBuffer.ColorKind, colors, true);
  const earth = clayMaterial(scene).clone("detailed sculpted meadow")!;
  const terrainSurface = new TerrainSurface(scene);
  earth.diffuseTexture = terrainSurface.texture;
  // Cull distant strips and skip their triangles when picking the ground.
  ground.subdivide(16);
  ground.material = earth;
  ground.receiveShadows = true;
  const outside = MeshBuilder.CreateGround(
    "distant meadow",
    { width: 700, height: 700 },
    scene,
  );
  outside.position.y = -3.2;
  const distantEarth = earth.clone("distant meadow clay");
  distantEarth.diffuseTexture = null;
  distantEarth.diffuseColor = Color3.FromHexString("#172c30");
  distantEarth.fogEnabled = false;
  outside.material = distantEarth;
  outside.isPickable = false;
  const river = createClayRiver(scene);
  const resourceArt = createResourceModels(scene, shadows);
  const grass = createMeadowDetails(scene);
  let sites: BuildingSite[] = [],
    siteKey = "";
  let bridges: { x: number; z: number; rotation: number; span: number }[] = [];
  const onBridge = (x: number, z: number) =>
    bridges.some((b) => {
      const dx = x - b.x,
        dz = z - b.z,
        c = Math.cos(b.rotation),
        s = Math.sin(b.rotation);
      return (
        Math.abs(dx * c - dz * s) < b.span / 2 + 0.6 &&
        Math.abs(dx * s + dz * c) < 2.9
      );
    });
  let style = roadStyle(0),
    repaintRoads = true;
  let roadTime = 0;
  function countRoadVertices() {
    let count = 0;
    for (let i = 0; i < p.length; i += 3)
      if (roads.strength(p[i], p[i + 2]) > 0.12) count++;
    return count;
  }
  return {
    ground,
    roads,
    setAge: (age: number) => {
      const next = roadStyle(age);
      if (next === style) return;
      style = next;
      terrainSurface.setAge(age);
      repaintRoads = true;
    },
    inspectRoads: () => ({
      ...roads.stats(),
      ...terrainSurface.inspect(),
      ...river.inspect(),
      ...resourceArt,
      meadowDetails: grass.length,
      style: style.name,
      spread: style.spread,
      // Only diagnostics need an exact vertex count. Never scan the whole
      // map for this counter during a live texture refresh.
      paintedVertices: countRoadVertices(),
    }),
    updateTraffic: (units: Float32Array, details: Float32Array) =>
      roads.track(units, details),
    // Overlays and the placement cursor stay at grade above the excavation.
    groundAt: (x: number, z: number) =>
      settledGround(x, z, foundations.near(x, z), false),
    updateBuildings: (
      data: Float32Array,
      rotations: Float32Array,
      navigation: Uint8Array,
      enemies: Float32Array,
      enemyInfo: Float32Array,
      bridgeSpan: (id: number) => number,
      rival: Float32Array,
    ) => {
      const completed = [];
      // Include rival foundations in the terrain without connecting them to
      // the player's road network. Only recompute heights when sites change.
      const rivals: number[] = [];
      for (let id = 0; id < enemies.length / 8; id++) {
        const i = id * 8;
        if (enemies[i + 3] > 0 && enemySite(enemyInfo[id * 3])) {
          if (rival[taskAt(id)] !== 6)
            completed.push({
              kind: rivalRole(enemyInfo[id * 3]),
              x: enemies[i],
              z: enemies[i + 1],
              rotation: enemies[i + 2],
            });
          rivals.push(
            enemies[i],
            enemies[i + 1],
            BUILDINGS[rivalRole(enemyInfo[id * 3])].half,
          );
        }
      }
      roads.update(data, rotations, navigation, bridgeSpan, {
        age: rival.at(-1) || 0,
        sites: completed,
      });
      const key =
        Array.from(data, (v, i) => (i % 4 === 3 ? Number(v >= 0) : v)).join(
          ",",
        ) +
        "|" +
        Array.from(rotations, (v, i) =>
          data[4 * i] === 3 ? `${v}/${bridgeSpan(i)}` : String(v),
        ).join(",") +
        "|" +
        rivals.join(",");
      if (key === siteKey) return;
      siteKey = key;
      bridges = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 3 && data[i + 3] >= 0)
          bridges.push({
            x: data[i + 1],
            z: data[i + 2],
            rotation: rotations[i / 4] || 0,
            span: bridgeSpan(i / 4),
          });
      river.updateBuildings(data, rotations, bridgeSpan);
      sites = buildingSites(data, rotations);
      for (let i = 0; i < rivals.length; i += 3) {
        const x = rivals[i],
          z = rivals[i + 1],
          half = rivals[i + 2];
        sites.push({ x, z, half, rotation: 0, level: padLevel(half, x, z, 0) });
      }
      foundations.rebuild(sites);
      terrainSurface.setSites(sites);
      repaintRoads = true;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i],
          z = p[i + 2],
          nearby = foundations.near(x, z);
        p[i + 1] = nearby.length
          ? settledGround(x, z, nearby, true, originalHeights[i / 3])
          : originalHeights[i / 3];
      }
      ground.updateVerticesData(VertexBuffer.PositionKind, p, true);
      VertexData.ComputeNormals(p, ground.getIndices()!, normals);
      ground.updateVerticesData(VertexBuffer.NormalKind, normals);
      for (const tuft of grass) {
        const { x, z } = tuft.position;
        tuft.setEnabled(
          !onBridge(x, z) &&
            !foundations
              .near(x, z)
              .some((site) => localDistance(x, z, site) < site.half + 0.8) &&
            !terrainSurface.hidesGrass(x, z),
        );
        tuft.unfreezeWorldMatrix();
        tuft.position.y = settledGround(x, z, foundations.near(x, z));
        tuft.freezeWorldMatrix();
      }
    },
    inspectFoundations: () => ({
      excavatedVertices: Array.from(p).filter((y, i) => i % 3 === 1 && y < -1)
        .length,
      sites: sites.length,
      visibleGrassOnRoad: grass.filter(
        (g) =>
          g.isEnabled() &&
          terrainSurface.hidesGrass(g.position.x, g.position.z),
      ).length,
      visibleGrassInside: grass.filter(
        (g) =>
          g.isEnabled() &&
          sites.some(
            (s) => localDistance(g.position.x, g.position.z, s) < s.half + 0.6,
          ),
      ).length,
      maxGroundError: Math.max(
        0,
        ...sites.map((s) => {
          let error = 0;
          for (let i = 0; i < p.length; i += 3)
            if (localDistance(p[i], p[i + 2], s) <= s.half)
              error = Math.max(
                error,
                Math.abs(
                  p[i + 1] -
                    (s.shaft ? settledGround(p[i], p[i + 2], [s]) : s.level),
                ),
              );
          return error;
        }),
      ),
    }),
    animate: (time: number) => {
      roads.advance(time);
      if (repaintRoads || (time - roadTime > 0.7 && roads.consumeDirty())) {
        repaintRoads = false;
        roadTime = time;
        terrainSurface.paint(roads);
        for (const tuft of grass) {
          const { x, z } = tuft.position;
          tuft.setEnabled(
            !onBridge(x, z) &&
              !terrainSurface.hidesGrass(x, z) &&
              !foundations
                .near(x, z)
                .some((site) => localDistance(x, z, site) < site.half + 0.8),
          );
        }
      }
      terrainSurface.updateDetail(
        scene,
        scene.activeCamera as ArcRotateCamera,
        p,
        normals,
      );
      river.animate(time);
    },
  };
}
