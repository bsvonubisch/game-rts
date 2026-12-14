// Lazy-loaded only when a player uses Firestore pairing. No analytics,
// persistence, simulation snapshots, polling or game traffic.
import { initializeApp, deleteApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence,
  signInAnonymously,
  deleteUser,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  getDocFromServer,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  terminate,
} from "firebase/firestore";

const config = {
  apiKey: "AIzaSyDmeBiP-OQTPzmPXWUA3aw1fguk9NC3nSY",
  authDomain: "vu-rts.firebaseapp.com",
  projectId: "vu-rts",
  appId: "1:30891454725:web:7fc2fd34d6ab39d0d0c76c",
};
const base64 = (data: Uint8Array) =>
  btoa(String.fromCharCode(...data))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const bytes = (s: string) =>
  Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
    c.charCodeAt(0),
  );

async function cipher(raw: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  return {
    async seal(text: string) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        new TextEncoder().encode(text),
      );
      return base64(iv) + base64(new Uint8Array(data));
    },
    async open(payload: string) {
      const data = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: bytes(payload.slice(0, 16)) },
        key,
        bytes(payload.slice(16)),
      );
      return new TextDecoder().decode(data);
    },
  };
}
async function connect(signal: AbortSignal) {
  signal.throwIfAborted();
  const app = initializeApp(config, crypto.randomUUID());
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  const db = getFirestore(app);
  let cleanup = async () => {};
  const close = async () => {
    try {
      await cleanup();
    } finally {
      if (auth.currentUser) await deleteUser(auth.currentUser).catch(() => {});
      await terminate(db);
      await deleteApp(app);
    }
  };
  try {
    const { user } = await signInAnonymously(auth);
    signal.throwIfAborted();
    signal.addEventListener("abort", () => void close().catch(() => {}), {
      once: true,
    });
    return {
      uid: user.uid,
      room: (id: string) => doc(db, "firstDawnRooms", id),
      onClose: (f: typeof cleanup) => {
        cleanup = f;
      },
    };
  } catch (e) {
    void close().catch(() => {});
    throw e;
  }
}
export async function host(
  offer: string,
  signal: AbortSignal,
  answer: (text: string) => void,
  failed: () => void,
) {
  const session = await connect(signal);
  const ref = session.room(session.uid);
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const box = await cipher(raw);
  const data = await box.seal(offer);
  signal.throwIfAborted();
  let stop = () => {};
  session.onClose(async () => {
    stop();
    await deleteDoc(ref);
  });
  await setDoc(ref, { offer: data, created: serverTimestamp() });
  signal.throwIfAborted();
  stop = onSnapshot(
    ref,
    (snap) => {
      const incoming = snap.data()?.answer;
      if (incoming && !signal.aborted) {
        stop();
        void box.open(incoming).then(answer).catch(failed);
      }
    },
    failed,
  );
  return session.uid + "." + base64(raw);
}
export async function join(
  invite: string,
  signal: AbortSignal,
  respond: (offer: string) => Promise<string>,
) {
  const [id, secret] = invite.split(".");
  if (!/^[a-zA-Z0-9_-]{20,128}$/.test(id) || secret?.length !== 43)
    throw Error("Invalid invitation.");
  const box = await cipher(bytes(secret));
  const session = await connect(signal);
  const ref = session.room(id);
  const data = (await getDocFromServer(ref)).data();
  if (!data || data.answer) throw Error("Invitation unavailable.");
  const reply = await respond(await box.open(data.offer));
  const answer = await box.seal(reply);
  signal.throwIfAborted();
  await updateDoc(ref, { answer });
}
