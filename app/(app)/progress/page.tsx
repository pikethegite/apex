"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar as RBar, ReferenceLine } from "recharts";
import { useApp, useTargets } from "@/lib/store";
import { PageTitle } from "@/components/Shell";
import { Button, Card, Chip, Stat, Badge, Bar } from "@/components/ui";
import { rollingAvg, weightSlope, exerciseTrend, weeklyReport, dailyTotals, milestones } from "@/lib/analysis";
import { EX_BY_ID } from "@/lib/exercises";
import { sessionVolume, uid } from "@/lib/engine";
import type { MeasureKey } from "@/lib/types";
import { Upload, Trash2, CheckCircle2, AlertTriangle, Eye, Info } from "lucide-react";

const ax = { stroke: "var(--color-mute)", fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = { contentStyle: { background: "var(--color-panel)", border: "1px solid var(--color-line)", borderRadius: 12, fontSize: 12 } };

export default function ProgressPage() { return <Suspense><Progress /></Suspense>; }
function Progress() {
  const q = useSearchParams();
  const [tab, setTab] = useState(q.get("tab") ?? "weight");
  return <>
    <PageTitle title="Progress" sub="Trends over single data points: we use 7-day averages and multi-week patterns" right={<div className="flex gap-2 flex-wrap">{([["weight", "Weight"], ["body", "Measurements"], ["photos", "Photos"], ["strength", "Strength"], ["habits", "Habits"], ["report", "Weekly report"]] as const).map(([k, l]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}</div>} />
    {tab === "weight" && <Weight />}{tab === "body" && <Body />}{tab === "photos" && <Photos />}{tab === "strength" && <Strength />}{tab === "habits" && <Habits />}{tab === "report" && <Report />}
  </>;
}

function Weight() {
  const s = useApp(); const p = s.profile!;
  const [kg, setKg] = useState<number | "">(""); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const data = rollingAvg(s.weights); const cur = data.at(-1)?.avg ?? p.weightKg;
  const slope = weightSlope(s.weights);
  const monthAgo = data.find((d) => new Date(d.date).getTime() >= Date.now() - 30 * 864e5);
  const pct = p.targetWeightKg ? Math.max(0, Math.min(1, (cur - p.weightKg) / (p.targetWeightKg - p.weightKg))) : 0;
  return <div className="grid lg:grid-cols-[1fr_320px] gap-4">
    <Card>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-5"><Stat label="Current (7d avg)" value={cur.toFixed(1)} sub="kg" /><Stat label="Starting" value={p.weightKg} sub="kg" /><Stat label="Target" value={p.targetWeightKg ?? "—"} sub="kg" /><Stat label="Change" value={`${cur - p.weightKg >= 0 ? "+" : ""}${(cur - p.weightKg).toFixed(1)}`} sub="kg" /><Stat label="Weekly trend" value={slope === null ? "—" : `${slope >= 0 ? "+" : ""}${slope.toFixed(2)}`} sub={slope === null ? "need 6+ weigh-ins" : "kg/week"} /></div>
      {p.targetWeightKg && <div className="mb-5"><div className="flex justify-between text-xs text-mute mb-1"><span>Progress to target</span><span>{Math.round(pct * 100)}%</span></div><Bar value={pct} max={1} /></div>}
      <div className="h-72"><ResponsiveContainer><LineChart data={data}><CartesianGrid stroke="var(--color-line)" vertical={false} /><XAxis dataKey="date" {...ax} tickFormatter={(d) => d.slice(5)} /><YAxis {...ax} domain={["dataMin - 1", "dataMax + 1"]} width={36} /><Tooltip {...tip} />
        {p.targetWeightKg && <ReferenceLine y={p.targetWeightKg} stroke="var(--color-lime)" strokeDasharray="4 4" />}
        <Line dataKey="kg" stroke="var(--color-mute)" dot={{ r: 2 }} strokeWidth={0} name="Daily" /><Line dataKey="avg" stroke="var(--color-lime)" strokeWidth={3} dot={false} name="7-day average" /></LineChart></ResponsiveContainer></div>
      <p className="text-xs text-mute mt-3"><Info size={12} className="inline" /> Daily weight normally moves 1–2 kg with water, salt, carbs and digestion. These swings are not fat or muscle change. The lime line (7-day average) shows your real trend.{monthAgo && ` Last 30 days: ${(cur - monthAgo.avg >= 0 ? "+" : "")}${(cur - monthAgo.avg).toFixed(1)} kg.`}</p>
    </Card>
    <Card className="space-y-3 h-fit"><div className="font-bold">Log weight</div><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /><input type="number" step="0.1" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value ? +e.target.value : "")} />
      <Button className="w-full" disabled={!kg || kg < 30 || kg > 300} onClick={() => { s.set({ weights: [...s.weights.filter((w) => w.date !== date), { date, kg: +kg }].sort((a, b) => a.date.localeCompare(b.date)) }); setKg(""); }}>Save</Button>
      <p className="text-xs text-mute">Best practice: weigh in the morning after using the bathroom, 3–7 times a week.</p>
      <div className="max-h-56 overflow-auto text-sm">{[...s.weights].reverse().map((w) => <div key={w.date} className="flex justify-between py-1 border-b border-line"><span className="text-mute">{w.date}</span><span>{w.kg} kg <button className="text-mute hover:text-bad ml-2" onClick={() => s.set({ weights: s.weights.filter((x) => x.date !== w.date) })}><Trash2 size={12} /></button></span></div>)}</div></Card>
  </div>;
}

function Body() {
  const s = useApp(); const p = s.profile!; const keys: MeasureKey[] = ["waist", "chest", "arm", "thigh", "hips"];
  const [v, setV] = useState<Partial<Record<MeasureKey, number>>>({}); const [k, setK] = useState<MeasureKey>("waist");
  const data = s.measures.filter((m) => m.values[k]).map((m) => ({ date: m.date, value: m.values[k] }));
  return <div className="grid lg:grid-cols-[1fr_320px] gap-4">
    <Card><div className="flex gap-2 mb-4 flex-wrap">{keys.map((x) => <Chip key={x} active={k === x} onClick={() => setK(x)}>{x}</Chip>)}</div>
      {data.length ? <div className="h-64"><ResponsiveContainer><LineChart data={data}><CartesianGrid stroke="var(--color-line)" vertical={false} /><XAxis dataKey="date" {...ax} tickFormatter={(d) => d.slice(5)} /><YAxis {...ax} domain={["dataMin - 2", "dataMax + 2"]} width={36} /><Tooltip {...tip} /><Line dataKey="value" stroke="var(--color-lime)" strokeWidth={3} /></LineChart></ResponsiveContainer></div> : <div className="text-mute py-16 text-center">No {k} measurements yet.</div>}
      <div className="grid grid-cols-5 gap-2 mt-4 text-center text-sm">{keys.map((x) => { const first = s.measures.find((m) => m.values[x])?.values[x] ?? p.measurements[x]; const last = [...s.measures].reverse().find((m) => m.values[x])?.values[x]; return <div key={x} className="bg-panel2 rounded-xl p-2"><div className="text-xs text-mute capitalize">{x}</div><div className="font-bold">{last ?? "—"}</div>{first && last && <div className={`text-xs ${last - first < 0 ? "text-lime" : "text-mute"}`}>{last - first >= 0 ? "+" : ""}{(last - first).toFixed(1)}</div>}</div>; })}</div>
      <p className="text-xs text-mute mt-3">Waist down while weight is stable usually means recomposition is working. Measure at the same spot and time each time.</p></Card>
    <Card className="space-y-2 h-fit"><div className="font-bold">Record measurements (cm)</div>{keys.map((x) => <label key={x} className="flex items-center gap-2 text-sm"><span className="w-14 capitalize text-mute">{x}</span><input type="number" step="0.1" value={v[x] ?? ""} onChange={(e) => setV({ ...v, [x]: e.target.value ? +e.target.value : undefined })} /></label>)}
      <Button className="w-full" disabled={!Object.values(v).some(Boolean)} onClick={() => { s.set({ measures: [...s.measures, { date: new Date().toISOString().slice(0, 10), values: v }] }); setV({}); }}>Save</Button></Card>
  </div>;
}

function Photos() {
  const s = useApp(); const [a, setA] = useState<string | null>(null); const [b, setB] = useState<string | null>(null);
  const add = (f?: File) => { if (!f) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); const sc = Math.min(1, 900 / img.height); c.width = img.width * sc; c.height = img.height * sc; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); s.set({ photos: [...s.photos, { id: uid(), date: new Date().toISOString().slice(0, 10), dataUrl: c.toDataURL("image/jpeg", 0.75) }] }); }; img.src = r.result as string; }; r.readAsDataURL(f); };
  const pa = s.photos.find((x) => x.id === a), pb = s.photos.find((x) => x.id === b);
  return <div className="space-y-4">
    <Card className="flex items-center gap-3 flex-wrap"><label className="flex items-center gap-2 cursor-pointer"><Upload className="text-lime" /><span className="font-semibold">Add progress photo</span><input type="file" accept="image/*" className="hidden" onChange={(e) => add(e.target.files?.[0])} /></label><span className="text-xs text-mute">Private: stored only on this device, never uploaded. Same lighting, pose and time of day makes comparison fairer.</span></Card>
    {pa && pb && <Card><div className="font-bold mb-3 flex items-center gap-2"><Eye size={16} />Compare</div><div className="grid grid-cols-2 gap-3">{[pa, pb].map((x) => <div key={x.id}><img src={x.dataUrl} alt="" className="rounded-xl w-full max-h-[60vh] object-contain bg-panel2" /><div className="text-center text-sm text-mute mt-1">{x.date}</div></div>)}</div></Card>}
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">{s.photos.map((x) => <div key={x.id} className={`card p-2 ${a === x.id || b === x.id ? "border-lime" : ""}`}><img src={x.dataUrl} alt="" className="rounded-lg aspect-[3/4] object-cover w-full" /><div className="flex justify-between items-center mt-1 text-xs"><span className="text-mute">{x.date}</span><span className="flex gap-1"><button className="text-lime" onClick={() => (a && !b ? setB(x.id) : (setA(x.id), setB(null)))}>compare</button><button className="text-mute hover:text-bad" onClick={() => s.set({ photos: s.photos.filter((y) => y.id !== x.id) })}><Trash2 size={12} /></button></span></div></div>)}</div>
    {!s.photos.length && <Card className="text-mute text-center">Your photo timeline will appear here.</Card>}
  </div>;
}

