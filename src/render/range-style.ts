// All area previews use one terrain-following stroke at the simulation radius.
export const RANGE_HEIGHT = 0.18;
export const circle = Array.from({ length: 129 }, (_, i) => [
  Math.cos((i * Math.PI) / 64),
  Math.sin((i * Math.PI) / 64),
]);
