import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { armor, armament, Volley } from "./naval-combat";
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
  // A pair of mooring fingers flank the bow. Leave the middle clear for
  // a transport at the fixed six-unit berth, even when it turns to leave.
  for (const sign of [-1, 1]) {
    const x = sign * 1.72;
    s.box(paint, x, 0.39, 4.14, 0.44, 0.26, 1.3);
    for (const z of [3.8, 4.16, 4.52])
      s.box(age >= 5 ? "#b6b9ad" : light, x, 0.54, z, 0.48, 0.08, 0.33);
    s.log(paint, [x, -0.6, 4.7], [x, 1.02, 4.7], 0.14);
    s.ring(brass, x, 0.9, 4.7, 0.31, 0.065);
  }
  for (const [x, z] of [
    [-1.11, 0.52],
    [-0.48, 0.56],
    [-1.11, 1.12],
  ]) {
    s.box(oak, x, 0.84, z, 0.56, 0.56, 0.52);
    for (const offset of [-0.18, 0.18])
      s.box(light, x + offset, 0.84, z, 0.056, 0.59, 0.56);
  }
  const dock = s.finish("Harbor · jetty");
  dock.scaling.set(1.59, 1.39, 1.5);
  return dock;
}
function hull(
  s: Sculpt,
  age: number,
  team: string,
  cargo: boolean,
  escort: boolean,
) {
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
      const fore = escort ? -0.59 : 0;
      s.log(oak, [0, 0.35, fore], [0, 3.75, fore], 0.082);
      s.log(oak, [-1.54, 3.3, fore], [1.54, 3.3, fore], 0.074);
      for (let i = -3; i <= 3; i++) {
        const strip = s.box(
          i === 0 || (age >= 4 && Math.abs(i) === 3) ? team : cream,
          i * 0.38,
          2.31,
          fore + 0.25 - i * i * 0.021,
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
  if (escort) armor(s, age, team);
  const boat = s.finish(
    escort ? "Fleet · warship" : cargo ? "Fleet · cargo" : "Fleet · transport",
  );
  for (const sign of [-1, 1])
    s.log(
      "#b9e5e0",
      [0.92 * sign, 0.14, -0.96],
      [1.55 * sign, 0.14, -3.15],
      0.055,
    );
  const wake = s.finish("Foam");
  wake.parent = boat;
  if (escort) {
    const gun = armament(s, age, team);
    gun.parent = boat;
    return { boat, wake, gun };
  }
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
function hullMeter(s: Sculpt) {
  s.box("#272a29", 0, 0, 0, 2.95, 0.22, 0.035);
  const bar = s.finish("Fleet · hull");
  bar.billboardMode = 7;
  s.box("#83d8aa", 0, 0, 0, 2.81, 0.12, 0.06);
  const fill = s.finish("Fleet · remaining");
  fill.parent = bar;
  bar.setEnabled(false);
  return { bar, fill };
}
export class FleetView {
  private wrecks = new Map<number, { mesh: Mesh; time: number }>();
  private models = new Map<
    number,
    {
      age: number;
      dock?: Mesh;
      ship: ReturnType<typeof hull>;
      volley?: Volley;
      shots: number;
      meter: ReturnType<typeof hullMeter>;
    }
  >();
  private marker: Mesh;
  private ring: Mesh;
  selected: number | null = null;
  pick(x: number, y: number): number | undefined {
    const hit = this.scene.pick(
      x,
      y,
      (m) => m.isEnabled() && m.isVisible && m.metadata?.navalKey !== undefined,
    );
    return hit?.pickedMesh?.metadata?.navalKey;
  }
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {
    const s = new Sculpt(scene);
    s.ring(brass, 0, 0.67, 0, 5, 0.15, 36);
    s.ring(cream, 0, 0.67, 0, 4.52, 0.08, 36);
    this.marker = s.finish("Shore preview");
    this.marker.setEnabled(false);
    s.ring("#594229", 0, 0, 0, 6, 0.16, 52);
    s.ring("#ffdf85", 0, 0.07, 0, 6, 0.11, 52);
    this.ring = s.finish("Selected ship");
    this.ring.setEnabled(false);
  }
  mark(x?: number, z = 0) {
    this.marker.setEnabled(x !== undefined);
    if (x !== undefined) this.marker.position.set(x, 0, z);
  }
  update(data: Float32Array) {
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 20) {
      if (data[i] < 12) continue;
      const key = data[i] - 12,
        ship = this.models.get(key)?.ship;
      if (!ship?.boat.isEnabled() || this.wrecks.has(key)) continue;
      ship.wake.setEnabled(false);
      const mesh = ship.boat.clone("Sinking vessel", null, false);
      for (const m of [mesh, ...mesh.getChildMeshes()]) m.metadata = null;
      this.wrecks.set(key, { mesh, time: 0 });
    }
    for (let i = 0; i < data.length; i += 20) {
      const team = data[i],
        age = data[i + 1];
      if (team >= 12) continue;
      seen.add(team);
      let model = this.models.get(team);
      if (!model || model.age !== age) {
        if (model) this.remove(team);
        const s = new Sculpt(this.scene);
        model = {
          age,
          dock: team >= 8 ? undefined : pier(s, age, factionColors[team % 4]),
          shots: data[i + 4],
          meter: hullMeter(s),
          volley: team >= 8 ? new Volley(this.scene, age) : undefined,
          ship: hull(
            s,
            age,
            factionColors[team % 4],
            team >= 4 && team < 8,
            team >= 8,
          ),
        };
        for (const m of [model.dock, model.ship.boat])
          if (m) this.shadows?.addShadowCaster(m, false);
        const { boat, gun, passengers } = model.ship;
        boat.scaling.set(1.48, 1.39, team >= 8 ? 1.7 : 1.55);
        if (team % 4 === 0) {
          for (const mesh of [model.dock, boat, gun, passengers])
            if (mesh) mesh.metadata = { navalKey: team };
        }
        model.ship.boat.position.set(data[i + 6], 0, data[i + 7]);
        model.ship.boat.rotation.y = data[i + 8];
        this.models.set(team, model);
      }
      const {
        dock,
        ship,
        meter: { bar, fill },
      } = model;
      const hp = data[i + 9];
      bar.setEnabled(hp > 0 && hp < 0.999);
      if (hp > 0) {
        fill.scaling.x = hp;
        fill.position.x = (hp - 1) * 1.405;
      }
      if (model.volley && data[i + 4] !== model.shots) {
        if (data[i + 4] > 0 && model.shots >= 0) model.volley.launch(data, i);
        model.shots = data[i + 4];
      }
      if (dock) {
        dock.setEnabled(!!data[i + 19]);
        // Extend the larger dock inland. The last two fingers project
        // over water either side of the hull.
        dock.position.set(
          data[i + 2] + (data[i + 2] - data[i + 4]) * 0.53,
          0,
          data[i + 3] + (data[i + 3] - data[i + 5]) * 0.53,
        );
        dock.rotation.y = Math.atan2(
          data[i + 4] - data[i + 2],
          data[i + 5] - data[i + 3],
        );
      }
      if (!ship.boat.isEnabled() || !data[i + 13])
        ship.boat.position.set(data[i + 6], 0, data[i + 7]);
      ship.boat.setEnabled(data[i + 9] > 0);
      ship.wake.setEnabled(!!data[i + 13] && (team >= 4 || !data[i + 12]));
      ship.passengers?.setEnabled(
        data[i + 10] > (team >= 4 ? 0 : data[i + 12]),
      );
    }
    for (const id of this.models.keys()) if (!seen.has(id)) this.remove(id);
  }
  private remove(id: number) {
    const m = this.models.get(id)!;
    m.volley?.dispose();
    m.meter.bar.dispose();
    for (const mesh of [m.dock, m.ship.boat]) {
      if (!mesh) continue;
      this.shadows?.removeShadowCaster(mesh, false);
      mesh.dispose();
    }
    this.models.delete(id);
  }
  frame(data: Float32Array, dt: number, t: number) {
    const selected =
      this.selected === null
        ? undefined
        : this.models.get(this.selected)?.ship.boat;
    this.ring.setEnabled(!!selected?.isEnabled());
    if (selected) {
      this.ring.position.set(selected.position.x, 0.24, selected.position.z);
      this.ring.rotation.y = selected.rotation.y;
      this.ring.scaling.z = this.selected === 8 ? 1.58 : 1.39;
    }
    for (const [key, wreck] of this.wrecks) {
      wreck.time += dt;
      wreck.mesh.rotation.z += dt * 1.13;
      wreck.mesh.rotation.x += dt * 0.39;
      wreck.mesh.position.y -= dt * (0.6 + wreck.time * 2.7);
      if (wreck.time > 1.8) {
        wreck.mesh.dispose();
        this.wrecks.delete(key);
      }
    }
    for (let i = 0; i < data.length; i += 20) {
      const model = this.models.get(data[i]);
      const b = model?.ship.boat;
      model?.volley?.frame(dt);
      if (b && model?.ship.gun && data[i + 4]) {
        const gun = model.ship.gun;
        const heading =
          Math.atan2(data[i + 2] - b.position.x, data[i + 3] - b.position.z) -
          b.rotation.y -
          gun.rotation.y;
        gun.rotation.y +=
          Math.atan2(Math.sin(heading), Math.cos(heading)) *
          Math.min(1, dt * 19);
      }
      if (!b || data[i + 9] <= 0) continue;
      const f = Math.min(1, dt * 22);
      b.position.x += (data[i + 6] - b.position.x) * f;
      b.position.z += (data[i + 7] - b.position.z) * f;
      if (model?.meter.bar.isEnabled())
        model.meter.bar.position.set(
          b.position.x,
          data[i + 1] >= 2 ? 5.7 : 3.5,
          b.position.z,
        );
      b.position.y = -0.13 + Math.sin(2.4 * t + i) * 0.045;
      const a = data[i + 8] - b.rotation.y;
      b.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * f;
      b.rotation.z = Math.sin(t * 2 + i) * 0.035;
    }
  }
}
