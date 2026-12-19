/**
 * Durable storage for the artifact build: the app's saved state lives in the artifact
 * database, private to each signed-in person (data/users/<id>/...). localStorage is used
 * only as a fast local cache / fallback when the database is unavailable.
 */
type Db = any;
const CHUNK = 300_000;
let ready: Promise<{ db: Db; base: string } | null> | null = null;
let status = "connecting";
const listeners = new Set<() => void>();
export const getStatus = () => status;
export const onStatus = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
const setStatus = (s: string) => { status = s; listeners.forEach((f) => f()); };

function connect() {
  if (ready) return ready;
  ready = (async () => {
    const c = (window as any).claude; if (!c?.use) return null;
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), 20000));
    const res = await Promise.race([(async () => {
      const [db, user] = await Promise.all([c.use("db"), c.use("user")]);
      if (!db || !user) return null;
      const id = await user.id(); if (!id) return null;
      return { db, base: "data/users/" + id };
    })().catch(() => null), timeout]);
    setStatus(res ? "cloud" : "local");
    return res;
  })();
  return ready;
}

const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* full or blocked */ } };

let writing: Promise<void> = Promise.resolve(); let pending: string | null = null; let lastSaved = "";
async function flush(base: string, db: Db) {
  while (pending !== null) {
    const raw = pending; pending = null;
    if (raw === lastSaved) continue;
    const obj = JSON.parse(raw); const photos = obj.state?.photos ?? []; obj.state = { ...obj.state, photos: photos.map((p: any) => ({ id: p.id, date: p.date })) };
    const body = JSON.stringify(obj); const n = Math.max(1, Math.ceil(body.length / CHUNK));
    const prevPhotos: any[] = lastSaved ? (JSON.parse(lastSaved).state?.photos ?? []) : [];
    try {
      setStatus("saving");
      for (let i = 0; i < n; i++) await db.doc(`${base}/c${i}`).set({ s: body.slice(i * CHUNK, (i + 1) * CHUNK) });
      for (const p of photos) if (!prevPhotos.some((q: any) => q.id === p.id)) await db.doc(`${base}/lists/photos/${p.id}`).set({ date: p.date, dataUrl: p.dataUrl });
      for (const q of prevPhotos) if (!photos.some((p: any) => p.id === q.id)) await db.doc(`${base}/lists/photos/${q.id}`).delete();
      await db.doc(`${base}/meta`).set({ chunks: n, savedAt: Date.now() });
      lastSaved = raw; setStatus("cloud");
    } catch { setStatus("error"); }
  }
}

export const cloudStorage = {
  async getItem(name: string): Promise<string | null> {
    const local = lsGet(name);
    const c = await connect(); if (!c) return local;
    try {
      const meta = await c.db.doc(`${c.base}/meta`).get();
      if (!meta.exists) {
        // First open: nothing in the cloud yet. Upload any local data the person already has.
        if (local) { pending = local; writing = writing.then(() => flush(c.base, c.db)); }
        return local;
      }
      const { chunks } = meta.data();
      const parts = await Promise.all(Array.from({ length: chunks }, (_, i) => c.db.doc(`${c.base}/c${i}`).get()));
      const obj = JSON.parse(parts.map((p: any) => p.data()?.s ?? "").join(""));
      const ph = await c.db.collection(`${c.base}/lists/photos`).get();
      const byId = new Map(ph.docs.map((d: any) => [d.id, d.data()]));
      obj.state.photos = (obj.state.photos ?? []).map((p: any) => ({ ...p, dataUrl: (byId.get(p.id) as any)?.dataUrl ?? "" })).filter((p: any) => p.dataUrl);
      const raw = JSON.stringify(obj); lastSaved = raw; lsSet(name, raw); return raw;
    } catch { setStatus("error"); return local; }
  },
  setItem(name: string, value: string) {
    lsSet(name, value);
    pending = value;
    writing = writing.then(async () => { const c = await connect(); if (c) await flush(c.base, c.db); });
  },
  removeItem(name: string) { try { localStorage.removeItem(name); } catch { } },
};
