import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { factionColors } from "../game/colors";
import { Sculpt } from "./clay";

const iron = "#394650",
  oak = "#755037",
  copper = "#ce914d";
export function trackModel(scene: Scene, mask: number, age: number) {
  const s = new Sculpt(scene);
  if (!mask) mask = 5;
  if (!(mask & 5)) mask |= 10;
  else if (!(mask & 10)) mask |= 5;
  for (let i = 0; i < 4; i++) {
    if (!(mask & (1 << i))) continue;
    const angle = (i * Math.PI) / 2,
      c = Math.cos(angle),
      v = Math.sin(angle);
    if (age >= 6)
      s.box("#798188", c, 0.03, v, 2, 0.08, 2.25).rotation.y = -angle;
    for (const d of [0.35, 1, 1.67])
      s.box(
        age >= 6 ? "#c0c5ba" : oak,
        d * c,
        age >= 6 ? 0.096 : 0.055,
        d * v,
        0.27,
        0.12,
        1.94,
      ).rotation.y = -angle;
    for (const side of [-0.61, 0.61]) {
      const x = c - side * v,
        z = v + side * c;
      s.box(iron, x, 0.17, z, 2.025, 0.18, 0.16).rotation.y = -angle;
      s.box("#9da3a0", x, 0.26, z, 2.035, 0.035, 0.16).rotation.y = -angle;
    }
  }
  return s.finish(age >= 6 ? "Concrete sleeper track" : "freight track");
}

function locomotive(scene: Scene, paint: string) {
  const s = new Sculpt(scene);
  s.box(iron, 0, 0.57, 0, 1.85, 0.32, 3.54);
  s.log(paint, [0, 1.24, -0.35], [0, 1.24, 1.52], 0.69);
  for (const z of [0.1, 0.91, 1.5])
    s.ring(copper, 0, 1.24, z, 1.39, 0.12).rotation.x = Math.PI / 2;
  s.log(iron, [0, 1.55, 1.08], [0, 2.68, 1.08], 0.2);
  s.box(copper, 0, 2.67, 1.08, 0.67, 0.22, 0.67);
  s.box(paint, 0, 1.56, -1, 1.79, 1.85, 1.29);
  s.box("#fbd481", 0, 1.91, -1, 1.83, 0.64, 1.09);
  s.box(iron, 0, 2.54, -1, 2.04, 0.18, 1.61);
  for (const side of [-1, 1]) {
    for (const z of [-1.12, -0.07, 1.05]) {
      s.log("#963e32", [side * 0.57, 0.53, z], [side * 0.92, 0.53, z], 0.41);
      s.ball(copper, side * 0.95, 0.54, z, 0.15, 0.25, 0.25, 7);
    }
    s.box("#d4cbb4", side, 0.54, 0, 0.08, 0.105, 2.35);
  }
  s.box(iron, 0, 1.55, 1.66, 1.12, 0.96, 0.16);
  s.ball("#ffeaa1", 0, 1.86, 1.83, 0.4, 0.4, 0.27, 8);
  for (let i = -2; i <= 2; i++)
    s.box("#bc5341", i * 0.32, 0.75, 1.68, 0.17, 0.48, 0.21).rotation.x = -0.36;
  const mesh = s.finish("freight train");
  mesh.isPickable = false;
  return mesh;
}

