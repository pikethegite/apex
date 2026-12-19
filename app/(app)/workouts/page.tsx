"use client";
import { askConfirm } from "@/components/Dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/lib/store";
import { PageTitle } from "@/components/Shell";
import { Button, Card, Chip, Badge } from "@/components/ui";
import { ExerciseDetail } from "@/components/ExerciseDetail";
import { EX_BY_ID, EXERCISES, MUSCLE_LABEL } from "@/lib/exercises";
import { FOCI, FOCUS_KEYS, buildProgram, canDo, availableEquip, classifyLevel, generateWorkout, uid, volumeWarnings, weeklyVolume } from "@/lib/engine";
import type { Split, Workout } from "@/lib/types";
import { Play, ArrowUp, ArrowDown, Trash2, Repeat, Plus, Save, Wand2, AlertTriangle, Info, History } from "lucide-react";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default function Workouts() {
  const s = useApp(); const p = s.profile!; const prog = s.program!; const router = useRouter();
  const [sel, setSel] = useState(0); const [detail, setDetail] = useState<{ id: string; replace?: string } | null>(null);
  const [focus, setFocus] = useState("chest"); const [mins, setMins] = useState(p.sessionMinutes); const [machines, setMachines] = useState(false); const [pure, setPure] = useState(false);
  const [quick, setQuick] = useState<Workout | null>(null); const [adding, setAdding] = useState(false); const [q, setQ] = useState("");
  const [tab, setTab] = useState<"plan" | "generate" | "saved" | "history">("plan");
  const level = classifyLevel(p);
  const day = prog.days[sel];
  const upd = (w: Workout) => s.set({ program: { ...prog, days: prog.days.map((d, i) => (i === sel ? w : d)) } });
  const editEx = (i: number, patch: Partial<Workout["exercises"][number]>) => upd({ ...day, exercises: day.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  const move = (i: number, d: number) => { const ex = [...day.exercises]; const [x] = ex.splice(i, 1); ex.splice(i + d, 0, x); upd({ ...day, exercises: ex }); };
  const warnings = volumeWarnings(day, level, prog);
  const vol = weeklyVolume(prog);
  const eq = availableEquip(p);

  return <>
    <PageTitle title="My Workouts" sub={`${prog.split.replace("_", "/").toUpperCase()} · ${prog.daysPerWeek} days/week`} right={<div className="flex gap-2 flex-wrap">{(["plan", "generate", "saved", "history"] as const).map((t) => <Chip key={t} active={tab === t} onClick={() => setTab(t)}>{t === "plan" ? "Programme" : t === "generate" ? "Quick generate" : t === "saved" ? "Saved" : "History"}</Chip>)}</div>} />

    {tab === "plan" && <div className="grid lg:grid-cols-[260px_1fr] gap-4">
      <div className="space-y-2">
        {prog.days.map((d, i) => <button key={d.id} onClick={() => setSel(i)} className={`w-full text-left card p-4 cursor-pointer ${sel === i ? "border-lime" : ""}`}><div className="text-xs text-mute">{DAYS[prog.schedule[i]]}</div><div className="font-bold">{d.name}</div><div className="text-xs text-mute">{d.exercises.length} exercises · ~{d.estMinutes} min</div></button>)}
        <Card className="p-4 space-y-3">
          <div className="text-sm font-semibold">Change split</div>
          <select value={prog.split} onChange={async (e) => { const v = e.target.value; if (await askConfirm("Rebuild your programme with this split? Your current edits will be replaced.")) s.set({ program: buildProgram({ ...p, split: v as Split }), profile: { ...p, split: v as Split } }); }}>
            {(["full_body", "upper_lower", "ppl", "bro", "strength", "hypertrophy"] as const).map((x) => <option key={x} value={x}>{x.replace("_", "/")}</option>)}</select>
          <Button variant="soft" size="sm" className="w-full" onClick={async () => { if (await askConfirm("Regenerate the programme from your profile?")) s.set({ program: buildProgram(p) }); }}><Wand2 size={14} />Regenerate</Button>
        </Card>
        <Card className="p-4"><div className="text-sm font-semibold mb-2">Weekly sets per muscle</div>{Object.entries(vol).filter(([m]) => m !== "cardio").sort((a, b) => b[1] - a[1]).map(([m, v]) => <div key={m} className="flex justify-between text-xs py-0.5"><span className="text-mute">{MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL]}</span><span className={v > 22 ? "text-warn" : v >= 8 ? "text-lime" : ""}>{Math.round(v)}</span></div>)}<div className="text-[10px] text-mute mt-2">Secondary muscles count as ½ set. Most people grow well with 10–20 sets.</div></Card>
      </div>

      <Card>
        <div className="flex justify-between items-start flex-wrap gap-3">
          <div><input className="!bg-transparent !border-0 !p-0 text-2xl font-black" value={day.name} onChange={(e) => upd({ ...day, name: e.target.value })} />
            <div className="text-sm text-mute">~{day.estMinutes} min · {day.muscles.map((m) => MUSCLE_LABEL[m]).join(", ")}</div></div>
          <div className="flex gap-2"><Button variant="soft" size="sm" onClick={() => { s.set({ customWorkouts: [...s.customWorkouts, { ...day, id: uid(), name: day.name + " (saved)" }] }); }}><Save size={14} />Save</Button><Link href={`/live?day=${sel}`}><Button><Play size={16} />Start</Button></Link></div>
        </div>
        {warnings.length > 0 && <div className="mt-4 space-y-1">{warnings.map((w) => <div key={w} className="text-sm text-warn flex gap-2"><AlertTriangle size={15} className="shrink-0 mt-0.5" />{w}</div>)}</div>}
        <div className="mt-5 space-y-2">{day.exercises.map((pe, i) => { const ex = EX_BY_ID[pe.exerciseId]; return <div key={pe.uid} className="bg-panel2 rounded-2xl p-3">
          <div className="flex items-center gap-2"><span className="text-mute text-xs w-5">{i + 1}</span><button className="font-semibold text-left flex-1 hover:text-lime" onClick={() => setDetail({ id: pe.exerciseId })}>{ex.name}</button>
            {!canDo(ex, eq) && <Badge tone="warn">equipment missing</Badge>}
            <button aria-label="up" disabled={i === 0} onClick={() => move(i, -1)} className="text-mute disabled:opacity-20 p-1"><ArrowUp size={16} /></button>
            <button aria-label="down" disabled={i === day.exercises.length - 1} onClick={() => move(i, 1)} className="text-mute disabled:opacity-20 p-1"><ArrowDown size={16} /></button>
            <button aria-label="replace" onClick={() => setDetail({ id: pe.exerciseId, replace: pe.uid })} className="text-mute hover:text-lime p-1"><Repeat size={16} /></button>
            <button aria-label="remove" onClick={() => upd({ ...day, exercises: day.exercises.filter((x) => x.uid !== pe.uid) })} className="text-mute hover:text-bad p-1"><Trash2 size={16} /></button></div>
          <div className="grid grid-cols-4 gap-2 mt-2 text-xs">{([["sets", "Sets"], ["repMin", "Min reps"], ["repMax", "Max reps"], ["restSec", "Rest (s)"]] as const).map(([k, l]) => <label key={k}><span className="text-mute">{l}</span><input type="number" className="!py-1.5" value={pe[k]} onChange={(e) => editEx(i, { [k]: Math.max(0, +e.target.value) })} /></label>)}</div>
        </div>; })}</div>
        {!adding ? <Button variant="soft" size="sm" className="mt-3" onClick={() => setAdding(true)}><Plus size={14} />Add exercise</Button> :
          <div className="mt-3 space-y-2"><input autoFocus placeholder="Search exercises you can do…" value={q} onChange={(e) => setQ(e.target.value)} /><div className="max-h-56 overflow-auto grid sm:grid-cols-2 gap-1.5">{EXERCISES.filter((e) => canDo(e, eq) && e.name.toLowerCase().includes(q.toLowerCase())).map((e) => <button key={e.id} className="text-left text-sm bg-panel2 rounded-lg px-3 py-2 hover:text-lime" onClick={() => { upd({ ...day, exercises: [...day.exercises, { uid: uid(), exerciseId: e.id, sets: 3, repMin: e.repRange[0], repMax: e.repRange[1], restSec: e.kind === "compound" ? 120 : 75, rir: 2 }] }); setAdding(false); setQ(""); }}>{e.name}</button>)}</div><Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button></div>}
        <div className="mt-5 text-xs text-mute space-y-1"><div className="flex gap-1 font-semibold text-ink"><Info size={14} />Why this workout</div>{day.reasoning.map((r) => <div key={r}>• {r}</div>)}</div>
      </Card>
    </div>}

    {tab === "generate" && <div className="grid lg:grid-cols-[320px_1fr] gap-4">
      <Card className="space-y-4">
        <div className="text-sm font-semibold">What do you want to train?</div>
        <div className="flex flex-wrap gap-2">{FOCUS_KEYS.map((k) => <Chip key={k} active={focus === k} onClick={() => setFocus(k)}>{FOCI[k].label}</Chip>)}</div>
        <div><div className="text-sm font-semibold mb-1">Time available: {mins} min</div><input type="range" min={20} max={120} step={5} value={mins} onChange={(e) => setMins(+e.target.value)} className="!p-0 !bg-transparent !border-0" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={machines} onChange={(e) => setMachines(e.target.checked)} />Machines only</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pure} onChange={(e) => setPure(e.target.checked)} />Pure machines only (no cables or Smith)</label>
        <Button className="w-full" onClick={() => setQuick(generateWorkout({ focus, minutes: mins, profile: p, machinesOnly: machines, pureMachines: pure }))}><Wand2 size={16} />Generate</Button>
      </Card>
      {quick ? <Card><div className="flex justify-between flex-wrap gap-2"><div><div className="text-2xl font-black">{quick.name}</div><div className="text-sm text-mute">~{quick.estMinutes} min</div></div>
        <div className="flex gap-2"><Button variant="soft" size="sm" onClick={() => s.set({ customWorkouts: [...s.customWorkouts, quick] })}><Save size={14} />Save</Button><Button onClick={() => { s.set({ activePlan: quick }); router.push("/live?custom=1"); }}><Play size={16} />Start</Button></div></div>
        <div className="mt-4 space-y-2">{quick.exercises.map((e) => <button key={e.uid} onClick={() => setDetail({ id: e.exerciseId })} className="w-full flex justify-between bg-panel2 rounded-xl px-3 py-2.5 text-sm"><span>{EX_BY_ID[e.exerciseId].name}</span><span className="text-mute">{e.sets} × {e.repMin}–{e.repMax} · {e.restSec}s</span></button>)}</div>
        <div className="mt-4 text-xs text-mute space-y-1">{quick.reasoning.map((r) => <div key={r}>• {r}</div>)}</div>
        {volumeWarnings(quick, level).map((w) => <div key={w} className="text-sm text-warn mt-2">{w}</div>)}</Card> : <Card className="grid place-items-center text-mute">Choose a focus and generate a workout.</Card>}
    </div>}

    {tab === "saved" && <div className="grid md:grid-cols-2 gap-3">{s.customWorkouts.length === 0 && <Card className="text-mute">No saved workouts yet. Save one from your programme or Quick generate.</Card>}
      {s.customWorkouts.map((w) => <Card key={w.id}><div className="flex justify-between"><div className="font-bold">{w.name}</div><button onClick={() => s.set({ customWorkouts: s.customWorkouts.filter((x) => x.id !== w.id) })} className="text-mute hover:text-bad"><Trash2 size={16} /></button></div><div className="text-xs text-mute mt-1">{w.exercises.map((e) => EX_BY_ID[e.exerciseId].name).join(" · ")}</div>
        <div className="flex gap-2 mt-3"><Button size="sm" onClick={() => { s.set({ activePlan: w }); router.push("/live?custom=1"); }}><Play size={14} />Start</Button><Button size="sm" variant="soft" onClick={() => { upd({ ...w, id: day.id }); setTab("plan"); }}>Use as {day.name}</Button></div></Card>)}
      {s.favourites.length > 0 && <Card className="md:col-span-2"><div className="font-semibold mb-2">Favourite exercises</div><div className="flex flex-wrap gap-2">{s.favourites.map((f) => <button key={f} onClick={() => setDetail({ id: f })} className="bg-panel2 rounded-lg px-3 py-1.5 text-sm">{EX_BY_ID[f]?.name}</button>)}</div></Card>}
    </div>}

    {tab === "history" && <div className="space-y-2">{s.sessions.filter((x) => x.finishedAt).length === 0 && <Card className="text-mute"><History className="mb-2" />No sessions logged yet.</Card>}
      {[...s.sessions].filter((x) => x.finishedAt).reverse().map((x) => <Card key={x.id} className="p-4"><div className="flex justify-between"><div className="font-bold">{x.workoutName}</div><div className="text-xs text-mute">{new Date(x.finishedAt!).toLocaleString()}</div></div>
        <div className="text-xs text-mute mt-2 space-y-0.5">{x.exercises.filter((e) => e.sets.some((z) => z.done)).map((e) => <div key={e.exerciseId}><span className="text-ink">{EX_BY_ID[e.exerciseId]?.name}:</span> {e.sets.filter((z) => z.done).map((z) => `${z.weight}kg×${z.reps}`).join(", ")}</div>)}</div></Card>)}</div>}

    {detail && <ExerciseDetail id={detail.id} onClose={() => setDetail(null)} onPick={detail.replace ? (nid) => { upd({ ...day, exercises: day.exercises.map((e) => (e.uid === detail.replace ? { ...e, exerciseId: nid } : e)) }); setDetail(null); } : undefined} />}
  </>;
}
