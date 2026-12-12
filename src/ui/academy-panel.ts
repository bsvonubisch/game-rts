import { hudIcon } from "./hud-icons";
export const projects = [
  ["Trade charter", "Unlock Trading post", 18, "trade"],
  ["Civil engineering", "Train field engineers", 20, "repair"],
  ["Artillery", "Train field cannons", 30, "workshop"],
  ["Mine hoists", "Mine loads in 6s instead of 9s", 24, "mine"],
] as const;
export class AcademyPanel {
  private host = document.getElementById("academy")!;
  private status = document.getElementById("research-status")!;
  private site = -1;
  private choices = projects.map(([title, description, seconds, icon], i) => {
    const button = document.createElement("button");
    button.id = "research-" + i;
    button.innerHTML = `${hudIcon(icon)}<span><strong>${title}</strong><small>${description}</small></span><b>${seconds}s</b><i></i>`;
    button.onclick = () => this.start(this.site, i);
    this.host.append(button);
    return {
      button,
      label: button.querySelector("b")!,
      fill: button.querySelector("i")!,
    };
  });
  constructor(private start: (site: number, index: number) => void) {}
  update(site: number, info: number[], paused: boolean) {
    this.site = site;
    this.host.classList.toggle("hidden", site < 0);
    if (site < 0) return;
    const [mask, active, count] = info;
    this.status.textContent =
      mask === 15
        ? "All technologies researched"
        : count === 0
          ? "Train a researcher and keep them within 12 of an academy."
          : count +
            " working · " +
            (paused
              ? "Paused"
              : active < 0
                ? "Choose a technology"
                : "Click the active project to pause");
    this.choices.forEach(({ button, label, fill }, i) => {
      const seconds = projects[i][2],
        work = info[3 + i],
        done = !!(mask & (1 << i));
      button.disabled = paused || done;
      button.classList.toggle("complete", done);
      button.setAttribute("aria-pressed", String(active === i));
      label.textContent = done
        ? "Done"
        : active === i && !count
          ? "Waiting"
          : Math.ceil((seconds - work) / Math.max(count, 1)) + "s";
      fill.style.width = (done ? 100 : (100 * work) / seconds) + "%";
    });
  }
}
