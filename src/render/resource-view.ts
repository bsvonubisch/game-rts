import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { resources, height, RESOURCE_CAPACITY } from "../world/world";
export function resourceStage(id: number, amount: number, growth: number) {
  const r = resources[id];
  if (growth < 0) return "cleared";
  if (amount <= 0.001) return r.kind === "tree" ? "cleared" : "depleted";
  const ratio = amount / RESOURCE_CAPACITY[r.kind];
  return ratio > 0.67
    ? "full"
    : ratio > 0.33
      ? "partly harvested"
      : "nearly exhausted";
}
export class ResourceView {
  private lastState: string[] = [];
  private records: {
    originals: { mesh: Mesh; position: Vector3; scale: Vector3 }[];
    extras: Mesh[];
    origin: Vector3;
  }[] = [];
  constructor(scene: Scene, shadows: ShadowGenerator) {
    const rock = new StandardMaterial("quarry fragments", scene);
    rock.diffuseColor = Color3.FromHexString("#a49d99");
    rock.specularColor = Color3.Black();
    const parts: Mesh[][] = resources.map(() => []);
    for (const mesh of scene.meshes) {
      const id = mesh.metadata?.resourceId;
      if (id !== undefined) parts[id].push(mesh as Mesh);
    }
    for (let id = 0; id < resources.length; id++) {
      const r = resources[id];
      const origin = new Vector3(r.x, height(r.x, r.z), r.z);
      const originals = parts[id].map((m) => ({
        mesh: m as Mesh,
        position: m.position.clone(),
        scale: m.scaling.clone(),
      }));
      const extras: Mesh[] = [];
      if (r.kind !== "tree") {
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + 0.5;
          const chip = MeshBuilder.CreateIcoSphere(
            "stone fragments",
            { radius: 0.35 + (k % 2) * 0.12, subdivisions: 2, flat: false },
            scene,
          );
          chip.material = rock;
          chip.position.set(
            r.x + Math.cos(a) * r.radius * 0.9,
            origin.y + 0.18,
            r.z + Math.sin(a) * r.radius * 0.9,
          );
          chip.scaling.y = 0.65;
          extras.push(chip);
        }
      }
      for (const mesh of extras) {
        mesh.metadata = { resourceId: id };
        mesh.isPickable = true;
        mesh.setEnabled(false);
        shadows.addShadowCaster(mesh);
      }
      this.records.push({ originals, extras, origin });
    }
  }
  update(remaining: Float32Array, growth: Float32Array) {
    for (let id = 0; id < this.records.length; id++) {
      const r = resources[id],
        record = this.records[id],
        amount = remaining[id] ?? RESOURCE_CAPACITY[r.kind],
        g = growth[id] ?? 1,
        ratio = amount / RESOURCE_CAPACITY[r.kind];
      const cleared = g < 0;
      const state = `${cleared}:${amount <= 0.001}:${ratio > 0.67 ? 2 : ratio > 0.33 ? 1 : 0}`;
      if (this.lastState[id] === state) continue;
      this.lastState[id] = state;
      if (r.kind === "tree") {
        const stage = ratio > 0.67 ? 0 : ratio > 0.33 ? 1 : 2;
        for (const { mesh } of record.originals) {
          const visible =
            !cleared && amount > 0.001 && mesh.metadata?.treeStage === stage;
          mesh.setEnabled(visible);
          mesh.isPickable = visible;
        }
      } else {
        const visible = amount > 0.001 && !cleared;
        const scale = ratio > 0.67 ? 1 : ratio > 0.33 ? 0.7 : 0.38;
        for (const part of record.originals) {
          part.mesh.unfreezeWorldMatrix();
          part.mesh.setEnabled(visible);
          part.mesh.isPickable = visible;
          part.mesh.scaling.copyFrom(part.scale.scale(scale));
          part.mesh.position.copyFrom(
            record.origin.add(
              part.position.subtract(record.origin).scale(scale),
            ),
          );
          part.mesh.freezeWorldMatrix();
        }
        record.extras.forEach((chip, k) => {
          const show = visible && ratio <= 0.67 && (ratio > 0.33 || k < 2);
          chip.setEnabled(show);
          chip.isPickable = show;
        });
      }
    }
  }
}
