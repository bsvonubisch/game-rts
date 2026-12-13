// Shadow, body and highlight are baked into the clay mesh. Keeping the same
// pigments on thatch, flat plaster and tiles makes roles readable at a glance.
export const roofs = {
  home: ["#bd7833", "#db9940", "#f0b858"],
  production: ["#386444", "#4b814a", "#75a457"],
  army: ["#963d32", "#b94c38", "#d56a48"],
  government: ["#345587", "#426ea8", "#6496c7"],
  care: ["#358e8b", "#60b8ad", "#97d9bd"],
};
export function roofColors(kind: number) {
  switch (kind) {
    case 0:
    case 25:
      return roofs.home;
    case 1:
    case 7:
    case 8:
    case 14:
    case 16:
    case 17:
    case 18:
    case 22:
    case 23:
    case 26:
    case 27:
    case 28:
    case 33:
      return roofs.production;
    case 4:
    case 24:
      return roofs.government;
    case 9:
    case 15:
      return roofs.care;
    default:
      return roofs.army;
  }
}
