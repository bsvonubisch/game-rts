import { Mixer, defaults, type Levels } from "../audio/mixer";
import { GameSounds } from "../audio/events";

const key = "first-dawn.sound.v1";
const channels = {
  master: "Master",
  nature: "River & birds",
  village: "Village & travel",
  combat: "Combat & alerts",
  commands: "Orders & interface",
};
type Slider = keyof typeof channels;
const sliders = Object.keys(channels) as Slider[];
function load(): Levels {
  const levels = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const name of sliders)
      if (Number.isFinite(saved[name]))
        levels[name] = Math.max(0, Math.min(100, saved[name]));
    levels.muted = saved.muted === true;
  } catch {
    /* Storage is optional in private windows. */
  }
  return levels;
}
export function setupSound() {
  const levels = load(),
    mixer = new Mixer(levels),
    sounds = new GameSounds(mixer);
  const toggle = document.getElementById("sound-toggle")!,
    panel = document.getElementById("sound-panel")!,
    mute = document.getElementById("sound-mute")!;
  function draw() {
    const silent = levels.muted || levels.master === 0;
    toggle.classList.toggle("silent", silent);
    toggle.title = silent ? "Sound settings · muted" : "Sound settings";
    mute.textContent = silent ? "Unmute" : "Mute all";
    mute.setAttribute("aria-pressed", String(silent));
  }
  function change() {
    try {
      localStorage.setItem(key, JSON.stringify(levels));
    } catch {
      /* Session only. */
    }
    mixer.unlock();
    mixer.sync();
    draw();
  }
  const inputs = new Map<Slider, HTMLInputElement>();
  function slider(name: Slider) {
    const label = document.createElement("label"),
      input = document.createElement("input"),
      value = document.createElement("output");
    input.type = "range";
    input.min = "0";
    input.max = "100";
    input.value = String(levels[name]);
    input.id = "sound-" + name;
    input.setAttribute("aria-label", channels[name]);
    value.textContent = input.value;
    label.append(channels[name], input, value);
    panel.append(label);
    inputs.set(name, input);
    input.oninput = () => {
      levels[name] = Number(input.value);
      value.textContent = input.value;
      if (name === "master" && levels.master > 0) levels.muted = false;
      change();
    };
    input.onchange = () => {
      if (name !== "nature")
        mixer.play({
          clip:
            name === "combat" ? "clash" : name === "village" ? "chop" : "knock",
          channel: name === "master" ? "commands" : name,
          volume: 0.7,
        });
    };
  }
  for (const name of sliders) slider(name);
  mute.onclick = () => {
    if (!levels.master) {
      levels.master = defaults.master;
      const master = inputs.get("master")!;
      master.value = String(levels.master);
      master.nextElementSibling!.textContent = master.value;
      levels.muted = false;
    } else levels.muted = !levels.muted;
    change();
    if (!levels.muted) sounds.command("click");
  };
  function open(visible: boolean) {
    panel.hidden = !visible;
    toggle.setAttribute("aria-expanded", String(visible));
  }
  toggle.onclick = () => open(panel.hidden);
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        !panel.hidden &&
        e.target instanceof Node &&
        !panel.contains(e.target) &&
        !toggle.contains(e.target)
      )
        open(false);
    },
    true,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && !panel.hidden) {
        e.stopImmediatePropagation();
        open(false);
        toggle.focus();
      }
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      const button =
        e.target instanceof Element ? e.target.closest("button") : null;
      if (button && !button.closest("#sound-panel") && !button.disabled)
        sounds.command("click", 0.42);
    },
    true,
  );
  draw();
  return { mixer, sounds };
}
