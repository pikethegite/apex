"use client";
import { clsx } from "./clsx";
import type { Muscle } from "@/lib/types";

export function Card({ className, children, ...r }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("card p-5 fade-in", className)} {...r}>{children}</div>;
}
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "soft" | "danger"; size?: "sm" | "md" | "lg" };
export function Button({ variant = "primary", size = "md", className, ...r }: BtnProps) {
  return <button className={clsx("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none cursor-pointer",
    size === "sm" ? "px-3 py-1.5 text-sm" : size === "lg" ? "px-6 py-4 text-base" : "px-4 py-2.5 text-sm",
    variant === "primary" && "bg-lime text-black hover:brightness-110", variant === "soft" && "bg-panel2 text-ink border border-line hover:border-lime/50",
    variant === "ghost" && "text-mute hover:text-ink", variant === "danger" && "bg-bad/15 text-bad border border-bad/30 hover:bg-bad/25", className)} {...r} />;
}
export function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return <label className="block text-sm font-medium mb-1.5">{children}{hint && <span className="text-mute font-normal"> · {hint}</span>}</label>;
}
export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={clsx("px-3 py-1.5 rounded-full text-sm border transition cursor-pointer", active ? "bg-lime text-black border-lime font-semibold" : "border-line text-mute hover:text-ink hover:border-mute")}>{children}</button>;
}
export function Badge({ tone = "mute", children }: { tone?: "lime" | "warn" | "bad" | "info" | "mute"; children: React.ReactNode }) {
  const c = { lime: "bg-lime/15 text-lime", warn: "bg-warn/15 text-warn", bad: "bg-bad/15 text-bad", info: "bg-info/15 text-info", mute: "bg-panel2 text-mute" }[tone];
  return <span className={clsx("inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold", c)}>{children}</span>;
}
export function Bar({ value, max, tone = "lime" }: { value: number; max: number; tone?: "lime" | "info" | "warn" }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return <div className="h-2 rounded-full bg-panel2 overflow-hidden"><div className={clsx("h-full rounded-full transition-all duration-700", tone === "lime" ? "bg-lime" : tone === "info" ? "bg-info" : "bg-warn")} style={{ width: `${pct}%` }} /></div>;
}
export function Ring({ value, max, size = 120, stroke = 10, label, sub }: { value: number; max: number; size?: number; stroke?: number; label?: React.ReactNode; sub?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, value / (max || 1)));
  return <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
    <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-panel2)" strokeWidth={stroke} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-lime)" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: "stroke-dashoffset .8s" }} /></svg>
    <div className="absolute text-center"><div className="text-xl font-bold">{label}</div>{sub && <div className="text-[11px] text-mute">{sub}</div>}</div>
  </div>;
}
export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return <div><div className="text-xs uppercase tracking-wider text-mute">{label}</div><div className="text-2xl font-bold mt-0.5">{value}</div>{sub && <div className="text-xs text-mute mt-0.5">{sub}</div>}</div>;
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="text-center py-10 text-mute"><div className="font-semibold text-ink mb-1">{title}</div>{children}</div>;
}
export function DemoNote({ children }: { children: React.ReactNode }) {
  return <div className="text-xs rounded-lg border border-info/30 bg-info/10 text-info px-3 py-2">{children}</div>;
}

