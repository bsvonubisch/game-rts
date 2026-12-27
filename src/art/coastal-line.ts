import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Sculpt } from "./clay";
import { RailView } from "./railway";
import {
  coastalRoute,
  freightPier,
  atPier,
  coastProgress,
  harborMotion,
} from "../game/coastal";
import { height } from "../world/world";

const graphite = "#384752",
  bronze = "#d19044",
  brass = "#f8c763",
  sleepers = "#8d6949";
const trackHeight = (x: number, z: number) =>
  Math.max(0.56, Math.min(0.9, height(x, z) + 0.15));

function pier(scene: Scene, east: boolean) {
  const s = new Sculpt(scene);
  const dock = freightPier(east);
  s.box("#7f7970", -0.8, 0.05, 0, 11.6, 0.78, 15);
  for (let i = 0; i < 11; i++)
    s.box(
      i % 2 ? "#9c8565" : "#a58c6d",
      -0.8,
      0.48,
      i * 1.35 - 6.75,
      11.6,
      0.16,
      1.31,
    );
  for (const z of [-6.6, -3.1, 3.1, 6.6]) {
    s.box(graphite, -6.3, 0.04, z, 0.53, 2.3, 0.51);
    s.box(brass, -6.3, 1.17, z, 0.58, 0.2, 0.57);
  }
  for (const z of [-6.3, -4.7])
    for (const x of [-1.9, 1.6]) {
      s.box(z < -5 ? "#26736a" : "#bd583a", x, 1.27, z, 3.22, 1.42, 1.48);
      for (let i = -1.3; i < 1.6; i += 0.64)
        s.box("#d1b378", x + i, 1.28, z, 0.07, 1.46, 1.52);
    }
  // Ship, pilothouse, covered cargo and bow cleats.
  s.box("#8f4535", 0.2, -0.12, 10.25, 8.5, 1.14, 3.8);
  s.box(graphite, 0.2, 0.48, 10.25, 8.7, 0.67, 3.97);
  s.box("#c6ae88", 0.2, 0.86, 10.25, 8.35, 0.17, 3.6);
  s.box("#e5d7b6", 2.57, 1.83, 10.25, 2.35, 1.81, 3.08);
  s.box("#385969", 2.57, 2.13, 10.25, 2.4, 0.61, 3.15);
  s.box(brick, 2.57, 2.8, 10.25, 2.6, 0.24, 3.26);
  s.box(graphite, 3.21, 3.28, 10.25, 0.78, 0.85, 0.85);
  s.box(brick, 3.21, 3.56, 10.25, 0.83, 0.2, 0.91);
  for (const z of [9.47, 11.06])
    s.box(z < 10 ? "#a3573a" : "#598d89", -1.27, 1.6, z, 4.52, 1.28, 1.42);
  for (const z of [8.24, 12.26]) {
    s.box("#eed9b2", 0.2, 0.65, z, 8.53, 0.13, 0.08);
    for (const x of [-3.35, -1.25, 0.85, 2.95])
      s.box(graphite, x, 0.48, z, 0.42, 0.62, 0.2);
  }
  for (const z of [9.25, 10.25, 11.25])
    s.box("#e5d7b6", 1.33, 2.13, z, 0.08, 0.68, 0.09);
  for (const x of [-3, -2, -1, 0, 0.7])
    s.box("#c49869", x, 1.58, 10.25, 0.09, 1.39, 3.15);
  s.log(brass, [2.12, 2.9, 9.78], [2.12, 4.35, 9.78], 0.046);
  s.box("#e4a344", 2.4, 4.05, 9.78, 0.65, 0.38, 0.07);
  // Clearance for the entire train as the deck swings through a half turn.
  s.ring(graphite, -1, 0.6, 0, 8.35, 0.2, 48);
  for (const x of [-4.6, 2.6]) {
    for (const z of [4.6, 6.6]) {
      s.box(bronze, x, 3.8, z, 0.42, 6.6, 0.47);
      s.box(graphite, x, 0.96, z, 0.68, 0.85, 0.82);
      s.log(brass, [x, 5.5, z], [x, 6.97, z + (z < 5 ? -1.65 : 1.65)], 0.15);
    }
    s.box(brass, x, 7.17, 5.3, 0.52, 0.53, 12.12);
    s.box(graphite, x, 7.51, 5.3, 0.21, 0.17, 12.12);
    for (const z of [-0.5, 11]) s.box(brick, x, 7.54, z, 0.64, 0.42, 0.49);
    for (let i = 0; i < 5; i++)
      s.box(brass, x, 1.53 + i * 0.44, 4.35, 0.53, 0.105, 0.15);
  }
  // A short apron joins the fixed rails to the rotating deck.
  for (const z of [-0.8, 0.8]) {
    s.box(graphite, -5.27, 0.73, z, 0.68, 0.14, 0.17);
    s.box("#c6c7b5", -5.27, 0.81, z, 0.68, 0.05, 0.13);
  }
  s.box(brick, 2.85, 6.41, 8.06, 1.56, 1.14, 1.52);
  s.box("#486776", 2.85, 6.45, 8.06, 1.6, 0.64, 1.57);
  s.box("#fbd481", 2.85, 7.04, 8.06, 1.73, 0.14, 1.65);
  const mesh = s.finish("Island freight pier");
  mesh.position.set(dock.x, 0, dock.z);
  if (!east) mesh.rotation.y = Math.PI;
  const child = (name: string) => {
    const part = s.finish(name);
    part.parent = mesh;
    return part;
  };
  for (let i = -9; i <= 9; i++) {
    const x = i * 0.42;
    const length = 2 * Math.sqrt(4.05 ** 2 - x * x);
    s.box(i % 2 ? "#86654c" : "#94775b", x, 0.625, 0, 0.407, 0.115, length);
  }
  for (const side of [-0.8, 0.8]) {
    s.box(graphite, 0, 0.73, side, 7.9, 0.14, 0.17);
    s.box("#c6c7b5", 0, 0.81, side, 7.9, 0.05, 0.13);
  }
  for (const x of [-3.6, 3.6])
    for (const z of [-1.4, 1.4]) s.box(brass, x, 0.725, z, 0.36, 0.09, 0.43);
  const table = child("Locomotive turntable");
  table.position.x = -1;
  s.box("#eab34a", 0, 7.88, 0, 7.86, 0.42, 0.6);
  for (const x of [-3.6, 3.6]) s.box(graphite, x, 7.68, 0, 0.63, 0.36, 1.28);
  const gantry = child("Traveling bridge");
  gantry.position.x = -1;
  s.box(brick, 0, 8.23, 0, 1.65, 0.42, 0.93);
  s.box(bronze, 0, 7.6, 0, 1.34, 0.3, 0.76);
  const winch = child("Crane trolley");
  for (const x of [-0.52, 0.52]) s.box(graphite, x, 0.5, 0, 0.065, 1, 0.065);
  const cable = child("Crane hoist");
  s.box(brass, 0, 0.12, 0, 2.42, 0.19, 0.38);
  for (const x of [-1, 1]) s.box(graphite, x, 0, 0, 0.22, 0.21, 0.94);
  const latch = child("Container spreader");
  return { mesh, table, gantry, winch, cable, latch };
}
const brick = "#a34932";
type Route = ReturnType<typeof coastalRoute>;
function trestle(scene: Scene, route: Route) {
  const s = new Sculpt(scene);
  for (const [i, p] of route.points.entries()) {
    if (p.distance < 4 || p.distance > route.distance - 5.2 || p.under)
      continue;
    const { x, z, yaw } = p;
    const h = trackHeight(x, z);
    const piece = (
      color: string,
      side: number,
      y: number,
      w: number,
      d: number,
      len: number,
    ) => {
      s.box(
        color,
        x + Math.cos(yaw) * side,
        y,
        z - Math.sin(yaw) * side,
        w,
        d,
        len,
      ).rotation.y = yaw;
    };
    piece("#696351", 0, h - 0.05, 2.86, 0.24, 1.07);
    piece(sleepers, 0, h + 0.075, 2.47, 0.15, 0.41);
    for (const side of [-0.8, 0.8]) {
      piece(graphite, side, h + 0.18, 0.17, 0.14, 1.05);
      piece("#c6c7b5", side, h + 0.25, 0.13, 0.04, 1.05);
      if (i % 4 === 0) piece(graphite, side, h - 0.87, 0.31, 1.7, 0.34);
    }
    const next = route.points[i + 1],
      last = route.points[i - 1];
    if (next?.under || last?.under) {
      for (const side of [-1.38, 1.38])
        piece("#857863", side, h + 1.6, 0.55, 3.6, 0.67);
      piece("#b39d72", 0, h + 3.45, 3.58, 0.44, 0.78);
      piece(brass, 0, h + 3.39, 0.6, 0.25, 0.83);
    }
  }
  if (!s.parts.length) return;
  return s.finish("Coastal railway");
}

