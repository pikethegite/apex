"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Home, Dumbbell, BookOpen, Apple, LineChart, CalendarDays, Settings, Target } from "lucide-react";
import { useApp, useHydrated } from "@/lib/store";
import { clsx } from "./clsx";

const NAV = [
  { href: "/dashboard", label: "Home", icon: Home }, { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/library", label: "Exercises", icon: BookOpen }, { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/progress", label: "Progress", icon: LineChart }, { href: "/bullseye", label: "Bullseye", icon: Target },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/settings", label: "Settings", icon: Settings },
];
const MOBILE = ["/dashboard", "/workouts", "/nutrition", "/progress", "/calendar"];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const hydrated = useHydrated(); const profile = useApp((s) => s.profile); const theme = useApp((s) => s.theme);
  useEffect(() => { document.documentElement.classList.toggle("light", theme === "light"); }, [theme]);
  useEffect(() => { if (hydrated && !profile) router.replace("/onboarding"); }, [hydrated, profile, router]);
  if (!hydrated || !profile) return <div className="min-h-screen grid place-items-center text-mute">Loading your data…</div>;
  return <div className="min-h-screen md:flex glow">
    <aside className="hidden md:flex w-60 shrink-0 flex-col gap-1 p-4 border-r border-line sticky top-0 h-screen">
      <Link href="/dashboard" className="flex items-center gap-2 px-3 py-4 mb-2"><Logo /><span className="font-black tracking-tight text-lg">APEX</span></Link>
      {NAV.map(({ href, label, icon: I }) => <Link key={href} href={href} className={clsx("flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition", path.startsWith(href) ? "bg-lime/10 text-lime" : "text-mute hover:text-ink hover:bg-panel2")}><I size={18} />{label}</Link>)}
      <div className="mt-auto text-[11px] text-mute px-3">Progress auto-saves on this device.</div>
    </aside>
    <main className="flex-1 min-w-0 pb-24 md:pb-10"><div className="max-w-6xl mx-auto px-4 md:px-8 py-6">{children}</div></main>
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-panel/95 backdrop-blur border-t border-line grid grid-cols-6">
      {NAV.filter((n) => MOBILE.includes(n.href)).map(({ href, label, icon: I }) => <Link key={href} href={href} className={clsx("flex flex-col items-center py-2.5 text-[10px] gap-1", path.startsWith(href) ? "text-lime" : "text-mute")}><I size={20} />{label}</Link>)}
      <Link href="/more" className={clsx("flex flex-col items-center py-2.5 text-[10px] gap-1", path === "/more" ? "text-lime" : "text-mute")}><Target size={20} />More</Link>
    </nav>
  </div>;
}
export function Logo() { return <svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="12" stroke="var(--color-lime)" strokeWidth="2" fill="none" /><circle cx="13" cy="13" r="7" stroke="var(--color-lime)" strokeWidth="2" fill="none" opacity=".6" /><circle cx="13" cy="13" r="2.5" fill="var(--color-lime)" /></svg>; }
export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return <div className="flex items-end justify-between gap-4 mb-6 flex-wrap"><div><h1 className="text-2xl md:text-3xl font-black tracking-tight">{title}</h1>{sub && <p className="text-mute mt-1">{sub}</p>}</div>{right}</div>;
}
export { NAV };
