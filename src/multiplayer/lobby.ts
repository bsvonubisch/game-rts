import type { Peer } from "./peer";
declare const FIRST_DAWN_BUILD: string;
// Invites must be reachable off the host's machine, even from a localhost game.
const playURL = "https://vu-rts.web.app/";

type Description = {
  version: string;
  seed: number;
  sdp: string;
  type: "offer" | "answer";
};
function parse(code: string, expected: Description["type"]): Description {
  if (code.length > 32000 || !code.startsWith("FD1."))
    throw Error("Paste a First Dawn " + expected + " code.");
  const data = JSON.parse(atob(code.slice(4)));
  if (data.version !== FIRST_DAWN_BUILD)
    throw Error(
      "Different game builds. Refresh both tabs, then create a new invite.",
    );
  if (
    data.type !== expected ||
    typeof data.sdp !== "string" ||
    !Number.isInteger(data.seed) ||
    data.seed <= 0 ||
    data.seed > 0xffffffff
  )
    throw Error("Invalid invitation.");
  return data;
}
async function local(pc: RTCPeerConnection, seed: number) {
  await pc.setLocalDescription();
  if (pc.iceGatheringState !== "complete")
    await new Promise<void>((resolve) => {
      function done() {
        clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", check);
        resolve();
      }
      const timer = setTimeout(done, 4500);
      function check() {
        if (pc.iceGatheringState === "complete") done();
      }
      pc.addEventListener("icegatheringstatechange", check);
    });
  const d = pc.localDescription!;
  return (
    "FD1." +
    btoa(
      JSON.stringify({
        version: FIRST_DAWN_BUILD,
        seed,
        type: d.type,
        sdp: d.sdp,
      }),
    )
  );
}
const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const rooms = (): Promise<typeof import("./rooms")> =>
  import(
    new URL(
      "./multiplayer/rooms.js?build=" + FIRST_DAWN_BUILD,
      document.baseURI,
    ).href
  );
