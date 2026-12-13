import { build } from "esbuild";

// Use the shipping catalog for contact sheets, tests and the age guide.
const { outputFiles } = await build({
  stdin: {
    contents: `
      export * from "./src/game/ages";
      export * from "./src/game/modern-demo";
      export * from "./src/game/rail-city";
      export * from "./src/game/town-presets";
      export * from "./src/simulation/town-start";
      export * from "./src/game/buildings";
      export * from "./src/game/rival";
      export * from "./src/game/roster";
      export * from "./src/game/technologies";
      export * from "./src/ui/recruitment";
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
export const catalog = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].text).toString("base64")
);
export const ageHeaders = catalog.AGES.map(
  (age) => `<div>${age.name}</div>`,
).join("");
export function activeUnit(k, age) {
  return (
    (age >= catalog.recruits[k].age || (k === 2 && age === 0)) &&
    !catalog.retired(k, age)
  );
}
