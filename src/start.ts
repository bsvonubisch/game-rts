import { setupLobby } from "./multiplayer/lobby";
import { titleMenu } from "./ui/title";
import { needsMapChoice } from "./ui/map-picker";

declare const FIRST_DAWN_BUILD: string;
const message = document.getElementById("load-message")!;
const retry = document.getElementById("load-retry")!;
retry.onclick = () => location.reload();

// Fonts are optional. A slow font service must not block first paint or input.
const fonts = document.createElement("link");
fonts.rel = "stylesheet";
fonts.href =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=DM+Sans:wght@400;500;600;700&display=swap";
document.head.append(fonts);

async function loadGame() {
  const url = new URL("./main.js", document.baseURI);
  url.searchParams.set("build", FIRST_DAWN_BUILD);
  const load = async () => {
    const game = await import(url.href);
    // An empty 200 response is a valid module but cannot start the game.
    if (typeof game.startGame !== "function")
      throw new Error("Missing game data");
    return game;
  };
  message.textContent = "Loading the battlefield…";
  const game = await load().catch(() => {
    message.textContent = "Retrying the game download…";
    url.searchParams.set("retry", String(Date.now()));
    return load();
  });
  // Only retry the download. Never start a second simulation.
  message.textContent = "Preparing 3D graphics…";
  await game.startGame();
}

try {
  if (needsMapChoice()) {
    titleMenu();
    setupLobby(() =>
      loadGame().catch((e) => {
        window.firstDawnPeer?.pc.close();
        message.textContent = "Match could not start. " + e.message;
        retry.hidden = false;
      }),
    );
  } else {
    // The loading panel disappears when the simulation is ready. Allow
    // manual recovery even if a browser never completes a pending request.
    setTimeout(() => {
      retry.hidden = false;
    }, 15000);
    await loadGame();
  }
} catch (error) {
  console.error(error);
  message.textContent =
    "First Dawn could not start. " +
    (error instanceof Error ? error.message : String(error));
  retry.hidden = false;
}