function Strength() {
  const s = useApp(); const fin = s.sessions.filter((x) => x.finishedAt);
  const ids = [...new Set(fin.flatMap((x) => x.exercises.filter((e) => e.sets.some((z) => z.done && z.weight > 0)).map((e) => e.exerciseId)))];
  const [ex, setEx] = useState(ids[0] ?? "");
  const tr = exerciseTrend(s.sessions, ex);
  const vol = fin.slice(-12).map((x) => ({ date: x.finishedAt!.slice(5, 10), volume: Math.round(sessionVolume(x)) }));
  const ms = milestones(s.profile!, s.sessions, s.weights, s.food, s.measures, useTargets()!);
  if (!ids.length) return <Card className="text-mute text-center py-12">Complete a workout in the live tracker to see strength trends.</Card>;
  return <div className="grid lg:grid-cols-2 gap-4">
    <Card><div className="flex justify-between items-center mb-3"><div className="font-bold">Estimated 1RM</div><select className="!w-auto" value={ex} onChange={(e) => setEx(e.target.value)}>{ids.map((i) => <option key={i} value={i}>{EX_BY_ID[i]?.name}</option>)}</select></div>
      <div className="h-64"><ResponsiveContainer><LineChart data={tr}><CartesianGrid stroke="var(--color-line)" vertical={false} /><XAxis dataKey="date" {...ax} tickFormatter={(d) => d.slice(5)} /><YAxis {...ax} width={36} /><Tooltip {...tip} /><Line dataKey="e1rm" stroke="var(--color-lime)" strokeWidth={3} name="e1RM (kg)" /></LineChart></ResponsiveContainer></div><p className="text-xs text-mute">e1RM (Epley formula) lets sets with different reps be compared.</p></Card>
    <Card><div className="font-bold mb-3">Session volume (kg)</div><div className="h-64"><ResponsiveContainer><BarChart data={vol}><CartesianGrid stroke="var(--color-line)" vertical={false} /><XAxis dataKey="date" {...ax} /><YAxis {...ax} width={44} /><Tooltip {...tip} /><RBar dataKey="volume" fill="var(--color-lime)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
    <Card className="lg:col-span-2"><div className="font-bold mb-3">Milestones</div><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{ms.filter((m) => m.id !== "goal").map((m) => <div key={m.id} className="bg-panel2 rounded-xl p-3 text-sm"><div className="flex justify-between"><span className="font-semibold">{m.label}</span>{m.done && <CheckCircle2 size={16} className="text-lime" />}</div><div className="text-xs text-mute mb-2">{m.detail}</div><Bar value={m.progress} max={1} /></div>)}</div></Card>
  </div>;
}