function modernFreight(scene: Scene, paint: string) {
  const s = new Sculpt(scene);
  s.box(iron, 0, 0.65, 0, 1.9, 0.37, 3.54);
  s.box(paint, 0, 1.22, 0, 1.81, 0.92, 3.43);
  s.box("#e2ae44", 0, 1.37, 0, 1.85, 0.17, 3.49);
  s.box("#528393", 0, 1.96, 0.79, 1.83, 0.64, 1.61);
  s.box("#f1e7cd", 0, 2.34, 0.77, 1.98, 0.17, 1.83);
  for (const d of [-1, 1]) {
    for (const z of [-1.17, -0.41, 0.4, 1.16])
      s.log(iron, [d * 0.51, 0.51, z], [d * 0.79, 0.51, z], 0.33);
    s.box(iron, d * 0.81, 1.97, 1.57, 0.14, 0.62, 0.18);
    s.box("#ffdc7a", d * 0.68, 1.09, 1.76, 0.29, 0.23, 0.1);
    for (let j = 0; j < 4; j++)
      s.box(iron, d * 0.92, 1.06, -0.31 - j * 0.31, 0.07, 0.29, 0.17);
  }
  s.box(iron, 0, 1.75, -0.87, 1.54, 0.21, 1.26);
  // Twin pickup arms on an insulated base, headlamp and split windscreen.
  s.box("#263944", 0, 1.96, 1.606, 0.085, 0.65, 0.065);
  s.box("#ffecbb", 0, 2.41, 1.6, 0.47, 0.21, 0.19);
  for (const d of [-1, 1]) {
    const x = d * 0.42;
    s.log(copper, [x, 1.92, -0.42], [x * 0.86, 2.33, -1.19], 0.06);
    s.log(copper, [x * 0.86, 2.33, -1.19], [x * 0.72, 2.69, -0.61], 0.055);
    s.box(iron, x, 1.94, -0.42, 0.19, 0.24, 0.21);
  }
  s.box(iron, 0, 2.71, -0.61, 1.38, 0.1, 0.17);
  const engine = s.finish("Modern freight locomotive");
  const base = new Sculpt(scene),
    load = new Sculpt(scene);
  base.box(iron, 0, 0.7, 0, 1.86, 0.24, 3.25);
  for (const z of [-1.02, 1.02])
    base.log(iron, [-0.62, 0.49, z], [0.62, 0.49, z], 0.32);
  for (const d of [-1, 1])
    base.box("#daa441", 0, 0.89, d * 1.55, 1.81, 0.19, 0.16);
  load.box("#bb6444", 0, 1.47, 0, 1.69, 1.3, 2.93);
  for (const d of [-1, 1])
    for (let i = -3; i <= 3; i++)
      load.box("#984b35", d * 0.85, 1.48, i * 0.39, 0.057, 1.22, 0.11);
  const wagon = base.finish("Container flatcar"),
    cargo = load.finish("Freight container");
  cargo.parent = wagon;
  return { engine, wagon, cargo };
}

