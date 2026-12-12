import { hudIcon } from "./hud-icons";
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
  private site = -1;
  private age = -1;
  private page = -1;
  private tabs = AGES.slice(1).map(({ name }, index) => {
    const age = index + 1;
    const button = document.createElement("button");
    const label = name.replace(" Age", "");
    button.id = "research-age-" + age;
    button.innerHTML = label + "<small></small>";
    button.onclick = () => {
      this.page = age;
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
    button.onclick = () => this.start(this.site, i);
    this.host.append(button);
    return {
      button,
      label: button.querySelector("b")!,
      fill: button.querySelector("i")!,
    };
  });
  constructor(private start: (site: number, index: number) => void) {}
  private showPage() {
    for (const { age, button } of this.tabs) {
      button.classList.toggle("hidden", age > this.age);
      button.setAttribute("aria-pressed", String(age === this.page));
    }
    this.choices.forEach(({ button }, i) =>
      button.classList.toggle("hidden", projects[i][4] !== this.page),
    );
  }
  update(site: number, info: number[], paused: boolean, age: number) {
    if (site >= 0 && (this.age !== age || site !== this.site)) {
      this.age = age;
      this.page = age;
      this.showPage();
    }
    this.site = site;
    this.host.classList.toggle("hidden", site < 0);
    if (site < 0) return;
    const [mask, active, count] = info;
    const rate = researchRate(mask);
    let complete = true;
    for (const tab of this.tabs) {
      if (tab.age > age) continue;
      const done = tab.ids.filter((i) => mask & (1 << i)).length;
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
          (paused
            ? "Paused"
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
        done = !!(mask & (1 << i));
      button.disabled = paused || done || projects[i][4] > age;
      button.title = done
        ? "Researched"
        : active === i
          ? "Pause research"
          : active >= 0
            ? "Switch projects and keep progress"
            : "Start research";
      button.classList.toggle("complete", done);
      button.setAttribute("aria-pressed", String(active === i));
      label.textContent = done
        ? "Done"
        : active === i && !count
          ? "Waiting"
          : duration((seconds - work) / (Math.max(count, 1) * rate));
      fill.style.width = (done ? 100 : (100 * work) / seconds) + "%";
    });
  }
}