export function setupLobby(start: () => Promise<void>) {
  const dialog = get<HTMLDialogElement>("duel-lobby"),
    map = get<HTMLDialogElement>("map-picker");
  const input = get<HTMLTextAreaElement>("duel-input"),
    output = get<HTMLTextAreaElement>("duel-output");
  const info = get("duel-info"),
    actions = get("duel-actions"),
    join = get<HTMLButtonElement>("duel-join"),
    copy = get("duel-copy");
  let session: AbortController,
    net: AbortController,
    seed = 1,
    banner = 0;
  let pc: RTCPeerConnection | undefined,
    seat = 0;
  let offer = "";
  function warn(e: unknown) {
    if (session.signal.aborted) return;
    if (!offer) net.abort();
    info.textContent =
      e instanceof Error &&
      (e.message.startsWith("Different") || e.message.startsWith("Paste"))
        ? e.message
        : "Couldn’t connect. Check the invitation or start a new one. Some networks block direct connections.";
    join.disabled = false;
  }
  function display(text: string, title: string) {
    output.value = text;
    get("duel-out").hidden = false;
    get("duel-out-title").textContent = title;
    copy.textContent = "Copy";
  }
  function manual() {
    if (!offer || session.signal.aborted) return;
    net.abort();
    get("duel-direct").hidden = true;
    display(offer, "1 · Send your invitation code");
    get("duel-in").hidden = false;
    input.placeholder = "Paste their reply code here";
    join.textContent = "Connect";
    join.disabled = false;
    info.textContent =
      "Your friend can paste this code under Join match. Paste their reply below. Only share connection codes privately.";
  }
  function ready(channel: RTCDataChannel) {
    const owner = pc!;
    channel.onopen = () => {
      if (session.signal.aborted || pc !== owner) return;
      const game: Peer = { seat, pc: owner, channel, pending: [] };
      channel.onmessage = (e) => {
        if (
          game.pending.length >= 24 ||
          typeof e.data !== "string" ||
          e.data.length > 57000
        ) {
          owner.close();
          return;
        }
        game.pending.push(e.data);
      };
      window.firstDawnPeer = game;
      pc = undefined;
      close();
      dialog.close();
      map.close();
      history.replaceState(
        null,
        "",
        location.pathname + "?map=plains&seed=" + seed,
      );
      void start();
    };
  }
  function close() {
    window.clearTimeout(banner);
    session?.abort();
    net?.abort();
    pc?.close();
    pc = undefined;
  }
  function begin() {
    close();
    offer = "";
    session = new AbortController();
    net = new AbortController();
    input.value = output.value = "";
    join.disabled = false;
    get("duel-in").hidden =
      get("duel-out").hidden =
      get("duel-direct").hidden =
        true;
    actions.hidden = false;
    info.textContent =
      "Two new Stone Age towns on Crown Pass. Win by eliminating all opposing workers and completed storehouses.";
  }
  function connect(side: number) {
    seat = side;
    pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    const owner = pc;
    pc.onconnectionstatechange = () => {
      if (owner === pc && owner.connectionState === "failed") warn(null);
    };
    banner = window.setTimeout(() => {
      if (owner === pc) {
        close();
        info.textContent = "Invite expired. Create a new match.";
        actions.hidden = false;
        get("duel-in").hidden =
          get("duel-out").hidden =
          get("duel-direct").hidden =
            true;
      }
    }, 600000);
    return owner;
  }
  async function accept(text: string) {
    const data = parse(text, "answer");
    if (data.seed !== seed) throw Error("Different invitation.");
    await pc!.setRemoteDescription(data);
    info.textContent = "Connecting towns…";
  }
  async function create(direct: boolean) {
    begin();
    const signal = session.signal;
    actions.hidden = true;
    info.textContent = "Creating a private invitation…";
    seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    const owner = connect(0);
    ready(owner.createDataChannel("first-dawn", { ordered: true }));
    const code = await local(owner, seed);
    if (signal.aborted) return;
    offer = code;
    if (direct) return manual();
    const request = net.signal;
    const fail = () => {
      if (!request.aborted) manual();
    };
    const fallback = setTimeout(fail, 9000);
    try {
      const module = await rooms();
      const invite = await module.host(
        offer,
        request,
        (text) => void accept(text).catch(fail),
        fail,
      );
      if (request.aborted) return;
      display(playURL + "#duel=" + invite, "Private link · 10 minutes");
      get("duel-direct").hidden = false;
      info.textContent =
        "Send this link to your opponent. Keep this window open until they join.";
    } catch {
      fail();
    } finally {
      clearTimeout(fallback);
    }
  }
  async function respond(text: string, signal: AbortSignal) {
    signal.throwIfAborted();
    const remote = parse(text, "offer");
    seed = remote.seed;
    const owner = connect(1);
    owner.ondatachannel = (e) => {
      if (
        owner !== pc ||
        e.channel.label !== "first-dawn" ||
        !e.channel.ordered
      ) {
        e.channel.close();
        return;
      }
      owner.ondatachannel = (extra) => extra.channel.close();
      ready(e.channel);
    };
    await owner.setRemoteDescription(remote);
    return local(owner, seed);
  }
  async function submit() {
    const text = input.value.trim();
    const signal = session.signal;
    if (!offer && pc) {
      pc.close();
      pc = undefined;
      window.clearTimeout(banner);
    }
    join.disabled = true;
    if (offer) return accept(text);
    const invite = text.split("#duel=")[1];
    info.textContent = "Joining the western town’s match…";
    if (invite) {
      net.abort();
      net = new AbortController();
      const attempt = net.signal;
      const module = await rooms();
      await module.join(invite, attempt, (code) => respond(code, signal));
      if (!signal.aborted) info.textContent = "Waiting for the host…";
    } else {
      const response = await respond(text, signal);
      if (signal.aborted) return;
      get("duel-in").hidden = true;
      display(response, "Send this reply code to the host");
      info.textContent =
        "Keep this tab open. When the host pastes your reply the match starts.";
    }
  }
  function showJoin() {
    begin();
    actions.hidden = true;
    get("duel-in").hidden = false;
    join.textContent = "Join match";
    input.placeholder = "Paste an invite link or code";
    info.textContent =
      "Join a friend you trust. Your browsers will connect directly.";
    input.focus();
  }
  function open() {
    begin();
    dialog.showModal();
  }
  get("duel-open").onclick = () => {
    if (
      location.hostname === "bsvonubisch.github.io" ||
      location.hostname === "vu-rts.firebaseapp.com"
    ) {
      location.assign(playURL + "#multiplayer");
      return;
    }
    open();
  };
  window.addEventListener("pagehide", close);
  if (location.hash === "#multiplayer") {
    history.replaceState(null, "", location.pathname);
    open();
  }
  get("duel-host").onclick = () => void create(false).catch(warn);
  get("duel-code").onclick = () => void create(true).catch(warn);
  get("duel-enter").onclick = showJoin;
  join.onclick = () => void submit().catch(warn);
  get("duel-direct").onclick = manual;
  copy.onclick = async () => {
    output.select();
    try {
      await navigator.clipboard.writeText(output.value);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Press Ctrl+C";
    }
  };
  get("duel-back").onclick = () => {
    if (actions.hidden) begin();
    else dialog.close();
  };
  dialog.onclose = close;
  if (location.hash.startsWith("#duel=")) {
    const invite = location.href;
    history.replaceState(null, "", location.pathname);
    open();
    showJoin();
    input.value = invite;
  }
}
