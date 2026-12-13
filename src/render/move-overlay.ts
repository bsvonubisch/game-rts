import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
type Point = { x: number; z: number };
type Segment = [Point, Point];

// Reuse two line buffers instead of allocating meshes for each unit or mouse move.
class GroundLines {
  private mesh: LinesMesh | null = null;
  private positions = new Float32Array(0);
  private used = 0;
  constructor(
    private scene: Scene,
    private name: string,
    private color: string,
  ) {}
  draw(segments: Segment[], ground: (x: number, z: number) => number) {
    if (!segments.length) {
      this.mesh?.setEnabled(false);
      return;
    }
    const length = segments.length * 6;
    if (!this.mesh || length > this.positions.length) {
      this.mesh?.dispose();
      const capacity = 2 ** Math.ceil(Math.log2(Math.max(32, segments.length)));
      this.positions = new Float32Array(capacity * 6);
      this.used = 0;
      // Line topology stays fixed. Stream positions without rebuilding bounds
      // or creating nested arrays on every large formation order.
      this.mesh = MeshBuilder.CreateLineSystem(
        this.name,
        {
          lines: Array.from({ length: capacity }, () => [
            new Vector3(),
            new Vector3(),
          ]),
          updatable: true,
        },
        this.scene,
      );
      this.mesh.color = Color3.FromHexString(this.color);
      this.mesh.alpha = 0.85;
      this.mesh.isPickable = false;
      this.mesh.alwaysSelectAsActiveMesh = true;
    }
    const p = this.positions;
    let at = 0;
    for (const segment of segments) {
      for (const point of segment) {
        p[at] = point.x;
        p[at + 1] =
          at >= 3 && p[at - 3] === p[at] && p[at - 1] === Math.fround(point.z)
            ? p[at - 2]
            : ground(point.x, point.z) + 0.2;
        p[at + 2] = point.z;
        at += 3;
      }
    }
    p.fill(0, length, this.used);
    this.used = length;
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, p, false);
    this.mesh.setEnabled(true);
  }
  hide() {
    this.mesh?.setEnabled(false);
  }
}
function circle(segments: Segment[], p: Point, r: number) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      b = ((i + 1) / 12) * Math.PI * 2;
    segments.push([
      { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r },
      { x: p.x + Math.sin(b) * r, z: p.z + Math.cos(b) * r },
    ]);
  }
}
function terrainLine(segments: Segment[], a: Point, b: Point) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 1.5));
  for (let i = 0; i < steps; i++)
    segments.push([
      {
        x: a.x + ((b.x - a.x) * i) / steps,
        z: a.z + ((b.z - a.z) * i) / steps,
      },
      {
        x: a.x + ((b.x - a.x) * (i + 1)) / steps,
        z: a.z + ((b.z - a.z) * (i + 1)) / steps,
      },
    ]);
}
export class MoveOverlay {
  private routeLines: GroundLines;
  private previewLines: GroundLines;
  private routes: { id: number; points: Point[] }[] = [];
  constructor(scene: Scene) {
    this.routeLines = new GroundLines(scene, "movement routes", "#dfc58d");
    this.previewLines = new GroundLines(
      scene,
      "formation facing preview",
      "#b7edbd",
    );
  }
  updateRoutes(
    data: Float32Array,
    ground: (x: number, z: number) => number,
    selected: Set<number>,
  ) {
    const segments: Segment[] = [];
    this.routes = [];
    for (let at = 0; at < data.length;) {
      const id = data[at++],
        count = data[at++],
        points: Point[] = [];
      if (!selected.has(id)) {
        at += count * 2;
        continue;
      }
      for (let i = 0; i < count; i++)
        points.push({ x: data[at++], z: data[at++] });
      for (let i = 1; i < points.length; i++)
        terrainLine(segments, points[i - 1], points[i]);
      if (points.length) circle(segments, points[points.length - 1], 0.45);
      this.routes.push({ id, points });
    }
    this.routeLines.draw(segments, ground);
  }
  preview(
    slots: Point[],
    origin: Point,
    angle: number,
    ground: (x: number, z: number) => number,
  ) {
    const segments: Segment[] = [],
      forward = { x: Math.sin(angle), z: Math.cos(angle) },
      right = { x: Math.cos(angle), z: -Math.sin(angle) };
    for (const p of slots) {
      circle(segments, p, 0.55);
      const tip = { x: p.x + forward.x * 0.9, z: p.z + forward.z * 0.9 };
      segments.push([p, tip]);
    }
    const tip = { x: origin.x + forward.x * 4, z: origin.z + forward.z * 4 };
    terrainLine(segments, origin, tip);
    for (const sign of [-1, 1])
      segments.push([
        tip,
        {
          x: tip.x - forward.x + right.x * sign * 0.65,
          z: tip.z - forward.z + right.z * sign * 0.65,
        },
      ]);
    this.previewLines.draw(segments, ground);
  }
  clearPreview() {
    this.previewLines.hide();
  }
  reset() {
    this.clearPreview();
    this.routeLines.hide();
    this.routes = [];
  }
  inspect() {
    return this.routes;
  }
}
