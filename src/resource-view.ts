import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { resources, height, RESOURCE_CAPACITY } from "./world";
export function resourceStage(id: number, amount: number, growth: number) {
  const r = resources[id];
  if (growth < 0) return "cleared";
  if (amount <= 0.001)
    return r.kind === "rock"
      ? "depleted"
      : growth < 0.2
        ? "stump"
        : growth < 0.55
          ? "sapling"
          : "young tree";
  const ratio =
    amount /
    (r.kind === "tree" ? RESOURCE_CAPACITY.tree : RESOURCE_CAPACITY.rock);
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
    const wood = new StandardMaterial("cut wood", scene);
    wood.diffuseColor = Color3.FromHexString("#ae8753");
    wood.specularColor = Color3.Black();
    const bark = new StandardMaterial("stump bark", scene);
    bark.diffuseColor = Color3.FromHexString("#986a43");
    bark.specularColor = Color3.Black();
    const rock = new StandardMaterial("quarry fragments", scene);
    rock.diffuseColor = Color3.FromHexString("#a49d99");
    rock.specularColor = Color3.Black();
    for (let id = 0; id < resources.length; id++) {
      const r = resources[id];
      const origin = new Vector3(r.x, height(r.x, r.z), r.z);
      const originals = scene.meshes
        .filter((m) => m.metadata?.resourceId === id)
        .map((m) => ({
          mesh: m as Mesh,
          position: m.position.clone(),
          scale: m.scaling.clone(),
        }));
      const extras: Mesh[] = [];
      if (r.kind === "tree") {
        const stump = MeshBuilder.CreateCylinder(
          "tree stump",
          {
            height: 0.4,
            diameterTop: 0.6,
            diameterBottom: 0.82,
            tessellation: 12,
          },
          scene,
        );
        stump.material = bark;
        stump.position.copyFrom(origin);
        stump.position.y += 0.2;
        extras.push(stump);
        const cut = MeshBuilder.CreateCylinder(
          "cut tree rings",
          { height: 0.025, diameter: 0.58, tessellation: 12 },
          scene,
        );
        cut.material = wood;
        cut.position.copyFrom(origin);
        cut.position.y += 0.41;
        extras.push(cut);
      } else {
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
        amount =
          remaining[id] ??
          (r.kind === "tree" ? RESOURCE_CAPACITY.tree : RESOURCE_CAPACITY.rock),
        g = growth[id] ?? 1,
        ratio =
          amount /
          (r.kind === "tree" ? RESOURCE_CAPACITY.tree : RESOURCE_CAPACITY.rock);
      const cleared = g < 0;
      const state = `${cleared}:${amount <= 0.001}:${ratio > 0.67 ? 2 : ratio > 0.33 ? 1 : 0}:${amount <= 0.001 ? g : 1}`;
      if (this.lastState[id] === state) continue;
      this.lastState[id] = state;
      if (r.kind === "tree") {
        const depleted = amount <= 0.001;
        const growing = depleted && g >= 0.2 && !cleared;
        const scale = growing ? 0.12 + Math.max(0, (g - 0.2) / 0.8) * 0.83 : 1;
        for (const part of record.originals) {
          const crown = !!part.mesh.metadata?.crown;
          const crownIndex = crown
            ? record.originals
                .filter((p) => p.mesh.metadata?.crown)
                .indexOf(part)
            : -1;
          const visible =
            !cleared &&
            (!depleted || growing) &&
            (!crown ||
              depleted ||
              ratio > 0.67 ||
              (ratio > 0.33 && crownIndex < 2) ||
              (ratio <= 0.33 && crownIndex === 0));
          part.mesh.setEnabled(visible);
          part.mesh.isPickable = visible;
          part.mesh.scaling.copyFrom(part.scale.scale(scale));
          part.mesh.position.copyFrom(
            record.origin.add(
              part.position.subtract(record.origin).scale(scale),
            ),
          );
        }
        for (const stump of record.extras) {
          stump.setEnabled(depleted && !cleared);
          stump.isPickable = depleted && !cleared;
        }
      } else {
        const visible = amount > 0.001 && !cleared;
        const scale = ratio > 0.67 ? 1 : ratio > 0.33 ? 0.7 : 0.38;
        for (const part of record.originals) {
          part.mesh.setEnabled(visible);
          part.mesh.isPickable = visible;
          part.mesh.scaling.copyFrom(part.scale.scale(scale));
          part.mesh.position.copyFrom(
            record.origin.add(
              part.position.subtract(record.origin).scale(scale),
            ),
          );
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
