import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { Sprite } from "@babylonjs/core/Sprites/sprite";
import { MAX_BUILDINGS } from "../game/buildings";
import { SpriteManager } from "@babylonjs/core/Sprites/spriteManager";

const puffs = 9;
const lifetime = 3.6;

function smokeTexture(scene: Scene) {
  const texture = new DynamicTexture("soft hearth smoke", 64, scene, true);
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  // Soft overlapping lobes give each wisp an irregular, rounded silhouette.
  for (const [x, y, radius] of [
    [30, 34, 27],
    [41, 28, 20],
    [24, 21, 17],
  ]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, "rgba(255,249,230,0.95)");
    g.addColorStop(0.52, "rgba(233,227,211,0.72)");
    g.addColorStop(1, "rgba(210,205,196,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  texture.hasAlpha = true;
  texture.update(false);
  return texture;
}

type Plume = {
  id: number;
  root: TransformNode;
  opening: Vector3;
  origin: Vector3;
  sprites: Sprite[];
  cooling: boolean;
  started?: number;
};

/** One unlit sprite batch for all completed chimneys, driven by the game clock. */
export class ChimneySmoke {
  private manager: SpriteManager;
  private plumes = new Set<Plume>();

  constructor(scene: Scene) {
    this.manager = new SpriteManager(
      "hearth smoke",
      "",
      MAX_BUILDINGS * 2 * puffs,
      64,
      scene,
    );
    this.manager.texture = smokeTexture(scene);
    this.manager.disableDepthWrite = true;
  }

  attach(id: number, root: TransformNode, opening: Vector3, cooling = false) {
    const sprites = Array.from(
      { length: puffs },
      () => new Sprite("wisp", this.manager),
    );
    const plume = {
      id,
      cooling,
      root,
      opening,
      origin: Vector3.Zero(),
      sprites,
    };
    this.plumes.add(plume);
    root.onDisposeObservable.addOnce(() => {
      for (const sprite of sprites) sprite.dispose();
      this.plumes.delete(plume);
    });
  }

  animate(time: number, load = 0) {
    for (const plume of this.plumes) {
      const { id, root, origin, opening, sprites } = plume;
      Vector3.TransformCoordinatesToRef(
        opening,
        root.computeWorldMatrix(),
        origin,
      );
      plume.started ??= time;
      const age = (time - plume.started) / lifetime;
      const phase = id * 2.4 + opening.x;
      // Vary the width and density with actual station utilization.
      const scale = plume.cooling ? 1.6 + load : 1;
      const opacity = plume.cooling ? 0.08 + 0.42 * load : 0.56;
      for (let i = 0; i < puffs; i++) {
        const wisp = sprites[i];
        const t = (age + (i + ((id * 0.618) % 1)) / puffs) % 1;
        wisp.isVisible = t <= age;
        if (!wisp.isVisible) continue;
        const curl = Math.sin(time * 1.9 - t * 9 + phase);
        const drift = t * t * (1.85 + 0.32 * Math.sin(time * 0.8 - t * 2));
        wisp.position.set(
          origin.x + drift + t * 0.27 * curl,
          origin.y + 0.05 + t * 3.2,
          origin.z -
            drift * 0.38 +
            t * 0.19 * Math.cos(time * 1.4 - t * 8 + phase),
        );
        wisp.size =
          scale * (0.54 + 1.48 * t) * (1 + 0.12 * Math.sin(i * 3.7 + phase));
        wisp.angle = phase + i * 2.4 + t * 1.6;
        wisp.color.a = opacity * Math.min(1, t * 14) * (1 - t) ** 1.35;
      }
    }
  }

  inspect() {
    return Array.from(this.plumes, ({ id, origin, sprites }) => ({
      id,
      origin: origin.asArray(),
      puffs: sprites
        .filter((s) => s.isVisible)
        .map((s) => s.position.asArray()),
    }));
  }
}