function rollingStock(scene: Scene, paint: string) {
  const base = new Sculpt(scene),
    load = new Sculpt(scene);
  base.box(iron, 0, 0.68, 0, 1.81, 0.25, 3.2);
  for (const side of [-1, 1]) {
    for (const z of [-1.04, 1.04]) {
      base.log(iron, [side * 0.52, 0.49, z], [side * 0.86, 0.49, z], 0.4);
      base.ball(copper, side * 0.88, 0.49, z, 0.14, 0.33, 0.33);
    }
    base.box(oak, side * 0.86, 1.04, 0, 0.14, 0.55, 3.06);
    base.box(oak, 0, 1.04, side * 1.49, 1.75, 0.55, 0.15);
    for (const z of [-1.31, 0, 1.31])
      base.box(iron, side * 0.94, 1, z, 0.1, 0.66, 0.15);
  }
  for (const z of [-0.88, 0, 0.88]) {
    load.box("#db9f59", 0, 1.35, z, 1.47, 1.07, 0.81);
    for (const x of [-0.46, 0.46]) load.box(iron, x, 1.35, z, 0.11, 1.1, 0.84);
  }
  const wagon = base.finish("Freight wagon"),
    cargo = load.finish("Crated shipment");
  wagon.isPickable = cargo.isPickable = false;
  cargo.parent = wagon;
  return { engine: locomotive(scene, paint), wagon, cargo };
}
function oilTanker(scene: Scene, modern: boolean) {
  const s = new Sculpt(scene);
  s.box(iron, 0, 0.66, 0, 1.72, 0.23, 3.24);
  for (const z of [-1.04, 1.04]) {
    s.log(iron, [-0.8, 0.46, z], [0.8, 0.46, z], 0.31);
    s.box(copper, 0, 0.84, z, 1.52, 0.23, 0.27);
  }
  s.log(modern ? "#e2dac4" : "#905039", [0, 1.42, -0.8], [0, 1.42, 0.8], 0.74);
  for (const z of [-0.68, 0.68])
    s.log(iron, [0, 1.42, z - 0.044], [0, 1.42, z + 0.044], 0.765);
  for (const sign of [-1, 1]) {
    s.box("#dc962f", sign * 0.755, 1.42, 0, 0.06, 0.36, 0.78);
    s.box(iron, sign * 0.796, 1.42, 0, 0.054, 0.27, 0.25).rotation.x = 0.78;
    for (const z of [-1, 1])
      s.ball(iron, sign * 0.82, 0.46, z, 0.13, 0.55, 0.55);
  }
  s.log(iron, [0, 2.09, 0], [0, 2.26, 0], 0.25);
  s.box(copper, 0, 2.48, 0, 0.71, 0.12, 0.57);
  return s.finish("Petroleum tank wagon");
}
export class RailView {
  private modern = false;
  private trains: (ReturnType<typeof rollingStock> & { tank?: Mesh })[] = [];
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
    private attachEngine: (engine: Mesh) => void,
    private paint = factionColors[0],
  ) {}
  update(
    rows: Float32Array,
    surface: (x: number, z: number) => number,
    age: number,
    tankers?: Float32Array,
  ) {
    const modern = age >= 6;
    if (this.modern !== modern) {
      this.trim(0);
      this.modern = modern;
    }
    // Engine pose, loaded lots and wagon pose, in travel order.
    for (let i = 0; i < rows.length; i += 7) {
      const id = i / 7;
      if (!this.trains[id]) {
        const stock = this.modern
          ? modernFreight(this.scene, this.paint)
          : rollingStock(this.scene, this.paint);
        this.trains.push(stock);
        if (!modern) this.attachEngine(stock.engine);
        this.shadows.addShadowCaster(stock.engine);
        this.shadows.addShadowCaster(stock.wagon);
      }
      const { engine, wagon, cargo } = this.trains[id];
      const position = (m: Mesh, j: number) => {
        const x = rows[j],
          z = rows[j + 1];
        m.position.set(x, surface(x, z) + 0.13, z);
        m.rotation.y = rows[j + 2];
      };
      position(engine, i);
      position(wagon, i + 4);
      cargo.setEnabled(rows[i + 3] > 0);
      const car = this.trains[id];
      if (tankers?.[i + 3]) {
        if (!car.tank) {
          car.tank = oilTanker(this.scene, modern);
          this.shadows.addShadowCaster(car.tank);
        }
        car.tank.setEnabled(true);
        const x = tankers[i + 4],
          z = tankers[i + 5];
        car.tank.position.set(x, surface(x, z) + 0.13, z);
        car.tank.rotation.y = tankers[i + 6];
      } else car.tank?.setEnabled(false);
    }
    this.trim(rows.length / 7);
  }
  inspect() {
    return this.trains.map(({ engine, tank }) => ({
      x: engine.position.x,
      z: engine.position.z,
      paint: this.paint,
      tank: !!tank?.isEnabled(),
    }));
  }
  focus(index: number) {
    const train = this.trains[index];
    // Center on a full consist's middle wagon so switching ends at the depot
    // doesn't move the camera by the length of the train.
    return train?.tank?.isEnabled()
      ? train.wagon.position
      : train?.engine.position;
  }
  handleCargo(motion?: { x: number; z: number; lift: number; angle: number }) {
    const { cargo } = this.trains[0];
    if (!motion) {
      cargo.position.set(0, 0, 0);
      cargo.rotation.y = 0;
      return;
    }
    // Cargo stays attached to its wagon mesh for disposal, but the
    // spreader holds its world orientation while the turntable rotates.
    const { x, z, lift, angle } = motion;
    const sn = Math.sin(angle),
      cs = Math.cos(angle);
    cargo.position.set(-(x * sn + z * cs), lift, 1.75 + x * cs - z * sn);
    cargo.rotation.y = -angle;
  }
  portal(hideEngine: boolean, hideWagon: boolean) {
    const train = this.trains[0];
    if (train) {
      train.engine.setEnabled(!hideEngine);
      train.wagon.setEnabled(!hideWagon);
    }
  }
  private trim(length: number) {
    while (this.trains.length > length) {
      const { engine, wagon, tank } = this.trains.pop()!;
      if (tank) {
        this.shadows.removeShadowCaster(tank);
        tank.dispose();
      }
      for (const m of [engine, wagon]) {
        this.shadows.removeShadowCaster(m);
        m.dispose();
      }
    }
  }
}
