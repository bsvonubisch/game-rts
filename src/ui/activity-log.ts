import { ActivityHistory } from "../game/activity";
export class ActivityLog {
  private history = new ActivityHistory();
  private unread = 0;
  private losses = new Map<string, { count: number; until: number }>();
  private feed = document.getElementById("loss-feed")!;
  private unreadLoss = false;
  private panel = document.getElementById("activity-log")!;
  private toggle = document.getElementById("activity-toggle")!;
  constructor() {
    this.feed.onclick = () => this.show(true);
    this.toggle.onclick = () =>
      this.show(this.panel.classList.contains("hidden"));
    document.getElementById("activity-close")!.onclick = () => this.show(false);
  }
  private show(open: boolean) {
    this.panel.classList.toggle("hidden", !open);
    this.toggle.setAttribute("aria-expanded", String(open));
    if (open) this.clearNotifications();
    this.render();
  }
  private clearNotifications() {
    this.unread = 0;
    this.unreadLoss = false;
    this.losses.clear();
    this.renderFeed();
  }
  update(...args: Parameters<ActivityHistory["update"]>) {
    const { added, reset } = this.history.update(...args);
    if (reset) this.clearNotifications();
    const tick = args[0];
    let changed = false;
    if (this.losses.size)
      for (const [text, loss] of this.losses) {
        if (tick >= loss.until) {
          this.losses.delete(text);
          changed = true;
        }
      }
    if (this.panel.classList.contains("hidden")) {
      this.unread += added.length;
      for (const event of added) {
        if (!event.loss) continue;
        const count = (this.losses.get(event.text)?.count ?? 0) + 1;
        this.losses.delete(event.text);
        this.losses.set(event.text, { count, until: tick + 15 * 30 });
        this.unreadLoss = true;
        changed = true;
      }
    }
    if (changed) this.renderFeed();
    if (added.length || reset) this.render();
  }
  private renderFeed() {
    this.feed.hidden = !this.losses.size;
    this.feed.replaceChildren();
    if (this.feed.hidden) return;
    const header = document.createElement("strong");
    header.textContent = "Recent losses";
    this.feed.append(header);
    for (const [text, { count }] of Array.from(this.losses)
      .reverse()
      .slice(0, 3)) {
      const row = document.createElement("span");
      row.textContent = count > 1 ? count + " × " + text : text;
      this.feed.append(row);
    }
    const more = document.createElement("small");
    more.textContent = "Open activity log  ›";
    this.feed.append(more);
  }
  private render() {
    const badge = document.getElementById("activity-unread")!;
    this.toggle.classList.toggle("has-loss", this.unreadLoss);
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