function Habits() {
  const s = useApp(); const dk = new Date().toISOString().slice(0, 10);
  const h = s.habits.find((x) => x.date === dk) ?? { date: dk };
  const up = (patch: object) => s.set({ habits: [...s.habits.filter((x) => x.date !== dk), { ...h, ...patch }] });
  const last14 = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10); const x = s.habits.find((y) => y.date === d); return { date: d.slice(5), sleep: x?.sleep ?? null, steps: x?.steps ? x.steps / 1000 : null, water: x?.waterL ?? null, trained: s.sessions.some((z) => z.finishedAt?.slice(0, 10) === d) ? 1 : 0 }; });
  return <div className="grid lg:grid-cols-[320px_1fr] gap-4">
    <Card className="space-y-3 h-fit"><div className="font-bold">Today's check-in</div>
      {([["sleep", "Sleep (h)", 0.5], ["waterL", "Water (L)", 0.25], ["steps", "Steps", 500]] as const).map(([k, l, st]) => <label key={k} className="block text-sm"><span className="text-mute">{l}</span><input type="number" step={st} value={(h as unknown as Record<string, number | undefined>)[k] ?? ""} onChange={(e) => up({ [k]: e.target.value ? +e.target.value : undefined })} /></label>)}
      {([["energy", "Energy"], ["soreness", "Soreness"]] as const).map(([k, l]) => <div key={k}><div className="text-sm text-mute mb-1">{l} (1–5)</div><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => up({ [k]: n })} className={`flex-1 py-1.5 rounded-lg text-sm ${h[k] === n ? "bg-lime text-black font-bold" : "bg-panel2"}`}>{n}</button>)}</div></div>)}
      <p className="text-xs text-mute">Sleep and soreness feed into recovery checks in your weekly report.</p></Card>
    <Card><div className="font-bold mb-3">Last 14 days</div><div className="h-64"><ResponsiveContainer><LineChart data={last14}><CartesianGrid stroke="var(--color-line)" vertical={false} /><XAxis dataKey="date" {...ax} /><YAxis {...ax} width={30} /><Tooltip {...tip} /><ReferenceLine y={7} stroke="var(--color-lime)" strokeDasharray="3 3" /><Line dataKey="sleep" stroke="var(--color-info)" strokeWidth={2} connectNulls name="Sleep h" /><Line dataKey="steps" stroke="var(--color-lime)" strokeWidth={2} connectNulls name="Steps (k)" /><Line dataKey="water" stroke="var(--color-warn)" strokeWidth={2} connectNulls name="Water L" /></LineChart></ResponsiveContainer></div>
      <div className="grid grid-cols-14 gap-1 mt-3" style={{ gridTemplateColumns: "repeat(14, minmax(0,1fr))" }}>{last14.map((d) => <div key={d.date} title={d.date} className={`h-6 rounded ${d.trained ? "bg-lime" : "bg-panel2"}`} />)}</div><div className="text-xs text-mute mt-1">Training days</div></Card>
  </div>;
}

