"use client";
import { useMemo } from "react";
import { useApp, useTargets } from "@/lib/store";
import { PageTitle } from "@/components/Shell";
import { Card, Badge, Bar, Stat } from "@/components/ui";
import { BullseyeGraphic } from "@/components/BullseyeGraphic";
import { bullseye } from "@/lib/analysis";
import { estimateTimeline, GOAL_LABEL } from "@/lib/engine";
import { CheckCircle2, Circle } from "lucide-react";

const PHYS: Record<string, string> = { lean_athletic: "Lean & athletic", muscular_defined: "Muscular & defined", bodybuilding: "Bodybuilding physique", strong_functional: "Strong & functional", health: "Better health", weight_loss: "Weight loss & conditioning" };
export default function BullseyePage() {
  const s = useApp(); const t = useTargets()!; const p = s.profile!;
  const be = useMemo(() => bullseye(p, s.sessions, s.weights, s.food, s.measures, t), [p, s.sessions, s.weights, s.food, s.measures, t]);
  const tl = estimateTimeline(p);
  const recent = be.ring.filter((m) => m.done && m.id !== "goal");
  return <>
    <PageTitle title="The Bullseye" sub={`Centre: ${PHYS[p.physiqueGoal] ?? GOAL_LABEL[p.primaryGoal]}${p.targetWeightKg ? ` · ${p.targetWeightKg} kg` : ""}`} />
    <div className="grid lg:grid-cols-[auto_1fr] gap-6 items-start">
      <Card className="flex flex-col items-center p-8">
        <div className="hidden md:block"><BullseyeGraphic be={be} size={420} /></div><div className="md:hidden"><BullseyeGraphic be={be} size={300} /></div>
        <div className="text-xs text-mute mt-3">Hover a ring for details. Outer rings are early milestones, the centre is your goal.</div>
      </Card>
      <div className="space-y-4">
        <Card><div className="grid grid-cols-2 md:grid-cols-4 gap-4"><Stat label="Overall" value={`${be.percent}%`} /><Stat label="Status" value={<Badge tone={be.onTrack === "behind" ? "warn" : "lime"}>{be.onTrack}</Badge>} /><Stat label="Time remaining" value={`~${be.weeksLeft} wk`} sub={`ETA ${be.etaDate}`} /><Stat label="Original estimate" value={`${tl.weeks} wk`} sub={tl.confidence + " confidence"} /></div>
          <div className="grid md:grid-cols-2 gap-3 mt-5 text-sm"><div className="bg-panel2 rounded-xl p-3"><div className="text-xs text-mute">Current milestone</div><div className="font-semibold">{be.current?.label ?? "Getting started"}</div></div><div className="bg-panel2 rounded-xl p-3 border border-lime/30"><div className="text-xs text-mute">Next milestone</div><div className="font-semibold">{be.next?.label}</div><div className="text-xs text-mute">{be.next?.detail}</div></div></div></Card>
        <Card><div className="font-bold mb-1">How your percentage is calculated</div><p className="text-xs text-mute mb-3">This isn't based on body weight alone. It combines goal-specific measures, each weighted as shown:</p>
          {be.components.map((c) => <div key={c.label} className="mb-3"><div className="flex justify-between text-sm"><span>{c.label} <span className="text-mute text-xs">× {Math.round((c.weight / be.components.reduce((a, x) => a + x.weight, 0)) * 100)}%</span></span><span>{Math.round(c.value * 100)}%</span></div><Bar value={c.value} max={1} /><div className="text-xs text-mute mt-0.5">{c.note}</div></div>)}</Card>
        <Card><div className="font-bold mb-2">Milestones</div>{be.ring.map((m) => <div key={m.id} className="flex items-center gap-3 py-1.5 text-sm">{m.done ? <CheckCircle2 size={18} className="text-lime" /> : <Circle size={18} className="text-mute" />}<span className={m.done ? "" : "text-mute"}>{m.label}</span><span className="ml-auto text-xs text-mute">{m.detail}</span></div>)}</Card>
        {recent.length > 0 && <Card><div className="font-bold mb-1">Recent achievements</div><div className="text-sm text-mute">{recent.map((r) => r.label).join(" · ")}. Consistency is what's driving this. Keep it going.</div></Card>}
      </div>
    </div>
  </>;
}
