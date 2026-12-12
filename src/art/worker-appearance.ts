export type WorkerAppearance = {
  skin: string;
  hair: string;
  hairstyle: "curls" | "crop" | "braids" | "receding" | "swept" | "bun";
  beard: "full" | "short" | "moustache" | "none";
  faceWidth: number;
  faceHeight: number;
  noseWidth: number;
  eyeSpacing: number;
  headwear: "hat" | "wrap" | "bare";
  cloth: readonly [string, string, string, string];
  leather: string;
  trim: string;
  alternate: boolean;
};

// A small shared pool keeps crowds inexpensive. Personal traits survive age changes.
export const WORKER_APPEARANCES: readonly WorkerAppearance[] = [
  {
    skin: "#dcaa70",
    hair: "#60412e",
    hairstyle: "curls",
    beard: "full",
    faceWidth: 0.68,
    faceHeight: 0.74,
    noseWidth: 0.2,
    eyeSpacing: 0.135,
    headwear: "hat",
    cloth: ["#d99a32", "#e5d6af", "#708b8b", "#db9633"],
    leather: "#87553a",
    trim: "#c99d50",
    alternate: false,
  },
  {
    skin: "#e5bc8e",
    hair: "#ae7845",
    hairstyle: "swept",
    beard: "none",
    faceWidth: 0.61,
    faceHeight: 0.79,
    noseWidth: 0.16,
    eyeSpacing: 0.12,
    headwear: "bare",
    cloth: ["#b88246", "#eee2c3", "#a4936c", "#c97c37"],
    leather: "#79563e",
    trim: "#d2b279",
    alternate: true,
  },
  {
    skin: "#9e6d48",
    hair: "#392d29",
    hairstyle: "braids",
    beard: "none",
    faceWidth: 0.65,
    faceHeight: 0.73,
    noseWidth: 0.24,
    eyeSpacing: 0.14,
    headwear: "wrap",
    cloth: ["#c89b5c", "#cfc4a2", "#68827b", "#e8aa49"],
    leather: "#a46d44",
    trim: "#dbb477",
    alternate: false,
  },
  {
    skin: "#c6956c",
    hair: "#c4b8a0",
    hairstyle: "receding",
    beard: "full",
    faceWidth: 0.73,
    faceHeight: 0.71,
    noseWidth: 0.23,
    eyeSpacing: 0.15,
    headwear: "hat",
    cloth: ["#b49460", "#ddd7bf", "#8d8278", "#cc863b"],
    leather: "#6e5945",
    trim: "#bfa36b",
    alternate: true,
  },
  {
    skin: "#b77f54",
    hair: "#42332b",
    hairstyle: "crop",
    beard: "moustache",
    faceWidth: 0.76,
    faceHeight: 0.7,
    noseWidth: 0.23,
    eyeSpacing: 0.155,
    headwear: "bare",
    cloth: ["#ca8639", "#d5bb8d", "#758096", "#cc692c"],
    leather: "#a16a40",
    trim: "#e1bc7d",
    alternate: false,
  },
  {
    skin: "#d7a17b",
    hair: "#884b30",
    hairstyle: "bun",
    beard: "none",
    faceWidth: 0.64,
    faceHeight: 0.76,
    noseWidth: 0.17,
    eyeSpacing: 0.13,
    headwear: "wrap",
    cloth: ["#ae7a50", "#e4cbaa", "#948c71", "#d99845"],
    leather: "#86523c",
    trim: "#d4ac73",
    alternate: true,
  },
];

export function workerAppearanceIndex(unitId: number) {
  return Math.abs(Math.trunc(unitId)) % WORKER_APPEARANCES.length;
}
