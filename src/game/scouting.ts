import { enemySite, rivalRole, taskAt } from "./rival";
import { cellIndex } from "../world/map-size";
import { neighbors, wallShape, type Piece, type WallShape } from "./walls";

// Observations belong to places. A rival that moves a building or reuses
// its ID must not erase the old location until a scout checks that ground.
export type Observation = {
  x: number;
  z: number;
  rotation: number;
  kind: number;
  role: number;
  sideAge: number;
  progress: number;
  cell: number;
  current: boolean;
};
type View = {
  vision: Uint8Array;
  enemies: Float32Array;
  enemyInfo: Float32Array;
  sides: Uint8Array;
  rival: Float32Array;
  fog: boolean;
};
export class Scouting {
  private known = new Map<string, Observation>();
  readonly sites: Observation[] = [];
  readonly remembered = new Set<Observation>();

  private lines: (Piece & { sideAge: number; cell: number })[] = [];
  private lineShapes = new Map<number, WallShape>();
  lineAt(x: number, z: number) {
    return this.lineShapes.get(cellIndex(x, z));
  }

  // Use only the walls and tracks we have seen. A hidden demolition must
  // not change a visible wall end until its neighbor is scouted again.
  private joinLines() {
    let count = 0,
      changed = false;
    for (const s of this.sites) {
      if (
        s.role !== 10 &&
        s.role !== 11 &&
        s.role !== 5 &&
        s.role !== 13 &&
        s.role !== 29
      )
        continue;
      const p = this.lines[count];
      if (
        !p ||
        p.kind !== s.role ||
        p.x !== s.x ||
        p.z !== s.z ||
        p.rotation !== s.rotation ||
        p.sideAge !== s.sideAge
      ) {
        this.lines[count] = {
          kind: s.role,
          x: s.x,
          z: s.z,
          rotation: s.rotation,
          sideAge: s.sideAge,
          cell: s.cell,
        };
        changed = true;
      }
      count++;
    }
    if (!changed && count === this.lines.length) return;
    this.lines.length = count;
    this.lineShapes.clear();
    const towns: Piece[][] = [[], [], [], []];
    for (const p of this.lines) towns[p.sideAge & 3].push(p);
    for (const p of this.lines) {
      const town = towns[p.sideAge & 3];
      if (p.kind === 10)
        this.lineShapes.set(p.cell, wallShape(p, town, p.sideAge >> 2));
      if (p.kind === 29) {
        const mask = neighbors(p, town),
          key = "track/" + mask;
        this.lineShapes.set(p.cell, {
          mask,
          key,
          model: key,
          width: 4,
          offset: 0,
          arms: undefined,
        });
      }
    }
  }
  clear() {
    this.lines.length = 0;
    this.lineShapes.clear();
    this.known.clear();
    this.remembered.clear();
    this.sites.length = 0;
  }
  observe({ vision, enemies, enemyInfo, sides, rival, fog }: View) {
    this.sites.length = 0;
    this.remembered.clear();
    for (const site of this.known.values()) site.current = false;
    for (let id = 0; id < enemies.length / 8; id++) {
      const i = 8 * id,
        kind = enemyInfo[id * 3];
      if (enemies[i + 3] <= 0 || !enemySite(kind)) continue;
      const x = enemies[i],
        z = enemies[i + 1],
        cell = cellIndex(x, z);
      const key = x + "," + z;
      const row = taskAt(id);
      // Developer reveal may display the true town but never teach it
      // to the player. Only the player's own sight updates their records.
      const visible = vision[cell] === 2;
      if (fog && !visible) continue;
      let site = visible ? this.known.get(key) : undefined;
      if (!site) {
        site = {
          x,
          z,
          cell,
          kind,
          role: rivalRole(kind),
          rotation: 0,
          sideAge: 0,
          progress: 1,
          current: true,
        };
        if (visible) this.known.set(key, site);
      }
      site.kind = kind;
      site.role = rivalRole(kind);
      site.rotation = enemies[i + 2];
      site.sideAge = sides[id];
      site.progress = rival[row] === 6 ? rival[row + 3] : 1;
      site.current = true;
      if (!fog) this.sites.push(site);
    }
    for (const [key, site] of this.known) {
      if (!site.current && vision[site.cell] !== 1) {
        this.known.delete(key);
        continue;
      }
      if (!fog) continue;
      this.sites.push(site);
      if (!site.current) this.remembered.add(site);
    }
    this.joinLines();
  }
}
