import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";

// A single rounded clay shape, shared by smoke and luminous particles.
export function clayPuff(
  scene: Scene,
  hex: string,
  light: "lit" | "glowing" | "bright" = "lit",
) {
  const m = new StandardMaterial("Plume", scene);
  m.specularColor = Color3.Black();
  if (light === "bright") {
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(hex);
  } else {
    m.diffuseColor = Color3.FromHexString(hex);
    if (light === "glowing") m.emissiveColor = m.diffuseColor.scale(0.52);
  }
  const first = MeshBuilder.CreateSphere(
    "Clay puff",
    { segments: 5, diameter: 1 },
    scene,
  );
  first.material = m;
  first.isPickable = false;
  return first;
}
