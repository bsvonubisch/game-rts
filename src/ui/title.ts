import { AGES } from "../game/ages";
import { towns } from "../game/town-presets";
import { chooseMap } from "./map-picker";
export function titleMenu() {
  const menu = document.getElementById("title-menu") as HTMLDialogElement;
  let age = 3;
  function show(index: number) {
    age = (index + AGES.length) % AGES.length;
    const image = document.getElementById("title-scene") as HTMLImageElement;
    image.src = "./ages/age-" + towns[age].id + ".jpg";
    document.getElementById("title-era")!.textContent =
      AGES[age].symbol + "  ·  " + AGES[age].name;
    document.getElementById("title-town")!.textContent = towns[age].name;
  }
  document.getElementById("prev-age")!.onclick = () => show(age - 1);
  document.getElementById("next-age")!.onclick = () => show(age + 1);
  document.getElementById("single-player")!.onclick = () =>
    chooseMap("plains", true);
  menu.oncancel = (e) => e.preventDefault();
  show(age);
  menu.showModal();
}
