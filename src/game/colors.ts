// Palette IDs travel with the invitation. Simulation sides remain local
// (0 is always the town you control), independent of the displayed colors.
export const palette = [
  ["Teal", "#138e8c", "#54decb"],
  ["Red", "#de4036", "#ff6559"],
  ["Violet", "#9f52ee", "#c099ff"],
  ["Amber", "#ed9216", "#ffbf42"],
  ["Blue", "#3266d5", "#75aaff"],
  ["Rose", "#d4418b", "#ff89bc"],
  ["Lime", "#81ae2b", "#c2ef56"],
  ["Ivory", "#ebe0c2", "#fff4d6"],
] as const;
export function isColor(value: number) {
  return Number.isInteger(value) && value >= 0 && value < palette.length;
}
export function soloColors(first: number) {
  return [first, ...palette.map((_, i) => i).filter((i) => i !== first)].slice(
    0,
    4,
  );
}
export function soloChoice() {
  const id =
    typeof location === "undefined"
      ? 0
      : Number(new URLSearchParams(location.search).get("color"));
  return isColor(id) ? id : 0;
}
function localOrder() {
  const peer = typeof window !== "undefined" && window.firstDawnPeer;
  if (!peer) return soloColors(soloChoice());
  const [west, east] = peer.colors;
  return peer.seat ? [east, west] : [west, east];
}
const teams = localOrder();
export const rivalNames = teams.slice(1).map((i) => palette[i][0]);
export const factionColors = teams.map((i) => palette[i][1] as string);
export const mapColors = teams.map((i) => palette[i][2] as string);
