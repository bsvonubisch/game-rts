// Shared by the bridge deck and the Modern terrain atlas.
export const ROAD_PALETTE = {
  asphalt: "#646f72",
  kerb: "#b4bdbb",
  divider: "#f3ecd5",
  edge: "#efb743",
} as const;
export const ROAD_STYLES = [
  {
    name: "Worn earth",
    color: "#b59b6c",
    spread: 0,
    opacity: 0.8,
    grain: 0.022,
    pavers: 0,
  },
  {
    name: "Packed clay",
    color: "#bea880",
    spread: 0.25,
    opacity: 0.87,
    grain: 0.012,
    pavers: 0,
  },
  {
    name: "Stone paving",
    color: "#b1aa94",
    spread: 0.32,
    opacity: 0.9,
    grain: 0.009,
    pavers: 1.6,
  },
  {
    name: "Cobbled stone",
    color: "#b9b09c",
    spread: 0.38,
    opacity: 0.92,
    grain: 0.007,
    pavers: 0.8,
  },
  {
    name: "Dressed stone",
    color: "#c1b6a1",
    spread: 0.44,
    opacity: 0.94,
    grain: 0.005,
    pavers: 1.2,
  },
  {
    name: "Granite setts",
    color: "#a29d8d",
    spread: 0.5,
    opacity: 0.95,
    grain: 0.004,
    pavers: 0,
  },
  {
    name: "Smooth asphalt",
    color: ROAD_PALETTE.asphalt,
    spread: 0.56,
    opacity: 0.96,
    grain: 0.002,
    pavers: 0,
  },
] as const;
export const roadStyle = (age: number) =>
  ROAD_STYLES[Math.max(0, Math.min(ROAD_STYLES.length - 1, Math.floor(age)))];