/* Front/back muscle map used as the exercise "demonstration" diagram */
const REG: Record<string, { d: string; m: Muscle[] }[]> = {
  front: [
    { d: "M38 46 q12 -6 24 0 v12 q-12 6 -24 0z", m: ["chest_upper", "chest_mid", "chest_lower"] },
    { d: "M30 44 q-6 2 -8 10 l6 4 q2 -8 6 -10z", m: ["front_delts", "side_delts"] }, { d: "M70 44 q6 2 8 10 l-6 4 q-2 -8 -6 -10z", m: ["front_delts", "side_delts"] },
    { d: "M22 56 l-4 18 h6 l4 -16z", m: ["biceps"] }, { d: "M78 56 l4 18 h-6 l-4 -16z", m: ["biceps"] },
    { d: "M18 76 l-3 16 h5 l4 -16z", m: ["forearms"] }, { d: "M82 76 l3 16 h-5 l-4 -16z", m: ["forearms"] },
    { d: "M42 60 h16 v24 h-16z", m: ["abs"] }, { d: "M36 60 h5 v22 l-5 -4z", m: ["obliques"] }, { d: "M64 60 h-5 v22 l5 -4z", m: ["obliques"] },
    { d: "M38 90 h11 l-1 32 h-9z", m: ["quads", "adductors"] }, { d: "M62 90 h-11 l1 32 h9z", m: ["quads", "adductors"] },
    { d: "M39 128 h8 l-1 22 h-6z", m: ["calves"] }, { d: "M61 128 h-8 l1 22 h6z", m: ["calves"] },
  ],
  back: [
    { d: "M40 36 q10 -4 20 0 l-4 10 h-12z", m: ["traps"] }, { d: "M30 44 q-6 2 -8 10 l6 4 q2 -8 6 -10z", m: ["rear_delts", "side_delts"] }, { d: "M70 44 q6 2 8 10 l-6 4 q-2 -8 -6 -10z", m: ["rear_delts", "side_delts"] },
    { d: "M40 46 h20 v10 h-20z", m: ["upper_back"] }, { d: "M36 56 h12 v18 l-10 -6z", m: ["lats"] }, { d: "M64 56 h-12 v18 l10 -6z", m: ["lats"] },
    { d: "M45 74 h10 v10 h-10z", m: ["lower_back"] }, { d: "M22 56 l-4 18 h6 l4 -16z", m: ["triceps"] }, { d: "M78 56 l4 18 h-6 l-4 -16z", m: ["triceps"] },
    { d: "M38 86 h24 v12 h-24z", m: ["glutes"] }, { d: "M38 100 h11 l-1 22 h-9z", m: ["hamstrings"] }, { d: "M62 100 h-11 l1 22 h9z", m: ["hamstrings"] },
    { d: "M39 128 h8 l-1 22 h-6z", m: ["calves"] }, { d: "M61 128 h-8 l1 22 h6z", m: ["calves"] },
  ],
};
export function MuscleMap({ primary, secondary = [], size = 120 }: { primary: Muscle[]; secondary?: Muscle[]; size?: number }) {
  return <div className="flex gap-2">{(["front", "back"] as const).map((side) => (
    <svg key={side} viewBox="0 0 100 160" width={size * 0.62} height={size}>
      <circle cx="50" cy="22" r="10" fill="var(--color-panel2)" />
      <path d="M30 38 q20 -8 40 0 l10 40 l-6 2 l-6 -20 v30 l2 70 h-10 l-6 -50 h-8 l-6 50 h-10 l2 -70 v-30 l-6 20 l-6 -2z" fill="var(--color-panel2)" />
      {REG[side].map((r, i) => { const on = r.m.some((m) => primary.includes(m)); const sec = !on && r.m.some((m) => secondary.includes(m));
        return <path key={i} d={r.d} fill={on ? "var(--color-lime)" : sec ? "rgba(198,255,61,.35)" : "var(--color-line)"} />; })}
      <text x="50" y="158" textAnchor="middle" fontSize="8" fill="var(--color-mute)">{side}</text>
    </svg>))}</div>;
}

/* Stylised physique silhouettes for onboarding (illustrative, not diagnostic) */
export function Physique({ shoulders, waist, mass, accent }: { shoulders: number; waist: number; mass: number; accent?: boolean }) {
  const s = shoulders, w = waist, a = mass;
  const d = `M${50 - s} 40 Q50 ${32 - a} ${50 + s} 40 L${50 + s + a * 0.6} 70 L${50 + w + 2} 72 L${50 + w} 100 L${50 + w - 2} 150 h-${w - 4} l-2 -40 l-2 40 h-${w - 4} L${50 - w} 100 L${50 - w - 2} 72 L${50 - s - a * 0.6} 70 Z`;
  return <svg viewBox="0 0 100 160" className="w-full h-28"><circle cx="50" cy="22" r="10" fill={accent ? "var(--color-lime)" : "var(--color-mute)"} opacity=".9" /><path d={d} fill={accent ? "var(--color-lime)" : "var(--color-mute)"} opacity={accent ? 0.9 : 0.55} /></svg>;
}
