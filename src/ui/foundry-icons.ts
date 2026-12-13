const paths: Record<string, string> = {
  dawn: "M1 21H31 M6 21a10 10 0 0 1 20 0 M16 18V5l-4 4m4-4 4 4M3 8l3 3m23-3-3 3M16 1v1",
  build: "m3 13 13-9 13 9M6 13v14h20V13M12 27V17h8v10m2-18V5h3v7",
  wood: "M13 3 6 13h4L3 22h19l-6-9h4zM13 22v6M20 17l4-6 5 8h-3l5 6H21M25 25v3",
  ore: "M4 28 20 11M6 9Q18 0 27 13l2 10-6-8-7-6zM17 28h12l-2-5-6-1z",
  repair: "m3 25 14-14A8 8 0 0 1 27 3l-5 5 2 4 5-1a8 8 0 0 1-10 5L7 29z",
  stop: "M10 3h12l7 7v12l-7 7H10l-7-7V10zM11 11h10v10H11z",
  pause: "M11 7v18M21 7v18",
  menu: "M5 8h22M5 16h22M5 24h22",
  clock: "M16 3A13 13 0 1 0 16.01 3M16 8v9l6 3",
  people:
    "M12 5a5 5 0 1 0 .01 0M3 26v-2a9 8 0 0 1 18 0v2zM21 6q8 4 1 9m2 3q5 1 5 8h-4",
  down: "m8 13 8 8 8-8",
};
export const symbol = (name: string) =>
  `<svg aria-hidden="true" viewBox="0 0 32 32" class="icon ${name}" fill="none" stroke="currentColor" stroke-width="${name === "pause" ? 4 : 2.1}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
