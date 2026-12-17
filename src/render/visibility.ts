import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";

// Keep a generous margin for shadows and one frame of camera movement.
// Babylon otherwise visits every child mesh, even in a distant district.
export function nearView(scene: Scene, point: Vector3, margin: number) {
  const planes = scene.frustumPlanes;
  if (planes)
    for (const plane of planes)
      if (plane.dotCoordinate(point) < -margin) return false;
  return true;
}

// Trees, deposits, riverbank details and tufts are frozen in world space.
// Cull them before Babylon's readiness, LOD and material checks. Keep trees
// outside the camera by enough to cast a shadow across the edge of the view.
export function limitSceneWork(scene: Scene, shadows: ShadowGenerator) {
  const candidates = { data: [] as Scene["meshes"], length: 0 };
  const shadowMap = shadows.getShadowMap();
  const casters: Scene["meshes"] = [];
  scene.getActiveMeshCandidates = () => {
    let count = 0;
    const eye = scene.activeCamera?.globalPosition;
    for (const mesh of scene.meshes) {
      if (!mesh.isEnabled()) continue;
      // The ground atlas carries grass and gravel at strategic zoom. Only
      // omit decorative clusters, never harvestable resources or units.
      const distance = mesh.metadata?.detailDistance;
      if (
        distance &&
        eye &&
        Vector3.DistanceSquared(eye, mesh.position) > distance * distance
      )
        continue;
      if (
        mesh.isWorldMatrixFrozen &&
        !mesh.parent &&
        !nearView(
          scene,
          mesh.position,
          mesh.metadata?.resourceId !== undefined ? 14 : 3,
        )
      )
        continue;
      candidates.data[count++] = mesh;
    }
    candidates.data.length = candidates.length = count;
    return candidates;
  };
  if (shadowMap)
    shadowMap.getCustomRenderList = (_, list, length) => {
      if (!list) return null;
      let count = 0;
      for (let i = 0; i < length; i++) {
        const mesh = list[i];
        if (
          mesh.isEnabled() &&
          (!mesh.isWorldMatrixFrozen ||
            mesh.parent ||
            nearView(scene, mesh.position, 14))
        )
          casters[count++] = mesh;
      }
      casters.length = count;
      return casters;
    };
}
