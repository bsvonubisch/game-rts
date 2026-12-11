import { ActivityHistory } from "../game/activity";
export class ActivityLog {
  private history = new ActivityHistory();
  private unread = 0;
  private panel = document.getElementById("activity-log")!;
  private toggle = document.getElementById("activity-toggle")!;
  constructor() {
    this.toggle.onclick = () =>
      this.show(this.panel.classList.contains("hidden"));
    document.getElementById("activity-close")!.onclick = () => this.show(false);
  }
  private show(open: boolean) {
    this.panel.classList.toggle("hidden", !open);
    this.toggle.setAttribute("aria-expanded", String(open));
    if (open) this.unread = 0;
    this.render();
  }
  update(...args: Parameters<ActivityHistory["update"]>) {
    const { added, reset } = this.history.update(...args);
    if (reset) this.unread = 0;
    if (this.panel.classList.contains("hidden")) this.unread += added.length;
    if (added.length || reset) this.render();
  }
  private render() {
    const badge = document.getElementById("activity-unread")!;
    badge.textContent = this.unread > 99 ? "99+" : String(this.unread);
    badge.hidden = this.unread === 0;
    this.toggle.setAttribute(
      "aria-label",
      `Activity log${this.unread ? `, ${this.unread} unread` : ""}`,
    );
    const list = document.getElementById("activity-entries")!;
    list.replaceChildren();
    if (!this.history.events.length) {
      const empty = document.createElement("p");
      empty.textContent = "Settlement events will appear here.";
      list.append(empty);
    }
    for (const event of this.history.events.slice().reverse()) {
      const row = document.createElement("li"),
        time = document.createElement("time"),
        text = document.createElement("span");
      time.textContent = `${Math.floor(event.seconds / 60)}:${String(event.seconds % 60).padStart(2, "0")}`;
      text.textContent = event.text;
      row.classList.toggle("loss", event.loss);
      row.append(time, text);
      list.append(row);
    }
  }
}
