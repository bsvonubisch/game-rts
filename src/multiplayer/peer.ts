import { palette } from "../game/colors";
// The menu owns pairing. Once connected only this direct, ordered channel
// carries turns. Keep relay credentials and player IPs out of persistent URLs.
export type Peer = {
  seat: number;
  colors: [number, number];
  pc: RTCPeerConnection;
  channel: RTCDataChannel;
  pending: string[];
};
declare global {
  interface Window {
    firstDawnPeer?: Peer;
  }
}

export function attachMatch(peer: Peer, worker: Worker, restart: () => Worker) {
  const status = document.getElementById("match-connection")!;
  const label = document.getElementById("match-status")!;
  const dialog = document.getElementById("match-end") as HTMLDialogElement;
  const exit = document.getElementById("exit-match") as HTMLDialogElement;
  const { channel, pc } = peer;
  const rematch = document.getElementById("rematch") as HTMLButtonElement;
  const info = document.getElementById("rematch-info")!;
  const [colorName, , ink] = palette[peer.colors[peer.seat]];
  label.style.color = ink;
  let invited = false,
    accepted = false,
    round = 1;
  status.dataset.round = "1";
  let ended = false,
    ready = false,
    lead = 1,
    latency = -1,
    previous = performance.now(),
    started = previous;
  function paint() {
    if (ended) return;
    const age = performance.now() - previous;
    label.textContent = !ready
      ? "Preparing towns…"
      : age > 1500
        ? "Waiting for opponent…"
        : "1v1 · " +
          (peer.seat ? "East" : "West") +
          " · " +
          colorName +
          " · " +
          (latency < 0 ? "Connected" : latency + " ms");
    label.title =
      "Round trip time · " +
      lead +
      " turn" +
      (lead === 1 ? "" : "s") +
      " of input buffering";
    status.classList.toggle("waiting", age > 1500);
  }
  function updateRematch() {
    if (!ended || rematch.hidden) return;
    if (accepted && invited) {
      // The two votes are an ordered barrier. Each peer sends all old turns
      // before its vote, and queues new turns until the fresh worker is ready.
      peer.pending.length = 0;
      status.dataset.round = String(++round);
      delete status.dataset.turn;
      invited = accepted = ready = ended = false;
      status.hidden = false;
      previous = started = performance.now();
      lead = 1;
      latency = -1;
      dialog.close();
      worker = restart();
      paint();
      return;
    }
    rematch.disabled = accepted;
    rematch.textContent = invited ? "Accept rematch" : "Rematch";
    info.textContent = accepted
      ? "Waiting for your opponent…"
      : invited
        ? "Your opponent wants a rematch."
        : "Play again on the same map with fresh towns.";
  }
  rematch.onclick = () => {
    if (!ended || accepted || rematch.hidden) return;
    if (channel.readyState !== "open") return disconnect();
    channel.send("again:" + round);
    accepted = true;
    updateRematch();
  };
  function disconnect() {
    if (!ended) return finish("Opponent disconnected");
    if (!rematch.hidden) info.textContent = "Your opponent has left.";
    rematch.hidden = true;
    clearInterval(timer);
    pc.close();
  }
  function finish(reason: string) {
    if (ended) return;
    ended = true;
    worker.terminate();
    status.hidden = true;
    document.getElementById("match-result")!.textContent = reason;
    dialog.oncancel = (e) => e.preventDefault();
    exit.close();
    dialog.showModal();
    const canReplay =
      ["Defeat", "Victory", "Draw"].includes(reason) &&
      channel.readyState === "open";
    rematch.hidden = !canReplay;
    info.textContent = "";
    if (canReplay) updateRematch();
    else disconnect();
  }
  function send(text: string) {
    if (ended) return;
    if (channel.readyState !== "open") return finish("Opponent disconnected");
    if (channel.bufferedAmount > 256 * 1024)
      return finish("Connection too slow to continue");
    channel.send(text);
  }
  function receive(packet: string) {
    if (packet === "leave") return disconnect();
    if (packet === "again:" + round) {
      invited = true;
      return updateRematch();
    }
    if (ended) return;
    if (packet === "resign") return finish("Victory");
    if (typeof packet !== "string" || packet.length > 57000)
      return finish("Invalid connection data");
    if (packet.startsWith("?") && packet.length < 32)
      return send("!" + packet.slice(1));
    if (packet.startsWith("!")) {
      const ms = Math.round(performance.now() - Number(packet.slice(1)));
      if (ms >= 0 && ms < 60000) latency = ms;
      return;
    }
    previous = performance.now();
    if (ready) worker.postMessage({ type: "peer", packet });
    else if (peer.pending.length < 24) peer.pending.push(packet);
    else finish("Too many pending orders");
  }
  const timer = setInterval(() => {
    if (ended) return;
    if (
      performance.now() - previous > 15000 &&
      performance.now() - started > 60000
    )
      return finish("Connection lost");
    if (ready) send("?" + performance.now());
    paint();
  }, 1500);
  channel.onmessage = (e) => receive(e.data);
  channel.onclose = disconnect;
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed") disconnect();
  };
  window.addEventListener("pagehide", () => pc.close(), { once: true });
  document.getElementById("exit-mode")!.textContent = "Online 1v1";
  document.getElementById("exit-warning")!.textContent =
    "Leaving counts as a resignation. Your opponent wins. Play continues while you decide.";
  const confirmExit = document.getElementById(
    "exit-confirm",
  ) as HTMLButtonElement;
  confirmExit.textContent = "Resign & exit";
  confirmExit.onclick = () => {
    if (ended) return;
    if (channel.readyState !== "open") return location.replace("./");
    // Use the ordinary resignation packet. Let the ordered channel flush
    // before navigation, without waiting forever for a disconnected peer.
    channel.send("resign");
    ended = true;
    clearInterval(timer);
    worker.terminate();
    confirmExit.disabled = true;
    confirmExit.textContent = "Leaving…";
    exit.oncancel = (e) => e.preventDefault();
    (document.getElementById("exit-cancel") as HTMLButtonElement).disabled =
      true;
    const menu = () => location.replace("./");
    const fallback = setTimeout(menu, 1200);
    channel.onclose = () => {
      clearTimeout(fallback);
      menu();
    };
    channel.close();
  };
  document.getElementById("leave-duel")!.onclick = () => {
    if (!ended && confirm("Resign this match? Your opponent will win.")) {
      send("resign");
      finish("Defeat");
    }
  };
  status.hidden = false;
  paint();
  return (m: MessageEvent["data"]) => {
    if (ended) return true;
    if (m.type === "ready") {
      ready = true;
      for (const p of peer.pending.splice(0)) receive(p);
      if (channel.readyState !== "open") finish("Opponent disconnected");
      paint();
    }
    if (m.type === "peer") {
      send(m.packet);
      return true;
    }
    if (m.type === "duelEnd") {
      finish(m.message);
      return true;
    }
    if (m.type === "timing") {
      lead = m.lead;
      status.dataset.turn = String(m.tick);
    }
    if (m.type === "error") finish("Simulation stopped");
    return false;
  };
}
