import { useSyncExternalStore } from "react";
/** Hash router for the artifact build. "/live?day=2" <-> "#live-day-2" (artifact hashes allow only letters, digits, hyphens). */
export function encode(href: string) {
  const [p, q = ""] = href.split("?"); const name = p.replace(/^\/+|\/+$/g, "");
  const parts = [name, ...[...new URLSearchParams(q)].flatMap(([k, v]) => [k, v])].filter((x, i) => i === 0 || x !== "");
  return parts.map((x) => x.replace(/[^A-Za-z0-9]/g, "")).join("-").replace(/^-+/, "");
}
export function decode(hash: string) {
  const [name = "", ...rest] = hash.replace(/^#/, "").split("-");
  const q = new URLSearchParams(); for (let i = 0; i + 1 < rest.length; i += 2) q.set(rest[i], rest[i + 1]);
  return { path: "/" + name, query: q };
}
const sub = (cb: () => void) => { addEventListener("hashchange", cb); return () => removeEventListener("hashchange", cb); };
export const useHash = () => useSyncExternalStore(sub, () => location.hash);
export const navigate = (href: string, replace = false) => {
  const h = encode(href); window.scrollTo?.(0, 0);
  if (replace) { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); dispatchEvent(new HashChangeEvent("hashchange")); }
  else location.hash = h;
};