export class CoastalLine {
  private port?: ReturnType<typeof pier>;
  private track?: Mesh;
  private line?: Route;
  private site = -1;
  private buildings: Float32Array = new Float32Array();
  private train: RailView;
  private rows = new Float32Array(7);
  private empty = new Float32Array(0);
  constructor(
    private scene: Scene,
    shadows: ShadowGenerator,
    private east: boolean,
    attachEngine: (engine: Mesh) => void,
  ) {
    this.train = new RailView(scene, shadows, attachEngine);
  }
  focus() {
    return this.train.focus(0);
  }
  update(r: number[], age: number, data: Float32Array) {
    if (age < 5 && !this.port) return;
    if (age >= 5 && !this.port) this.port = pier(this.scene, this.east);
    this.port?.mesh.setEnabled(age >= 5);
    const id = r[0] ?? -1;
    const previous = this.buildings;
    let changed = this.site !== id || data.length !== previous.length;
    if (id >= 0 && !changed)
      for (let j = 0; j < data.length; j += 4) {
        if (
          data[j] !== previous[j] ||
          data[j + 1] !== previous[j + 1] ||
          data[j + 2] !== previous[j + 2] ||
          data[j + 3] < 0 !== previous[j + 3] < 0
        ) {
          changed = true;
          break;
        }
      }
    if (changed) {
      this.site = id;
      this.buildings = data;
      this.track?.dispose();
      this.line =
        id >= 0 && data[id * 4] === 28
          ? coastalRoute(data, id, this.east)
          : undefined;
      this.track = this.line ? trestle(this.scene, this.line) : undefined;
    }
    const line = this.line;
    const port = this.port;
    const moving = !!line && !!r[6] && line.distance >= 8;
    const p = moving ? r[7] : 0;
    const pose = harborMotion(p);
    if (port && age >= 5) {
      // Away from the loading window, raise the latch clear of the tracks.
      const clearance =
        1 - Math.max(0, Math.min(1, (Math.min(p, 1 - p) - 0.3) / 0.05));
      const y = (age >= 6 ? 2.84 : 2.63) + pose.lift + 1.8 * clearance;
      port.gantry.position.z = pose.z;
      port.winch.position.set(pose.x - 1, 0, pose.z);
      port.cable.position.set(pose.x - 1, y, pose.z);
      port.cable.scaling.y = 7.6 - y;
      port.latch.position.set(pose.x - 1, y, pose.z);
      port.table.rotation.y = pose.angle;
    }
    if (!line || !moving) {
      if (this.rows[3]) this.train.update(this.empty, trackHeight, age);
      this.rows[3] = 0;
      return;
    }
    const back = p >= 0.5;
    const d = 5.75 + coastProgress(p) * (line.distance - 6.75);
    const place = (offset: number, at: number) => {
      let i = 0;
      while (i + 1 < line.points.length && line.points[i + 1].distance <= at)
        i++;
      const point = line.points[i];
      const delta = at - point.distance;
      this.rows[offset] = point.x + delta * Math.sin(point.yaw);
      this.rows[offset + 1] = point.z + delta * Math.cos(point.yaw);
      this.rows[offset + 2] = point.yaw + (back && !offset ? Math.PI : 0);
      return point.under;
    };
    let hideEngine = false,
      hideWagon = false;
    const turning = atPier(p);
    if (turning) {
      const sign = this.east ? 1 : -1;
      for (const offset of [0, 4]) {
        const end = (offset === 0 ? 1.75 : -1.75) * sign;
        this.rows[offset] = line.pier.x - sign + end * Math.cos(pose.angle);
        this.rows[offset + 1] = line.pier.z - end * Math.sin(pose.angle);
        this.rows[offset + 2] = (sign * Math.PI) / 2 + pose.angle;
      }
    } else {
      hideEngine = place(0, d + (back ? -1.75 : 1.75));
      hideWagon = place(4, d + (back ? 1.75 : -1.75));
    }
    this.rows[3] = r[6];
    this.train.update(this.rows, trackHeight, age);
    this.train.portal(hideEngine, hideWagon);
    this.train.handleCargo(turning ? pose : undefined);
  }
}
