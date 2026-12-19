"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useApp, useTargets } from "@/lib/store";
import { Card, Button, Ring, Bar, Badge, Stat } from "@/components/ui";
import { PageTitle } from "@/components/Shell";
import { EX_BY_ID, MUSCLE_LABEL } from "@/lib/exercises";
import { bullseye, dailyTotals, rollingAvg } from "@/lib/analysis";
import { GOAL_LABEL, muscleRecovery } from "@/lib/engine";
import { Play, Moon, Flame, Target, CheckCircle2 } from "lucide-react";
import { BullseyeGraphic } from "@/components/BullseyeGraphic";

export default function Dashboard() {
  const s = useApp(); const t = useTargets()!; const p = s.profile!;
  const today = new Date(); const dk = today.toISOString().slice(0, 10);
  const idx = s.program ? s.program.schedule.indexOf(today.getDay()) : -1;
  const w = idx >= 0 ? s.program!.days[idx] : null;
  const doneToday = s.sessions.some((x) => x.finishedAt?.slice(0, 10) === dk);
  const intake = dailyTotals(s.food, dk);
  const be = useMemo(() => bullseye(p, s.sessions, s.weights, s.food, s.measures, t), [p, s.sessions, s.weights, s.food, s.measures, t]);
  const curW = s.weights.length ? rollingAvg(s.weights).at(-1)!.avg : p.weightKg;
  const rec = muscleRecovery(s.sessions);
  const sore = Object.entries(rec).filter(([, v]) => v < 0.6).map(([k]) => MUSCLE_LABEL[k as keyof typeof MUSCLE_LABEL]);
  const nextDayIdx = s.program ? s.program.schedule.findIndex((d) => d > today.getDay()) : -1;
  const hour = today.getHours();
  return <>
    <PageTitle title={`Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${p.firstName}`} sub={today.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} />
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2 relative overflow-hidden">
        <div className="text-xs uppercase tracking-wider text-mute mb-2">Today's workout</div>
        {w ? <>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div><div className="text-3xl font-black">{w.name}</div>
              <div className="text-mute text-sm mt-1">{w.exercises.length} exercises · ~{w.estMinutes} min · {w.muscles.slice(0, 5).map((m) => MUSCLE_LABEL[m]).join(", ")}</div></div>
            {doneToday ? <Badge tone="lime"><CheckCircle2 size={14} />Completed</Badge> : <Link href={`/live?day=${idx}`}><Button size="lg"><Play size={18} />Start workout</Button></Link>}
          </div>
          <div className="grid sm:grid-cols-2 gap-2 mt-5">{w.exercises.map((e) => <div key={e.uid} className="flex justify-between text-sm bg-panel2 rounded-xl px-3 py-2"><span>{EX_BY_ID[e.exerciseId].name}</span><span className="text-mute">{e.sets}×{e.repMin}–{e.repMax}</span></div>)}</div>
        </> : <div><div className="text-3xl font-black flex items-center gap-2"><Moon className="text-info" />Rest day</div>
          <p className="text-mute mt-2 text-sm">Recovery is when adaptation happens. A 20–30 min walk, mobility work and hitting protein are your jobs today.{nextDayIdx >= 0 && ` Next session: ${s.program!.days[nextDayIdx].name}.`}</p>
          <div className="flex gap-2 mt-4"><Link href="/workouts"><Button variant="soft">Train anyway</Button></Link></div></div>}
        {sore.length > 0 && <div className="mt-4 text-xs text-warn">Recovery: {sore.join(", ")} still recovering from recent sessions.</div>}
      </Card>

      <Card className="flex flex-col items-center justify-center text-center">
        <Link href="/bullseye" className="w-full"><BullseyeGraphic be={be} size={200} compact /></Link>
        <div className="mt-2 text-sm"><Badge tone={be.onTrack === "behind" ? "warn" : "lime"}>{be.onTrack}</Badge></div>
        <div className="text-xs text-mute mt-2">Next: {be.next?.label ?? "—"}</div>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-4"><div className="text-xs uppercase tracking-wider text-mute">Nutrition today</div><Link href="/nutrition" className="text-xs text-lime">Log food →</Link></div>
        <div className="flex items-center gap-5">
          <Ring value={intake.kcal} max={t.kcal} label={Math.max(0, t.kcal - Math.round(intake.kcal))} sub="kcal left" />
          <div className="flex-1 space-y-3 text-sm">
            <div><div className="flex justify-between"><span>Calories</span><span className="text-mute">{Math.round(intake.kcal)} / {t.kcal}</span></div><Bar value={intake.kcal} max={t.kcal} /></div>
            <div><div className="flex justify-between"><span>Protein</span><span className="text-mute">{Math.round(intake.protein)} / {t.protein} g</span></div><Bar value={intake.protein} max={t.protein} tone="info" /></div>
          </div>
        </div>
        <div className="text-xs text-mute mt-4">{intake.protein < t.protein * 0.5 && hour > 14 ? `Behind on protein. Try Greek yoghurt, eggs or ${p.diet === "vegan" ? "tofu" : "chicken"} at your next meal.` : "Use \"What can I eat?\" in Nutrition for meal ideas based on what you have left today."}</div>
      </Card>

      <Card>
        <div className="text-xs uppercase tracking-wider text-mute mb-4">Goal tracker</div>
        <div className="font-bold text-lg">{GOAL_LABEL[p.primaryGoal]}</div>
        <div className="grid grid-cols-3 gap-3 mt-4"><Stat label="Start" value={`${p.weightKg}`} sub="kg" /><Stat label="Now (7d)" value={curW.toFixed(1)} sub="kg" /><Stat label="Target" value={p.targetWeightKg ?? "—"} sub={p.targetWeightKg ? "kg" : "no target"} /></div>
        <div className="mt-4 text-sm text-mute">Estimated completion: <span className="text-ink font-semibold">{be.etaDate}</span> (~{be.weeksLeft} weeks) · {be.ring.filter((m) => !m.done).length - 1} milestones remaining</div>
      </Card>

      <Card>
        <div className="text-xs uppercase tracking-wider text-mute mb-4">This week</div>
        <WeekStrip />
        <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
          <Link href="/progress" className="bg-panel2 rounded-xl p-3"><Flame size={16} className="text-lime mb-1" />Log weight</Link>
          <Link href="/progress?tab=report" className="bg-panel2 rounded-xl p-3"><Target size={16} className="text-lime mb-1" />Weekly report</Link>
        </div>
      </Card>
    </div>
  </>;
}

function WeekStrip() {
  const s = useApp(); const now = new Date(); const start = new Date(now); start.setDate(now.getDate() - now.getDay());
  return <div className="grid grid-cols-7 gap-1.5 text-center">{Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = d.toISOString().slice(0, 10);
    const done = s.sessions.some((x) => x.finishedAt?.slice(0, 10) === k); const planned = s.program?.schedule.includes(i);
    return <div key={i} className={`rounded-xl py-2 text-xs ${done ? "bg-lime text-black font-bold" : planned ? "border border-lime/40" : "bg-panel2 text-mute"} ${k === now.toISOString().slice(0, 10) ? "ring-2 ring-ink/30" : ""}`}><div>{"SMTWTFS"[i]}</div><div>{d.getDate()}</div></div>;
  })}</div>;
}
