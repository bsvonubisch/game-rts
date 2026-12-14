import { battlefield, maps } from "../world/battlefields";
import { paintBattlefield } from "../ui/map-preview";
import { palette, isColor } from "../game/colors";
import { colorPicker } from "../ui/color-picker";

import type { Peer } from "./peer";
declare const FIRST_DAWN_BUILD: string;
// Invites must be reachable off the host's machine, even from a localhost game.
const playURL = "https://vu-rts.web.app/";

const duelMaps = ["plains", "coast", "river"] as const;
type DuelMap = (typeof duelMaps)[number];
const validMap = (kind: unknown): kind is DuelMap =>
  duelMaps.some((k) => k === kind);
type Description = {
  map: DuelMap;
  version: string;
  color: number;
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
    !validMap(data.map) ||
    !isColor(data.color) ||
    typeof data.sdp !== "string" ||
    !Number.isInteger(data.seed) ||
    data.seed <= 0 ||
    data.seed > 0xffffffff
  )
    throw Error("Invalid invitation.");
  return data;
}
async function local(
  pc: RTCPeerConnection,
  seed: number,
  color: number,
  map: DuelMap,
) {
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
        color,
        map,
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
    title = get<HTMLDialogElement>("title-menu");
  const picker = get("duel-colors");
  let chosen = false;
  const colors = colorPicker(picker, 0, () => {
    chosen = true;
    paintMaps();
  });
  const list = get("duel-maps");
  let kind: DuelMap = "plains",
    guest = false,
    locked = false;
  const tiles = duelMaps.map((k) => {
    const button = document.createElement("button");
    button.dataset.map = k;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 264;
    canvas.setAttribute("aria-hidden", "true");
    button.append(canvas, maps[k].name);
    button.onclick = () => {
      kind = k;
      paintMaps();
    };
    list.append(button);
    return { k, button, canvas };
  });
  function paintMaps() {
    list.hidden = guest && !locked;
    list.classList.toggle("locked", locked);
    if (list.hidden) return;
    const home = guest || locked ? west : colors.value;
    const away = guest ? palette[colors.value][2] : "#c2c7cb";
    for (const { k, button, canvas } of tiles) {
      button.hidden = locked && k !== kind;
      button.disabled = locked;
      button.setAttribute("aria-pressed", String(k === kind));
      if (!button.hidden)
        paintBattlefield(
          canvas,
          battlefield(k, seed),
          false,
          undefined,
          false,
          [palette[home][2], away],
        );
    }
    get("duel-map-label").textContent = maps[kind].type;
    get("result-map").textContent = maps[kind].name;
  }
  let west = 0,
    east = 1;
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
    if (!offer) {
      net?.abort();
      input.readOnly = false;
      picker.hidden = false;
      if (!guest) begin();
    }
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
      const game: Peer = {
        seat,
        colors: [west, east],
        pc: owner,
        channel,
        pending: [],
      };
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
      title.close();
      history.replaceState(
        null,
        "",
        location.pathname + "?map=" + kind + "&seed=" + seed,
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
  function begin(joining = false) {
    guest = joining;
    locked = chosen = false;
    close();
    offer = "";
    session = new AbortController();
    net = new AbortController();
    input.readOnly = false;
    input.value = output.value = "";
    join.disabled = false;
    get("duel-in").hidden =
      get("duel-out").hidden =
      get("duel-direct").hidden =
        true;
    actions.hidden = false;
    picker.hidden = false;
    colors.select(0);
    paintMaps();
    info.textContent =
      "Start in the Stone Age. Eliminate all opposing workers and completed storehouses to win.";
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
        begin();
        info.textContent = "Invite expired. Create a new match.";
      }
    }, 600000);
    return owner;
  }
  async function accept(text: string) {
    const data = parse(text, "answer");
    if (data.seed !== seed || data.map !== kind || data.color === west)
      throw Error("Different invitation.");
    east = data.color;
    await pc!.setRemoteDescription(data);
    info.textContent = "Connecting towns…";
  }
  async function create(direct: boolean) {
    west = colors.value;
    locked = true;
    paintMaps();
    picker.hidden = true;
    const signal = session.signal;
    actions.hidden = true;
    info.textContent = "Creating a private invitation…";

    const owner = connect(0);
    ready(owner.createDataChannel("first-dawn", { ordered: true }));
    const code = await local(owner, seed, west, kind);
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
      display(
        playURL +
          "#duel=" +
          invite +
          "&color=" +
          west +
          "&map=" +
          kind +
          "&seed=" +
          seed,
        "Private link · 10 minutes",
      );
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
    if (
      !locked ||
      west !== remote.color ||
      kind !== remote.map ||
      remote.seed !== seed ||
      colors.value === remote.color
    ) {
      kind = remote.map;
      west = remote.color;
      seed = remote.seed;
      locked = true;
      colors.select(colors.value, west);
      paintMaps();
      throw Error(
        "Different invitation settings. Check the map and your color, then join again.",
      );
    }
    colors.select(colors.value, west);
    east = colors.value;
    picker.hidden = true;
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
    return local(owner, seed, east, kind);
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
    const invite = text.split("#duel=")[1]?.split("&")[0];
    input.readOnly = true;
    picker.hidden = true;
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
  function readInvitePreview() {
    const text = input.value.trim();
    locked = false;
    if (text.includes("#duel=")) {
      const params = new URLSearchParams(text.split("#")[1]);
      const id = Number(params.get("color") ?? -1);
      const map = params.get("map"),
        variation = Number(params.get("seed"));
      if (
        isColor(id) &&
        validMap(map) &&
        Number.isInteger(variation) &&
        variation > 0 &&
        variation <= 0xffffffff
      ) {
        west = id;
        kind = map;
        seed = variation;
        locked = true;
      }
    } else if (text.startsWith("FD1.")) {
      try {
        const remote = parse(text, "offer");
        west = remote.color;
        kind = remote.map;
        seed = remote.seed;
        locked = true;
      } catch {
        /* Incomplete codes are checked on submit. */
      }
    }
    const clash = locked && colors.value === west;
    colors.select(colors.value, locked ? west : -1);
    if (locked)
      info.textContent =
        (clash ? palette[west][0] + " is taken. " : "") +
        "You’ll play East on " +
        maps[kind].name +
        ". Choose your color, then join.";
    paintMaps();
  }
  input.oninput = () => {
    if (!offer) readInvitePreview();
  };
  function showJoin() {
    const preferred = chosen ? colors.value : 1;
    begin(true);
    actions.hidden = true;
    colors.select(preferred);
    get("duel-in").hidden = false;
    join.textContent = "Join match";
    input.placeholder = "Paste an invite link or code";
    info.textContent =
      "Join a friend you trust. Your browsers will connect directly.";
    input.focus();
  }
  function open() {
    seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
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
    seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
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
    readInvitePreview();
  }
}
