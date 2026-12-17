import { hudIcon } from "./hud-icons";
import { knows } from "../game/technologies";
import { AGES } from "../game/ages";
import { projects, researchRate } from "../game/technologies";
const duration = (seconds: number) => {
  const s = Math.ceil(seconds);
  return s < 60
    ? s + "s"
    : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
export class AcademyPanel {
  private host = document.getElementById("academy")!;
  private status = document.getElementById("research-status")!;
  private order = document.getElementById("research-order")!;
  private list = document.getElementById("research-list")!;
  private orderKey = "";
  private queue: number[] = [];
  private site = -1;
  private age = -1;
  private page = -1;
  private tabs = AGES.slice(1).map(({ name }, index) => {
    const age = index + 1;
    const button = document.createElement("button");
    const label = age === 4 ? "Powder" : name.replace(" Age", "");
    button.title = name;
    button.id = "research-age-" + age;
    button.innerHTML = label + "<small></small>";
    button.onclick = () => {
      this.page = Math.min(age, Math.max(...projects.map((p) => p[4])));
      this.showPage();
    };
    document.getElementById("research-ages")!.append(button);
    return {
      age,
      button,
      count: button.querySelector("small")!,
      ids: projects.flatMap((p, i) => (p[4] === age ? [i] : [])),
    };
  });
  private choices = projects.map(([title, description, seconds, icon], i) => {
    const button = document.createElement("button");
    button.id = "research-" + i;
    button.innerHTML = `${hudIcon(icon)}<span><strong>${title}</strong><small>${description}</small></span><b>${duration(seconds)}</b><i></i>`;
    button.onclick = () =>
      this.start(this.site, i, this.queue.indexOf(i) > 0 ? 0 : undefined);
    this.host.append(button);
    return {
      button,
      label: button.querySelector("b")!,
      fill: button.querySelector("i")!,
    };
  });
  constructor(
    private start: (site: number, index: number, action?: 0 | 1 | 2) => void,
  ) {}
  private updateQueue(queue: number[], active: number, paused: boolean) {
    const key = [this.site, active, Number(paused), ...queue].join("/");
    if (this.orderKey === key) return;
    this.orderKey = key;
    this.queue = queue;
    this.order.classList.toggle("hidden", !queue.length);
    document.getElementById("research-count")!.textContent =
      queue.length === 1 ? "1 project" : queue.length + " projects";
    const nodes = queue.map((id, index) => {
      const [name, , , icon] = projects[id];
      const row = document.createElement("li");
      row.dataset.project = String(id);
      row.innerHTML =
        "<small>" +
        (index + 1) +
        "</small>" +
        hudIcon(icon) +
        "<span>" +
        name +
        "</span>";
      const control = (label: string, text: string, action?: 0 | 1 | 2) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = label + " " + name;
        btn.setAttribute("aria-label", btn.title);
        btn.textContent = text;
        btn.disabled = paused;
        btn.onclick = () => this.start(this.site, id, action);
        row.append(btn);
      };
      if (index === 0)
        control(
          active < 0 ? "Resume" : "Pause",
          active < 0 ? "Resume" : "Pause",
        );
      if (index > 0) control("Move up", "↑", 1);
      if (index < queue.length - 1) control("Move down", "↓", 2);
      control("Remove", "×", 0);
      return row;
    });
    this.list.replaceChildren(...nodes);
  }
  private showPage() {
    for (const { age, button } of this.tabs) {
      button.classList.toggle(
        "hidden",
        age > this.age || !this.tabs[age - 1].ids.length,
      );
      button.setAttribute("aria-pressed", String(age === this.page));
    }
    this.choices.forEach(({ button }, i) =>
      button.classList.toggle("hidden", projects[i][4] !== this.page),
    );
  }
  update(
    site: number,
    info: number[],
    queue: number[],
    paused: boolean,
    age: number,
    efficiency = 1,
  ) {
    if (site >= 0 && (this.age !== age || site !== this.site)) {
      this.age = age;
      this.page = Math.min(age, Math.max(...projects.map((p) => p[4])));
      this.showPage();
    }
    this.site = site;
    this.host.classList.toggle("hidden", site < 0);
    if (site < 0) return;
    const [mask, active, count] = info;
    this.updateQueue(queue, active, paused);
    const rate = researchRate(mask) * efficiency;
    let complete = true;
    for (const tab of this.tabs) {
      if (tab.age > age) continue;
      const done = tab.ids.filter((i) => knows(mask, i)).length;
      const running = tab.ids.includes(active);
      tab.count.textContent =
        (running ? "● " : "") + done + " / " + tab.ids.length;
      tab.button.classList.toggle("running", running);
      if (done !== tab.ids.length) complete = false;
    }
    this.status.textContent = complete
      ? "All available technologies researched"
      : !count
        ? "Train a researcher and keep them within 12 units of an academy."
        : (count === 1 ? "1 researcher" : count + " researchers") +
          " · " +
          (paused || (queue.length > 0 && active < 0)
            ? "Research paused"
            : active < 0
              ? "Choose a technology"
              : projects[active][0] +
                " · " +
                duration(
                  (projects[active][2] - info[3 + active]) / (count * rate),
                ) +
                " left");
    this.choices.forEach(({ button, label, fill }, i) => {
      const seconds = projects[i][2],
        work = info[3 + i],
        done = !!knows(mask, i),
        rank = queue.indexOf(i);
      button.disabled = paused || done || projects[i][4] > age;
      button.title = done
        ? "Researched"
        : rank === 0
          ? active === i
            ? "Pause research"
            : "Resume research"
          : rank > 0
            ? "Remove from queue"
            : queue.length
              ? "Add to research queue"
              : "Start research";
      button.classList.toggle("queued", rank > 0);
      button.classList.toggle("complete", done);
      button.setAttribute("aria-pressed", String(active === i));
      label.textContent = done
        ? "Done"
        : rank > 0
          ? "Queued · " + (rank + 1)
          : rank === 0 && active < 0
            ? "Paused"
            : active === i && !count
              ? "Waiting"
              : duration((seconds - work) / (Math.max(count, 1) * rate));
      fill.style.width = (done ? 100 : (100 * work) / seconds) + "%";
    });
  }
}
