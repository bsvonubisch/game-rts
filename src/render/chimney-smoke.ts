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
  trail?: { start: Vector3; previous: number }[];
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

  attach(
    id: number,
    root: TransformNode,
    opening: Vector3,
    source: "house" | "station" | "engine" = "house",
  ) {
    const sprites = Array.from(
      { length: puffs },
      () => new Sprite("wisp", this.manager),
    );
    const plume = {
      id,
      cooling: source === "station",
      trail:
        source === "engine"
          ? sprites.map(() => ({ start: Vector3.Zero(), previous: 1 }))
          : undefined,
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
      const { id, root, origin, opening, sprites, trail } = plume;
      if (trail && !root.isEnabled()) {
        for (const wisp of sprites) wisp.isVisible = false;
        plume.started = undefined;
        continue;
      }
      // A locomotive can leave via the pier tunnel or swap ends at a depot.
      // Reset a recycled emitter rather than drawing a trail between trains.
      const lastX = origin.x,
        lastZ = origin.z;
      Vector3.TransformCoordinatesToRef(
        opening,
        root.computeWorldMatrix(),
        origin,
      );
      if (trail && Math.hypot(lastX - origin.x, lastZ - origin.z) > 3)
        plume.started = undefined;
      plume.started ??= time;
      const age = (time - plume.started) / (trail ? 1.06 : lifetime);
      const phase = id * 2.4 + opening.x;
      // Vary the width and density with actual station utilization.
      const scale = plume.cooling ? 1.6 + load : 1;
      const opacity = plume.cooling ? 0.08 + 0.42 * load : 0.56;
      for (let i = 0; i < puffs; i++) {
        const wisp = sprites[i];
        const t = (age + (i + ((id * 0.618) % 1)) / puffs) % 1;
        if (trail) {
          // The stack moves on. Leave each puff where it was emitted.
          const puff = trail[i];
          if (t <= age && (age === 0 || !wisp.isVisible || t < puff.previous))
            puff.start.copyFrom(origin);
          puff.previous = t;
          wisp.isVisible = t <= age;
          if (!wisp.isVisible) continue;
          wisp.position.set(
            puff.start.x + t * t * 0.68,
            puff.start.y + t * 1.93,
            puff.start.z - t * t * 0.31,
          );
          wisp.size = 0.83 + t * 1.8;
          wisp.angle = i * 2.4 + t;
          wisp.color.a = 0.89 * (1 - t) ** 1.18;
          continue;
        }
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
    return Array.from(this.plumes, ({ id, origin, sprites, trail }) => ({
      locomotive: !!trail,
      id,
      origin: origin.asArray(),
      puffs: sprites
        .filter((s) => s.isVisible)
        .map((s) => s.position.asArray()),
    }));
  }
}
