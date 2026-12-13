import type { Scene } from "@babylonjs/core/scene";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";

// Keep a generous margin for shadows and one frame of camera movement.
// Babylon otherwise visits every child mesh, even in a distant district.
export function nearView(scene: Scene, point: Vector3, margin: number) {
  const planes = scene.frustumPlanes;
  if (planes)
    for (const plane of planes)
      if (plane.dotCoordinate(point) < -margin) return false;
  return true;
}
