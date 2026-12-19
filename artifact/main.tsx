import { createRoot } from "react-dom/client";
import { useEffect, useSyncExternalStore } from "react";
import "./install";
import { getStatus, onStatus } from "./persist";
import { decode, useHash } from "./router";
import { DialogHost } from "@/components/Dialog";
import Shell from "@/components/Shell";
import Landing from "@/app/page";
import Onboarding from "@/app/onboarding/page";
import Dashboard from "@/app/(app)/dashboard/page";
import Workouts from "@/app/(app)/workouts/page";
import Live from "@/app/(app)/live/page";
import Library from "@/app/(app)/library/page";
import Nutrition from "@/app/(app)/nutrition/page";
import Progress from "@/app/(app)/progress/page";
import Bullseye from "@/app/(app)/bullseye/page";
import Calendar from "@/app/(app)/calendar/page";
import Settings from "@/app/(app)/settings/page";
import More from "@/app/(app)/more/page";
import { useApp, useHydrated } from "@/lib/store";

const PAGES: Record<string, () => React.ReactNode> = {
  "/dashboard": Dashboard, "/workouts": Workouts, "/live": Live, "/library": Library, "/nutrition": Nutrition,
  "/progress": Progress, "/bullseye": Bullseye, "/calendar": Calendar, "/settings": Settings, "/more": More,
};

function SaveBadge() {
  const s = useSyncExternalStore(onStatus, getStatus);
  const label = s === "cloud" ? "Saved to your Claude account" : s === "saving" ? "Saving…" : s === "local" ? "Saving on this device only" : s === "error" ? "Couldn't save to your account. Retrying on next change" : "Connecting…";
  return <div className={`fixed top-2 right-2 z-40 text-[11px] px-2 py-1 rounded-lg bg-panel/90 border border-line ${s === "error" ? "text-bad" : "text-mute"}`}>{label}</div>;
}

function App() {
  const { path } = decode(useHash());
  const hydrated = useHydrated(); const profile = useApp((s) => s.profile);
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  let body: React.ReactNode;
  if (path === "/onboarding") body = <Onboarding />;
  else if (PAGES[path]) { const P = PAGES[path]; body = <Shell><P /></Shell>; }
  else if (!hydrated) body = <div className="min-h-screen grid place-items-center text-mute">Loading your data…</div>;
  else if (profile) { const P = PAGES["/dashboard"]; body = <Shell><P /></Shell>; }
  else body = <Landing />;
  return <>{body}<SaveBadge /><DialogHost /></>;
}
createRoot(document.getElementById("root")!).render(<App />);
