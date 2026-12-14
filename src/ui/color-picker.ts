import { palette } from "../game/colors";

export function colorPicker(
  container: HTMLElement,
  initial: number,
  change?: (id: number) => void,
) {
  const label = document.createElement("span");
  const swatches = document.createElement("div");
  container.replaceChildren(label, swatches);
  let selected = initial,
    unavailable = -1;
  const buttons = palette.map(([name, color], id) => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = name;
    button.setAttribute("aria-label", name);
    button.style.setProperty("--swatch", color);
    button.onclick = () => {
      select(id, unavailable);
      change?.(id);
    };
    swatches.append(button);
    return button;
  });
  function select(id: number, taken = -1) {
    unavailable = taken;
    selected = id === taken ? (taken === 1 ? 0 : 1) : id;
    label.textContent = "Your color · " + palette[selected][0];
    buttons.forEach((b, i) => {
      b.disabled = i === taken;
      b.title = palette[i][0] + (b.disabled ? " · Taken by West" : "");
      b.setAttribute("aria-pressed", String(i === selected));
    });
  }
  select(initial);
  return {
    select,
    get value() {
      return selected;
    },
  };
}
