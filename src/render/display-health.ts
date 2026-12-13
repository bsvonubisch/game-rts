import type { Engine } from "@babylonjs/core/Engines/engine";
import type { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";

// A rejected GPU submission can leave the HUD and FPS running over a clear
// canvas. Sample the actual drawing buffer after submission, before the
// browser presents it. Never infer a failure just from an unchanging image.
export function watchDisplay(
  engine: Engine | WebGPUEngine,
  canvas: HTMLCanvasElement,
  recover: (reason: string) => void,
) {
  let stopped = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let blanks = 0;
  let next = performance.now() + 3000;
  const fail = (reason: string) => {
    if (stopped) return;
    stopped = true;
    // Do not dispose an engine during its own frame.
    setTimeout(() => recover(reason), 0);
  };
  engine.onContextLostObservable.add(() => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fail("Graphics context did not recover"), 5500);
  });
  engine.onContextRestoredObservable.add(() => {
    clearTimeout(timeout);
    next = performance.now() + 3000;
    blanks = 0;
  });
  engine.onDisposeObservable.add(() => {
    stopped = true;
    clearTimeout(timeout);
  });
  const sample = document.createElement("canvas");
  sample.width = sample.height = 8;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx || typeof createImageBitmap !== "function") return;
  let pending = false;
  engine.onEndFrameObservable.add(() => {
    const now = performance.now();
    if (stopped || pending || now < next) return;
    next = now + 3000;
    if (document.hidden || canvas.width < 8 || canvas.height < 8) {
      blanks = 0;
      return;
    }
    pending = true;
    // Downsample asynchronously. Only 64 pixels are read back to JS.
    createImageBitmap(canvas, {
      resizeWidth: 8,
      resizeHeight: 8,
      resizeQuality: "pixelated",
    })
      .then((bitmap) => {
        try {
          if (stopped || document.hidden) return;
          ctx.clearRect(0, 0, 8, 8);
          ctx.drawImage(bitmap, 0, 0);
          const pixels = ctx.getImageData(0, 0, 8, 8).data;
          const empty = !pixels.some((value, i) => i % 4 !== 3 && value > 4);
          blanks = empty ? blanks + 1 : 0;
          if (blanks >= 3) fail("Three blank battlefield frames");
          else if (blanks) next = performance.now() + 400;
        } finally {
          bitmap.close();
        }
      })
      .catch(() => {
        // Some browser configurations forbid canvas readback. Leave manual
        // recovery and the context-loss handler available in those cases.
        next = Infinity;
      })
      .finally(() => {
        pending = false;
      });
  });
}
