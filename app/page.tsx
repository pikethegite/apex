"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp, useHydrated } from "@/lib/store";
import { Logo } from "@/components/Shell";
import { Target, Brain, Dumbbell, Apple, LineChart, ShieldCheck } from "lucide-react";
import { DISCLAIMER } from "@/lib/knowledge";

export default function Landing() {
  const h = useHydrated(); const p = useApp((s) => s.profile); const r = useRouter();
  useEffect(() => { if (h && p) r.replace("/dashboard"); }, [h, p, r]);
  const F = [
    [Brain, "Adaptive plan", "Reads your logs every week and changes the plan only when the evidence supports it, and tells you why."],
    [Dumbbell, "Built around your gym", "Workouts use the equipment at your gym. If a machine isn't there, it suggests an equivalent exercise."],
    [Apple, "Nutrition that fits", "Calorie and protein targets, food logging, meal plans and recipes from what you have at home."],
    [Target, "The Bullseye", "Your goal at the centre, milestones around it, and a progress score that shows how it's worked out."],
    [LineChart, "Real progress signals", "Rolling weight averages, strength trends and plateau detection, so one bad day doesn't change your plan."],
    [ShieldCheck, "Evidence first", "Uses research reviews and position stands, not influencer trends. Results are never promised."],
  ] as const;
  return <div className="min-h-screen glow">
    <header className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between"><div className="flex items-center gap-2"><Logo /><span className="font-black text-lg">APEX</span></div><Link href="/onboarding" className="text-sm text-mute hover:text-ink">Get started →</Link></header>
    <section className="max-w-6xl mx-auto px-6 pt-12 pb-20 text-center">
      <div className="inline-block text-xs font-semibold tracking-widest text-lime border border-lime/30 rounded-full px-3 py-1 mb-6">YOUR PERSONAL TRAINER</div>
      <h1 className="text-4xl md:text-7xl font-black tracking-tight leading-[1.02]">Train with a plan<br /><span className="text-lime">that adapts to you.</span></h1>
      <p className="text-mute text-lg max-w-2xl mx-auto mt-6">Personalised training, nutrition and progress tracking based on exercise science. Tell Apex where you are, where you want to be and what your gym has.</p>
      <Link href="/onboarding" className="inline-flex mt-10 bg-lime text-black font-bold px-8 py-4 rounded-2xl text-lg hover:brightness-110">Start my assessment</Link>
      <p className="text-xs text-mute mt-3">Takes about 6 minutes · Your data stays on this device</p>
    </section>
    <section className="max-w-6xl mx-auto px-6 grid md:grid-cols-3 gap-4 pb-20">{F.map(([I, t, d]) => <div key={t} className="card p-6"><I className="text-lime mb-3" /><div className="font-bold mb-1">{t}</div><div className="text-sm text-mute">{d}</div></div>)}</section>
    <footer className="max-w-3xl mx-auto px-6 pb-10 text-xs text-mute text-center">{DISCLAIMER}</footer>
  </div>;
}