function Report() {
  const s = useApp(); const t = useTargets()!; const p = s.profile!;
  const r = useMemo(() => weeklyReport(p, t, s.program, s.sessions, s.food, s.weights, s.habits), [p, t, s.program, s.sessions, s.food, s.weights, s.habits]);
  const loggedDays = new Set(s.food.filter((f) => new Date(f.date).getTime() >= Date.now() - 7 * 864e5).map((f) => f.date)).size;
  const avgProt = loggedDays ? Math.round([...new Set(s.food.map((f) => f.date))].slice(-7).reduce((a, d) => a + dailyTotals(s.food, d).protein, 0) / Math.min(7, loggedDays)) : 0;
  const tone = { good: "lime", watch: "warn", action: "bad", info: "info" } as const;
  return <div className="space-y-4">
    <Card><div className="flex justify-between flex-wrap gap-3"><div><div className="text-xs text-mute uppercase tracking-wider">Weekly coaching report · week from {r.weekStart}</div><div className="text-2xl font-black mt-1">{r.summary}</div></div>
      <Button variant="soft" onClick={() => s.set({ reports: [...s.reports, r] })}>Save to history</Button></div>
      <div className="grid grid-cols-3 gap-4 mt-4 text-sm"><Stat label="Sessions (7d)" value={s.sessions.filter((x) => x.finishedAt && new Date(x.finishedAt).getTime() > Date.now() - 7 * 864e5).length} sub={`of ${s.program?.daysPerWeek}`} /><Stat label="Days food logged" value={loggedDays} sub="of 7" /><Stat label="Avg protein" value={avgProt ? `${avgProt} g` : "—"} sub={`target ${t.protein} g`} /></div>
      <p className="text-xs text-mute mt-3">Generated by Apex's rule-based analysis engine from your logged data, using rolling averages and multi-week trends so one bad workout or weigh-in doesn't change your plan.</p></Card>
    {r.findings.map((f) => <Card key={f.area} className="p-4"><div className="flex items-center gap-2"><Badge tone={tone[f.status]}>{f.status}</Badge><span className="font-bold">{f.area}</span></div><div className="text-sm mt-1">{f.text}</div>{f.recommendation && <div className="text-sm text-mute mt-1">→ {f.recommendation}</div>}</Card>)}
    {r.kcalAdjust !== 0 && <Card className="border-warn/40"><div className="flex gap-2 items-start"><AlertTriangle className="text-warn shrink-0" /><div><div className="font-bold">Suggested calorie adjustment: {r.kcalAdjust > 0 ? "+" : ""}{r.kcalAdjust} kcal/day</div><div className="text-sm text-mute">Based on a 3-week weight trend with consistent logging. New target: {t.kcal + r.kcalAdjust} kcal.</div>
      <div className="flex gap-2 mt-3"><Button size="sm" onClick={() => s.set({ kcalAdjust: s.kcalAdjust + r.kcalAdjust })}>Apply</Button><Button size="sm" variant="ghost">Not now</Button></div></div></div></Card>}
    {s.kcalAdjust !== 0 && <div className="text-xs text-mute">Total applied adjustment: {s.kcalAdjust > 0 ? "+" : ""}{s.kcalAdjust} kcal. <button className="text-lime" onClick={() => s.set({ kcalAdjust: 0 })}>Reset</button></div>}
    {s.reports.length > 0 && <Card><div className="font-bold mb-2">Report history</div>{[...s.reports].reverse().map((x) => <div key={x.generatedAt} className="text-sm py-1 border-b border-line"><span className="text-mute">{x.generatedAt.slice(0, 10)}</span> — {x.summary}</div>)}</Card>}
  </div>;
}
