import { AGES } from "../game/ages";

const requiredAge = {
  tree: 0,
  rock: 0,
  bronze: 1,
  iron: 2,
  sulfur: 4,
  coal: 5,
};

export function gatherBlock(
  kind: keyof typeof requiredAge,
  age: number,
  amount: number,
) {
  if (!(amount > 0.001))
    return kind === "tree"
      ? "This tree has been cut. Choose another."
      : "This deposit is exhausted. Choose another.";
  const required = requiredAge[kind];
  return age < required ? "Requires the " + AGES[required].name : "";
}

// All four keep the same pointer tip, so switching tools over small targets
// never changes which tree or building will receive the order.
function tool(shape: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g stroke="#142820" stroke-width="2" stroke-linejoin="round" fill="#ecf1e7">${shape}<path fill="#fff5cf" d="M2 2L5 17L9 12L15 10Z"/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 2 2, pointer`;
}
const handle = '<path fill="#f3b859" d="M6 27L23 7L27 11L10 30Z"/>';
export const workCursors = {
  wood: tool(handle + '<path d="M17 7L21 3L30 12Q29 19 23 22L20 14Z"/>'),
  mine: tool(handle + '<path d="M12 5Q28 3 30 23L24 15L20 11Z"/>'),
  build: tool(
    handle + '<path d="M13 8L18 3Q23 3 27 9L31 13L25 19L21 15L22 13Z"/>',
  ),
  repair: tool(
    '<path d="M21 5L19 10L23 14L29 11Q29 20 21 20L11 30L6 25L16 15Q12 7 21 5Z"/><circle fill="#e4ba70" cx="11" cy="25" r="1.5"/>',
  ),
};
