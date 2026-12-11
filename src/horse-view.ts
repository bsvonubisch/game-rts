import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";

export function createHorseTemplate(scene: Scene) {
  const coat = new StandardMaterial("chestnut horse", scene);
  coat.diffuseColor = Color3.FromHexString("#99633f");
  coat.specularColor = Color3.Black();
  const dark = new StandardMaterial("horse mane and tack", scene);
  dark.diffuseColor = Color3.FromHexString("#382d29");
  dark.specularColor = Color3.Black();
  const cloth = new StandardMaterial("teal saddle blanket", scene);
  cloth.diffuseColor = Color3.FromHexString("#459d94");
  cloth.specularColor = Color3.Black();
  const parts: Mesh[] = [];
  function part(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat = coat,
  ) {
    const m = MeshBuilder.CreateBox(
      name,
      { width: w, height: h, depth: d },
      scene,
    );
    m.position.set(x, y, z);
    m.material = mat;
    parts.push(m);
    return m;
  }
  const body = MeshBuilder.CreateSphere(
    "horse body",
    { diameter: 1, segments: 6 },
    scene,
  );
  body.scaling.set(0.85, 0.95, 1.65);
  body.position.y = 1.28;
  body.material = coat;
  parts.push(body);
  part("horse neck", 0, 1.83, 0.65, 0.42, 1.1, 0.5).rotation.x = -0.35;
  part("horse head", 0, 2.26, 0.98, 0.44, 0.46, 0.78);
  part("muzzle", 0, 2.12, 1.34, 0.4, 0.32, 0.28, dark);
  part("mane", 0, 1.98, 0.39, 0.2, 0.9, 0.13, dark).rotation.x = -0.35;
  for (const x of [-0.16, 0.16]) part("ear", x, 2.59, 0.78, 0.12, 0.3, 0.16);
  part("tail", 0, 1.05, -0.89, 0.2, 0.9, 0.2, dark).rotation.x = 0.35;
  part("saddle blanket", 0, 1.62, -0.13, 0.96, 0.16, 0.78, cloth);
  part("saddle", 0, 1.75, -0.13, 0.62, 0.16, 0.52, dark);
  const result = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!;
  result.name = "horse template";
  result.isPickable = false;
  result.setEnabled(false);
  return result;
}
