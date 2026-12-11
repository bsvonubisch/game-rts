import { Scene } from "@babylonjs/core/scene";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";

/** Four material surfaces share one atlas and the same batched clay material. */
export function clayTexture(scene: Scene) {
  const texture = new DynamicTexture(
      "clay, plaster, timber and stone grain",
      1024,
      scene,
      true,
    ),
    c = texture.getContext() as CanvasRenderingContext2D;
  let seed = 713;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  for (let tile = 0; tile < 4; tile++) {
    c.save();
    c.translate((tile % 2) * 512, Math.floor(tile / 2) * 512);
    c.beginPath();
    c.rect(0, 0, 512, 512);
    c.clip();
    c.fillStyle = "#f3f0e9";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 110; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        r = 8 + rand() * 55,
        g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 2 ? "#a3a29b18" : "#ffffff28");
      g.addColorStop(1, "#ffffff00");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 16000; i++) {
      c.fillStyle = i % 2 ? "#5b5b4b10" : "#ffffff30";
      c.fillRect(
        rand() * 512,
        rand() * 512,
        0.6 + rand() * 1.5,
        0.6 + rand() * 1.5,
      );
    }
    if (tile === 1) {
      // Uneven plaster, trowel marks and tiny exposed aggregate.
      for (let i = 0; i < 280; i++) {
        const x = rand() * 512,
          y = rand() * 512;
        c.strokeStyle = i % 3 ? "#817e6b15" : "#ffffff36";
        c.lineWidth = 0.6 + rand() * 1.5;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 10, y - 2, x + 18 + rand() * 16, y + 1);
        c.stroke();
      }
    }
    if (tile === 2) {
      // Long fibers and knots read as timber even at the middle zoom.
      for (let i = 0; i < 160; i++) {
        const x = i * 3.3;
        c.strokeStyle = i % 3 ? "#746b562d" : "#ffffff45";
        c.lineWidth = 0.6 + rand() * 1.2;
        c.beginPath();
        c.moveTo(x, -2);
        c.bezierCurveTo(x + 8, 170, x - 5, 340, x + 2, 514);
        c.stroke();
      }
      for (let i = 0; i < 7; i++) {
        const x = 40 + rand() * 430,
          y = 30 + rand() * 450;
        for (let r = 3; r < 12; r += 3) {
          c.strokeStyle = "#655a4530";
          c.lineWidth = 1;
          c.beginPath();
          c.ellipse(x, y, r * 0.55, r * 2, 0, 0, Math.PI * 2);
          c.stroke();
        }
      }
    }
    if (tile === 3) {
      // Fine mineral inclusions and restrained surface fissures.
      for (let i = 0; i < 60; i++) {
        const x = rand() * 512,
          y = rand() * 512;
        c.fillStyle = i % 2 ? "#71736525" : "#ffffff66";
        c.beginPath();
        c.ellipse(
          x,
          y,
          1 + rand() * 3,
          1 + rand() * 2,
          rand() * 3,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      for (let i = 0; i < 9; i++) {
        let x = rand() * 512,
          y = rand() * 512;
        c.strokeStyle = "#6d6c5a22";
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 0; j < 4; j++) {
          x += rand() * 14 - 4;
          y += rand() * 9;
          c.lineTo(x, y);
        }
        c.stroke();
      }
    }
    c.restore();
  }
  texture.update(false);
  texture.anisotropicFilteringLevel = 4;
  return texture;
}
export function claySurface(color: string) {
  if (["#986a43", "#b58756", "#775339", "#72523b", "#c5b794"].includes(color))
    return 2;
  if (["#d9c4a0", "#dfbd82", "#ead2a3", "#e2d0aa", "#bd915d"].includes(color))
    return 1;
  if (
    [
      "#a49d99",
      "#aaa69b",
      "#bf7049",
      "#d88b58",
      "#96968a",
      "#b8b4a0",
      "#626b68",
      "#808780",
    ].includes(color)
  )
    return 3;
  return 0;
}
