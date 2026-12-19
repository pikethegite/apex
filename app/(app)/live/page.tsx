"use client";
import { askConfirm } from "@/components/Dialog";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/lib/store";
import { Button, Card, Badge } from "@/components/ui";
import { ExerciseDetail } from "@/components/ExerciseDetail";
import { EX_BY_ID } from "@/lib/exercises";
import { bestE1rm, compareSession, e1rm, lastPerformance, sessionVolume, suggestNext, uid } from "@/lib/engine";
import type { Session, Workout } from "@/lib/types";
import { Check, Plus, Timer, Info, X, Trophy, Minus } from "lucide-react";

export default function LivePage() { return <Suspense><Live /></Suspense>; }

function Live() {
  const s = useApp(); const router = useRouter(); const q = useSearchParams();
  const plan: Workout | null = useMemo(() => {
    if (s.active && s.activePlan) return s.activePlan;
    if (q.get("custom") && s.activePlan) return s.activePlan;
    const d = q.get("day"); return d !== null && s.program ? s.program.days[+d] ?? null : null;
  }, [s.active, s.activePlan, s.program, q]);
  const [now, setNow] = useState(Date.now()); const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [detail, setDetail] = useState<string | null>(null); const [summary, setSummary] = useState<{ lines: string[]; session: Session } | null>(null); const [feeling, setFeeling] = useState(3);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  useEffect(() => { if (rest && now >= rest.end) { setRest(null); try { navigator.vibrate?.([200, 100, 200]); } catch { } } }, [now, rest]);

  const start = () => {
    if (!plan) return;
    const sess: Session = { id: uid(), workoutName: plan.name, startedAt: new Date().toISOString(), exercises: plan.exercises.map((pe) => {
      const sug = suggestNext(s.sessions, pe, s.profile!);
      return { exerciseId: pe.exerciseId, target: { repMin: pe.repMin, repMax: pe.repMax }, sets: Array.from({ length: pe.sets }, () => ({ weight: sug.weight ?? 0, reps: 0, done: false })) };
    }) };
    s.set({ active: sess, activePlan: plan });
  };
  const a = s.active;
  const updSet = (ei: number, si: number, patch: Partial<Session["exercises"][0]["sets"][0]>) => {
    if (!a) return;
    s.set({ active: { ...a, exercises: a.exercises.map((e, i) => i !== ei ? e : { ...e, sets: e.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) }) } });
  };
  const completeSet = (ei: number, si: number) => {
    const st = a!.exercises[ei].sets[si];
    const reps = st.reps || a!.exercises[ei].target?.repMax || 8;
    updSet(ei, si, { done: !st.done, reps });
    if (!st.done) { const pe = s.activePlan?.exercises[ei]; const sec = pe?.restSec ?? 90; setRest({ end: Date.now() + sec * 1000, total: sec }); }
  };
  const finish = () => {
    if (!a) return;
    const done: Session = { ...a, finishedAt: new Date().toISOString(), feeling };
    const lines = compareSession(done, s.sessions);
    s.set({ sessions: [...s.sessions, done], active: null, activePlan: null });
    setSummary({ lines, session: done });
  };
  const discard = async () => { if (await askConfirm("Discard this workout? Nothing will be saved.")) { s.set({ active: null, activePlan: null }); router.push("/workouts"); } };

  if (summary) return <div className="max-w-xl mx-auto space-y-4">
    <Card className="text-center"><Trophy className="mx-auto text-lime" size={40} /><h1 className="text-3xl font-black mt-2">Workout saved</h1>
      <div className="grid grid-cols-3 gap-3 mt-5"><Mini l="Duration" v={fmt((new Date(summary.session.finishedAt!).getTime() - new Date(summary.session.startedAt).getTime()) / 1000)} /><Mini l="Volume" v={`${Math.round(sessionVolume(summary.session))} kg`} /><Mini l="Sets" v={summary.session.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0)} /></div></Card>
    <Card><div className="font-semibold mb-2">Compared with your previous sessions</div>{summary.lines.length ? summary.lines.map((l) => <div key={l} className="text-sm py-1 border-b border-line last:border-0">{l}</div>) : <div className="text-mute text-sm">No completed sets to compare.</div>}
      <p className="text-xs text-mute mt-3">Next time, Apex suggests loads using double progression. It only adds weight once you hit the top of the rep range on every set, and never when sets went to failure.</p></Card>
    <Button className="w-full" onClick={() => router.push("/dashboard")}>Done</Button></div>;

  if (!a) {
    if (!plan) return <Card className="text-mute">No workout selected. <Link className="text-lime" href="/workouts">Choose one →</Link></Card>;
    return <div className="max-w-xl mx-auto"><Card>
      <div className="text-xs uppercase tracking-wider text-mute">Ready</div><h1 className="text-3xl font-black">{plan.name}</h1><div className="text-mute text-sm">{plan.exercises.length} exercises · ~{plan.estMinutes} min</div>
      <div className="mt-4 space-y-2">{plan.exercises.map((pe) => { const sug = suggestNext(s.sessions, pe, s.profile!); return <div key={pe.uid} className="bg-panel2 rounded-xl p-3 text-sm"><div className="flex justify-between"><span className="font-semibold">{EX_BY_ID[pe.exerciseId].name}</span><span className="text-mute">{pe.sets}×{sug.reps}{sug.weight ? ` @ ${sug.weight} kg` : ""}</span></div><div className="text-xs text-mute mt-1">{sug.message}</div></div>; })}</div>
      <Button size="lg" className="w-full mt-5" onClick={start}>Start workout</Button></Card></div>;
  }

  const elapsed = (now - new Date(a.startedAt).getTime()) / 1000;
  const vol = sessionVolume(a);
  return <div className="max-w-2xl mx-auto pb-28">
    <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-bg/90 backdrop-blur border-b border-line flex items-center gap-3">
      <div className="flex-1"><div className="font-black">{a.workoutName}</div><div className="text-xs text-mute">{fmt(elapsed)} · {Math.round(vol)} kg volume</div></div>
      <Button variant="ghost" size="sm" onClick={discard}><X size={16} /></Button><Button size="sm" onClick={finish}>Finish</Button>
    </div>
    <div className="space-y-4 mt-4">{a.exercises.map((el, ei) => {
      const ex = EX_BY_ID[el.exerciseId]; const prev = lastPerformance(s.sessions, el.exerciseId); const best = bestE1rm(s.sessions, el.exerciseId);
      const pe = s.activePlan?.exercises[ei]; const sug = pe ? suggestNext(s.sessions, pe, s.profile!) : null; const cardio = ex.kind === "cardio";
      const allDone = el.sets.every((x) => x.done);
      return <Card key={ei} className={allDone ? "border-lime/40" : ""}>
        <div className="flex justify-between items-start"><div><button onClick={() => setDetail(ex.id)} className="font-black text-lg uppercase tracking-tight flex items-center gap-1.5 text-left">{ex.name}<Info size={14} className="text-mute" /></button>
          <div className="text-xs text-mute">Target {el.target?.repMin}–{el.target?.repMax} {cardio ? "min" : "reps"} · rest {pe?.restSec ?? 90}s{best ? ` · best e1RM ${best.toFixed(1)} kg` : ""}</div></div>{allDone && <Badge tone="lime"><Check size={12} />Done</Badge>}</div>
        {prev && <div className="text-xs text-mute mt-1">Last time: {prev.log.sets.filter((x) => x.done).map((x) => `${x.weight}×${x.reps}`).join(", ")}</div>}
        {sug && <div className="text-xs text-info mt-1">{sug.message}</div>}
        <div className="grid grid-cols-[28px_1fr_1fr_52px_44px] gap-2 mt-3 text-[11px] text-mute px-1"><span>SET</span><span>{cardio ? "LEVEL" : "KG"}</span><span>{cardio ? "MIN" : "REPS"}</span><span>RIR</span><span /></div>
        {el.sets.map((st, si) => { const pr = !st.done ? false : best > 0 && e1rm(st.weight, st.reps) > best + 0.5;
          return <div key={si} className={`grid grid-cols-[28px_1fr_1fr_52px_44px] gap-2 items-center mt-1.5 rounded-xl ${st.done ? "bg-lime/10" : ""}`}>
            <span className="text-center font-bold text-sm">{si + 1}{pr && <Trophy size={10} className="inline text-lime" />}</span>
            <Num value={st.weight} step={cardio ? 1 : 2.5} onChange={(v) => updSet(ei, si, { weight: v })} />
            <Num value={st.reps} step={1} placeholder={String(el.target?.repMax ?? "")} onChange={(v) => updSet(ei, si, { reps: v })} />
            <select className="!px-1 !py-2 text-sm" value={st.rir ?? ""} onChange={(e) => updSet(ei, si, { rir: e.target.value === "" ? undefined : +e.target.value })}><option value="">–</option>{[0, 1, 2, 3, 4].map((r) => <option key={r}>{r}</option>)}</select>
            <button aria-label="complete set" onClick={() => completeSet(ei, si)} className={`h-11 rounded-xl grid place-items-center ${st.done ? "bg-lime text-black" : "bg-panel2 border border-line"}`}><Check size={20} /></button>
          </div>; })}
        <div className="flex gap-2 mt-3">
          <Button variant="ghost" size="sm" onClick={() => s.set({ active: { ...a, exercises: a.exercises.map((e, i) => i !== ei ? e : { ...e, sets: [...e.sets, { ...e.sets.at(-1)!, done: false, reps: 0 }] }) } })}><Plus size={14} />Add set</Button>
          {el.sets.length > 1 && <Button variant="ghost" size="sm" onClick={() => s.set({ active: { ...a, exercises: a.exercises.map((e, i) => i !== ei ? e : { ...e, sets: e.sets.slice(0, -1) }) } })}><Minus size={14} />Remove</Button>}
          <input className="!py-1.5 text-xs flex-1" placeholder="Notes" value={el.sets[0].note ?? ""} onChange={(e) => updSet(ei, 0, { note: e.target.value })} />
        </div>
      </Card>; })}
      <Card><div className="text-sm font-semibold mb-2">How did this session feel?</div><div className="flex gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setFeeling(n)} className={`flex-1 py-2 rounded-xl ${feeling === n ? "bg-lime text-black font-bold" : "bg-panel2"}`}>{["😫", "😕", "🙂", "💪", "🔥"][n - 1]}</button>)}</div><p className="text-xs text-mute mt-2">Used with sleep and soreness to judge your recovery.</p>
        <Button size="lg" className="w-full mt-4" onClick={finish}>Finish workout</Button></Card>
    </div>
    {rest && <div className="fixed bottom-20 md:bottom-6 inset-x-4 md:left-auto md:right-6 md:w-80 z-40 card p-4 flex items-center gap-4 border-lime/50">
      <Timer className="text-lime" /><div className="flex-1"><div className="text-xs text-mute">Rest</div><div className="text-2xl font-black tabular-nums">{fmt(Math.max(0, (rest.end - now) / 1000))}</div><div className="h-1 bg-panel2 rounded mt-1"><div className="h-1 bg-lime rounded" style={{ width: `${(1 - (rest.end - now) / (rest.total * 1000)) * 100}%` }} /></div></div>
      <Button size="sm" variant="soft" onClick={() => setRest({ ...rest, end: rest.end + 30000, total: rest.total + 30 })}>+30s</Button><Button size="sm" variant="ghost" onClick={() => setRest(null)}>Skip</Button></div>}
    {detail && <ExerciseDetail id={detail} onClose={() => setDetail(null)} />}
  </div>;
}
function Num({ value, onChange, step, placeholder }: { value: number; onChange: (v: number) => void; step: number; placeholder?: string }) {
  return <input type="number" inputMode="decimal" step={step} placeholder={placeholder} className="!py-2.5 text-center text-base font-semibold" value={value || ""} onChange={(e) => onChange(+e.target.value)} />;
}
function Mini({ l, v }: { l: string; v: React.ReactNode }) { return <div><div className="text-xs text-mute">{l}</div><div className="text-xl font-black">{v}</div></div>; }
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
