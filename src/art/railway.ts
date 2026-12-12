import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Sculpt } from "./clay";

const iron = "#394650",
  oak = "#755037",
  copper = "#ce914d";
export function trackModel(scene: Scene, mask: number) {
  const s = new Sculpt(scene);
  if (!mask) mask = 5;
  if (!(mask & 5)) mask |= 10;
  else if (!(mask & 10)) mask |= 5;
  for (let i = 0; i < 4; i++) {
    if (!(mask & (1 << i))) continue;
    const angle = (i * Math.PI) / 2,
      c = Math.cos(angle),
      v = Math.sin(angle);
    for (const d of [0.35, 1, 1.67])
      s.box(oak, d * c, 0.055, d * v, 0.27, 0.12, 1.94).rotation.y = -angle;
    for (const side of [-0.61, 0.61]) {
      const x = c - side * v,
        z = v + side * c;
      s.box(iron, x, 0.17, z, 2.025, 0.18, 0.16).rotation.y = -angle;
      s.box("#9da3a0", x, 0.26, z, 2.035, 0.035, 0.16).rotation.y = -angle;
    }
  }
  return s.finish("freight track");
}

function locomotive(scene: Scene) {
  const s = new Sculpt(scene);
  s.box(iron, 0, 0.57, 0, 1.85, 0.32, 3.54);
  s.log("#2b7774", [0, 1.24, -0.35], [0, 1.24, 1.52], 0.69);
  for (const z of [0.1, 0.91, 1.5])
    s.ring(copper, 0, 1.24, z, 1.39, 0.12).rotation.x = Math.PI / 2;
  s.log(iron, [0, 1.55, 1.08], [0, 2.68, 1.08], 0.2);
  s.box(copper, 0, 2.67, 1.08, 0.67, 0.22, 0.67);
  s.box("#347367", 0, 1.56, -1, 1.79, 1.85, 1.29);
  s.box("#fbd481", 0, 1.91, -1, 1.83, 0.64, 1.09);
  s.box(iron, 0, 2.54, -1, 2.04, 0.18, 1.61);
  for (const side of [-1, 1]) {
    for (const z of [-1.12, -0.07, 1.05]) {
      s.log("#963e32", [side * 0.57, 0.53, z], [side * 0.92, 0.53, z], 0.41);
      s.ball(copper, side * 0.95, 0.54, z, 0.15, 0.25, 0.25, 7);
    }
    s.box("#d4cbb4", side, 0.54, 0, 0.08, 0.105, 2.35);
  }
  const mesh = s.finish("freight train");
  mesh.isPickable = false;
  return mesh;
}

export class RailView {
  private trains: Mesh[] = [];
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {}
  update(rows: Float32Array, surface: (x: number, z: number) => number) {
    for (let i = 0; i < rows.length; i += 4) {
      const id = i / 4;
      if (!this.trains[id]) {
        const mesh = locomotive(this.scene);
        this.trains.push(mesh);
        this.shadows.addShadowCaster(mesh);
      }
      const train = this.trains[id],
        x = rows[i],
        z = rows[i + 1];
      train.position.set(x, surface(x, z) + 0.13, z);
      train.rotation.y = rows[i + 2];
    }
    while (this.trains.length > rows.length / 4) this.trains.pop()!.dispose();
  }
}
