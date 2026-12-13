import { AGES } from "./ages";
export type ActivityEvent = { seconds: number; text: string; loss: boolean };
export class ActivityHistory {
  private units: boolean[] = [];
  private buildings: { active: boolean; complete: boolean; kind: number }[] =
    [];
  private tick = -1;
  private age = 0;
  private rivalAge = 0;
  events: ActivityEvent[] = [];
  update(
    tick: number,
    combat: Float32Array,
    details: Float32Array,
    buildings: Float32Array,
    health: Float32Array,
    unitName: (kind: number) => string,
    buildingName: (kind: number) => string,
    age = 0,
    rivalAge = 0,
  ) {
    const reset = this.tick < 0 || tick < this.tick,
      added: ActivityEvent[] = [];
    if (reset) {
      this.units = [];
      this.buildings = [];
      this.events = [];
    }
    const add = (text: string, loss = false) =>
      added.push({ seconds: Math.floor(tick / 30), text, loss });
    if (!reset && age > this.age)
      add(
        age === 1
          ? "Bronze Age reached · Chariot workshops, towers and healers unlocked"
          : age === 2
            ? "Iron Age reached · Mines, walls and siege unlocked"
            : age === 6
              ? "Modern Age reached · Power stations and freight trucks unlocked"
              : age === 5
                ? "Industrial Age reached · Steam & steel"
                : age === 4
                  ? "Gunpowder Age reached · Refine sulfur at a powder mill"
                  : "Medieval Age reached · Keeps, sawmills, knights and trebuchets unlocked",
      );
    this.age = age;
    if (!reset && rivalAge > this.rivalAge)
      add("Rival settlement reached the " + AGES[rivalAge].name);
    this.rivalAge = rivalAge;
    for (let id = 0; id < combat.length / 4; id++) {
      const alive = combat[id * 4] > 0,
        previous = this.units[id];
      if (!reset) {
        if (alive && !previous) add(unitName(details[id * 5]) + " created");
        if (!alive && previous) add(unitName(details[id * 5]) + " lost", true);
      }
      this.units[id] = alive;
    }
    for (let id = 0; id < buildings.length / 4; id++) {
      const kind = buildings[id * 4],
        progress = buildings[id * 4 + 3],
        active = progress >= 0,
        complete = progress >= 1,
        previous = this.buildings[id];
      if (!reset) {
        if (complete && !previous?.complete)
          add(buildingName(kind) + " constructed");
        if (!active && previous?.active)
          add(
            buildingName(previous.kind) +
              (health[id * 2] <= 0 ? " destroyed" : " demolished"),
            health[id * 2] <= 0,
          );
      }
      this.buildings[id] = { active, complete, kind };
    }
    this.tick = tick;
    this.events.push(...added);
    if (this.events.length > 100)
      this.events.splice(0, this.events.length - 100);
    return { added, reset };
  }
}
