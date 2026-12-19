"use client";
import { useEffect, useState } from "react";
/** In-app dialogs (browser confirm/alert are blocked inside Claude artifacts). */
type Req = { msg: string; ok: string; cancel?: string; res: (v: boolean) => void };
let push: ((r: Req) => void) | null = null;
export const askConfirm = (msg: string, ok = "Yes") => new Promise<boolean>((res) => push ? push({ msg, ok, cancel: "Cancel", res }) : res(window.confirm(msg)));
export const notice = (msg: string) => new Promise<boolean>((res) => push ? push({ msg, ok: "OK", res }) : (window.alert(msg), res(true)));
export function DialogHost() {
  const [q, setQ] = useState<Req[]>([]);
  useEffect(() => { push = (r) => setQ((x) => [...x, r]); return () => { push = null; }; }, []);
  const r = q[0]; if (!r) return null;
  const done = (v: boolean) => { r.res(v); setQ((x) => x.slice(1)); };
  return <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" role="dialog" aria-modal="true">
    <div className="card p-5 max-w-sm w-full space-y-4"><p>{r.msg}</p>
      <div className="flex justify-end gap-2">{r.cancel && <button className="px-4 py-2 rounded-xl bg-panel2 border border-line font-semibold" onClick={() => done(false)}>{r.cancel}</button>}
        <button autoFocus className="px-4 py-2 rounded-xl bg-lime text-black font-bold" onClick={() => done(true)}>{r.ok}</button></div></div></div>;
}
