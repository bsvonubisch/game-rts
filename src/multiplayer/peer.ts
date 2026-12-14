// The menu owns pairing. Once connected only this direct, ordered channel
// carries turns. Keep relay credentials and player IPs out of persistent URLs.
export type Peer = {
  seat: number;
  pc: RTCPeerConnection;
  channel: RTCDataChannel;
  pending: string[];
};
declare global {
  interface Window {
    firstDawnPeer?: Peer;
  }
}

export function attachMatch(peer: Peer, worker: Worker) {
  const status = document.getElementById("match-connection")!;
  const label = document.getElementById("match-status")!;
  const dialog = document.getElementById("match-end") as HTMLDialogElement;
  const { channel, pc } = peer;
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
          (latency < 0 ? "Connected" : latency + " ms");
    label.title =
      "Round trip time · " +
      lead +
      " turn" +
      (lead === 1 ? "" : "s") +
      " of input buffering";
    status.classList.toggle("waiting", age > 1500);
  }
  function finish(reason: string) {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    worker.terminate();
    // Let the opponent consume the last ordered turn before closing.
    if (["Defeat", "Victory", "Draw"].includes(reason))
      setTimeout(() => pc.close(), 3000);
    else pc.close();
    document.getElementById("match-result")!.textContent = reason;
    dialog.oncancel = (e) => e.preventDefault();
    dialog.showModal();
  }
  function send(text: string) {
    if (ended) return;
    if (channel.readyState !== "open") return finish("Opponent disconnected");
    if (channel.bufferedAmount > 256 * 1024)
      return finish("Connection too slow to continue");
    channel.send(text);
  }
  function receive(packet: string) {
    if (packet === "leave") return finish("Opponent left the match");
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
    if (
      performance.now() - previous > 15000 &&
      performance.now() - started > 60000
    )
      return finish("Connection lost");
    if (ready) send("?" + performance.now());
    paint();
  }, 1500);
  channel.onmessage = (e) => receive(e.data);
  channel.onclose = () => finish("Opponent disconnected");
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed") finish("Connection lost");
  };
  window.addEventListener("pagehide", () => pc.close(), { once: true });
  document.getElementById("leave-duel")!.onclick = () => {
    if (confirm("Leave this match? Both players will disconnect.")) {
      send("leave");
      finish("You left the match");
    }
  };
  status.hidden = false;
  paint();
  return (m: MessageEvent["data"]) => {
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
