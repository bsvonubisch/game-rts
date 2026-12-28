import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Sculpt } from "./clay";
import { factionColors } from "../game/colors";

const oak = "#915e3c",
  light = "#e1ae70",
  iron = "#374758",
  brass = "#ffcd69",
  cream = "#f9e3b2";
function pier(s: Sculpt, age: number, team: string) {
  const paint = age >= 5 ? iron : oak;
  for (let i = 0; i < 11; i++)
    s.box(
      age >= 5 ? "#819299" : i % 2 ? "#ad794c" : "#c9935e",
      0,
      0.43,
      i * 0.35,
      3.8,
      0.22,
      0.337,
    );
  for (const x of [-1.66, 1.66]) {
    for (const z of [0.12, 1.85, 3.45]) {
      s.log(paint, [x, -0.74, z], [x, 0.97, z], 0.145);
      s.ring(brass, x, 0.8, z, 0.31, 0.06);
    }
    s.log(paint, [x, 0.9, 0], [x, 0.9, 1.86], 0.074);
  }
  s.log(paint, [-1.65, 0.82, 0.12], [-1.65, 3.7, 0.12], 0.095);
  s.box(team, -1.02, 3.12, 0.12, 1.28, 0.84, 0.12);
  s.box(brass, -0.6, 3.12, 0.12, 0.17, 0.88, 0.14);
  if (age >= 3) {
    for (const x of [0.28, 1.44])
      s.log(paint, [x, 0.5, 0.5], [x, 2, 0.5], 0.08);
    s.box(team, 0.84, 2, 0.61, 1.79, 0.23, 1.36);
    s.box(cream, 0.84, 1.06, 0.53, 1.17, 1.01, 0.71);
    s.box(iron, 0.84, 1.18, 0.91, 0.86, 0.37, 0.09);
  }
  if (age >= 5) {
    s.box(iron, -1.25, 1.65, 2.7, 0.36, 2.4, 0.4);
    s.log("#e39a37", [-1.25, 2.67, 2.7], [0.7, 3.98, 3.42], 0.14);
    s.log(iron, [0.7, 3.98, 3.42], [0.7, 2.6, 3.42], 0.04);
    s.box(brass, 0.7, 2.54, 3.42, 0.19, 0.3, 0.2);
  }
  return s.finish("Harbor · jetty");
}
function hull(s: Sculpt, age: number, team: string, cargo = false) {
  const powered = age >= 5,
    paint = powered ? iron : oak;
  for (let i = 0; i < 9; i++) {
    const w = [1.55, 1.96, 2.09, 2.14, 2.14, 2.06, 1.87, 1.45, 0.84][i];
    const z = (i - 4) * 0.5;
    s.box(paint, 0, 0.03, z, w, 0.73, 0.53);
    s.box(i % 2 ? "#c19460" : light, 0, 0.395, z, w - 0.19, 0.11, 0.48);
    for (const sign of [-1, 1])
      s.box(team, (sign * (w - 0.12)) / 2, 0.57, z, 0.16, 0.4, 0.52);
  }
  s.box(team, 0, 0.59, -2.16, 1.57, 0.4, 0.15);
  s.log(paint, [0, 0.36, -1.76], [0, 2.12, -1.76], 0.065);
  s.box(team, 0.39, 1.88, -1.76, 0.78, 0.45, 0.07);
  if (age < 5) {
    for (const z of [-1.32, -0.57, 0.32, 1.08])
      s.box(oak, 0, 0.59, z, 1.93, 0.16, 0.26);
    for (const side of [-1, 1])
      for (const z of [-1, -0.28, 0.44]) {
        s.log(
          light,
          [side * 0.6, 0.85, z + 0.29],
          [side * 1.65, 0.16, z - 0.35],
          0.055,
        );
        s.box(oak, side * 1.65, 0.14, z - 0.35, 0.15, 0.25, 0.36);
      }
    if (age >= 2) {
      s.log(oak, [0, 0.35, 0], [0, 3.75, 0], 0.082);
      s.log(oak, [-1.54, 3.3, 0], [1.54, 3.3, 0], 0.074);
      for (let i = -3; i <= 3; i++) {
        const strip = s.box(
          i === 0 || (age >= 4 && Math.abs(i) === 3) ? team : cream,
          i * 0.38,
          2.31,
          0.25 - i * i * 0.021,
          0.39,
          1.84,
          0.12,
        );
        strip.rotation.y = i * 0.1;
      }
    }
    if (age === 4)
      for (const x of [-1, 1])
        s.log(iron, [x * 0.55, 0.8, 1], [x * 1.4, 0.92, 1], 0.13);
  } else {
    s.box("#d9d2b3", 0, 0.85, -0.91, 1.64, 0.98, 1.01);
    s.box("#304b5e", 0, 1.24, -0.91, 1.71, 0.42, 1.07);
    s.box(team, 0, 1.52, -0.91, 1.99, 0.18, 1.25);
    if (age === 5) {
      s.log(iron, [0, 1.2, -0.92], [0, 2.25, -0.92], 0.23);
      s.ring(brass, 0, 2.17, -0.92, 0.48, 0.06);
    } else {
      s.log(iron, [0.52, 1.56, -0.92], [0.52, 2.45, -0.92], 0.04);
      s.box(cream, 0.53, 2.3, -0.93, 0.62, 0.18, 0.18);
    }
  }
  s.box(brass, 0, 0.69, 2.07, 0.72, 0.24, 0.14);
  if (cargo) {
    for (const side of [-1, 1]) {
      s.box(iron, side * 1.07, 0.27, -0.1, 0.35, 0.7, 3.54);
      for (const z of [-1, 0, 1])
        s.ring("#28323b", side * 1.27, 0.41, z, 0.45, 0.11, 12).rotation.z =
          Math.PI / 2;
    }
    s.box(brass, 0, 0.78, 1.71, 1.42, 0.09, 0.16);
  }
  const boat = s.finish(cargo ? "Fleet · cargo" : "Fleet · transport");
  for (const sign of [-1, 1])
    s.log(
      "#b9e5e0",
      [0.92 * sign, 0.14, -0.96],
      [1.55 * sign, 0.14, -3.15],
      0.055,
    );
  const wake = s.finish("Foam");
  wake.parent = boat;
  if (cargo) {
    for (const z of [0.35, 1.07]) {
      s.box("#b95832", 0, 1, z, 1.43, 0.68, 0.64);
      for (const x of [-0.54, -0.27, 0, 0.27, 0.54])
        s.box("#ebad72", x, 1.03, z, 0.06, 0.7, 0.67);
    }
  } else
    for (const x of [-0.42, 0.42])
      for (const z of [0.3, 1.1]) {
        s.box(team, x, 0.84, z, 0.47, 0.67, 0.43);
        s.log("#c68555", [x, 1.17, z], [x, 1.36, z], 0.21);
        s.box(paint, x, 1.47, z, 0.46, 0.17, 0.48);
      }
  const passengers = s.finish("Embarked");
  passengers.parent = boat;
  return { boat, wake, passengers };
}
export class FleetView {
  private models = new Map<
    number,
    { age: number; dock: Mesh; ship: ReturnType<typeof hull> }
  >();
  private marker: Mesh;
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {
    const s = new Sculpt(scene);
    s.ring(brass, 0, 0.67, 0, 5, 0.15, 36);
    s.ring(cream, 0, 0.67, 0, 4.52, 0.08, 36);
    this.marker = s.finish("Shore preview");
    this.marker.setEnabled(false);
  }
  mark(x?: number, z = 0) {
    this.marker.setEnabled(x !== undefined);
    if (x !== undefined) this.marker.position.set(x, 0, z);
  }
  update(data: Float32Array) {
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 20) {
      const team = data[i],
        age = data[i + 1];
      seen.add(team);
      let model = this.models.get(team);
      if (!model || model.age !== age) {
        if (model) this.remove(team);
        const s = new Sculpt(this.scene);
        model = {
          age,
          dock: pier(s, age, factionColors[team % 4]),
          ship: hull(s, age, factionColors[team % 4], team >= 4),
        };
        for (const m of [model.dock, model.ship.boat])
          this.shadows?.addShadowCaster(m, false);
        this.models.set(team, model);
      }
      const { dock, ship } = model;
      dock.setEnabled(!!data[i + 19]);
      dock.position.set(data[i + 2], 0, data[i + 3]);
      dock.rotation.y = Math.atan2(
        data[i + 4] - data[i + 2],
        data[i + 5] - data[i + 3],
      );
      if (!ship.boat.isEnabled() || !data[i + 13])
        ship.boat.position.set(data[i + 6], 0, data[i + 7]);
      ship.boat.setEnabled(data[i + 9] > 0);
      ship.wake.setEnabled(!!data[i + 13] && (team >= 4 || !data[i + 12]));
      ship.passengers.setEnabled(data[i + 10] > (team >= 4 ? 0 : data[i + 12]));
    }
    for (const id of this.models.keys()) if (!seen.has(id)) this.remove(id);
  }
  private remove(id: number) {
    const m = this.models.get(id)!;
    for (const mesh of [m.dock, m.ship.boat]) {
      this.shadows?.removeShadowCaster(mesh, false);
      mesh.dispose();
    }
    this.models.delete(id);
  }
  frame(data: Float32Array, dt: number, t: number) {
    for (let i = 0; i < data.length; i += 20) {
      const b = this.models.get(data[i])?.ship.boat;
      if (!b || data[i + 9] <= 0) continue;
      const f = Math.min(1, dt * 22);
      b.position.x += (data[i + 6] - b.position.x) * f;
      b.position.z += (data[i + 7] - b.position.z) * f;
      b.position.y = -0.13 + Math.sin(2.4 * t + i) * 0.045;
      const a = data[i + 8] - b.rotation.y;
      b.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * f;
      b.rotation.z = Math.sin(t * 2 + i) * 0.035;
    }
  }
}
