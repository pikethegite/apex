"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useApp, useTargets } from "@/lib/store";
import { PageTitle } from "@/components/Shell";
import { Button, Card, Badge, Stat } from "@/components/ui";
import { dailyTotals, rollingAvg } from "@/lib/analysis";
import { e1rm, sessionVolume } from "@/lib/engine";
import { EX_BY_ID } from "@/lib/exercises";
import { ChevronLeft, ChevronRight, Dumbbell, Scale, Trophy, Apple, Moon, Camera } from "lucide-react";

const k = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function CalendarPage() {
  const s = useApp(); const t = useTargets()!; const p = s.profile!;
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [sel, setSel] = useState(k(new Date()));
  const start = new Date(p.createdAt);

  // Index everything by local day key
  const idx = useMemo(() => {
    const m: Record<string, { sessions: typeof s.sessions; weight?: number; prs: string[]; kcal: number; protein: number; photo: boolean }> = {};
    const get = (d: string) => (m[d] ??= { sessions: [], prs: [], kcal: 0, protein: 0, photo: false });
    const best: Record<string, number> = {};
    for (const x of [...s.sessions].filter((z) => z.finishedAt).sort((a, b) => a.finishedAt!.localeCompare(b.finishedAt!))) {
      const d = k(new Date(x.finishedAt!)); get(d).sessions.push(x);
      const sb: Record<string, number> = {};
      for (const el of x.exercises) for (const st of el.sets) if (st.done && st.weight > 0) sb[el.exerciseId] = Math.max(sb[el.exerciseId] ?? 0, e1rm(st.weight, st.reps));
      for (const [id, v] of Object.entries(sb)) { if (best[id] && v > best[id] + 0.5 && !get(d).prs.includes(id)) get(d).prs.push(id); best[id] = Math.max(best[id] ?? 0, v); }
    }
    for (const w of s.weights) get(w.date).weight = w.kg;
    for (const d of new Set(s.food.map((f) => f.date))) { const tt = dailyTotals(s.food, d); get(d).kcal = tt.kcal; get(d).protein = tt.protein; }
    for (const ph of s.photos) get(ph.date).photo = true;
    return m;
  }, [s.sessions, s.weights, s.food, s.photos]);

  const first = new Date(cursor); const offset = first.getDay();
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => { const d = new Date(cursor.getFullYear(), cursor.getMonth(), i - offset + 1); return d; });
  const today = k(new Date());
  const monthSessions = Object.entries(idx).filter(([d, v]) => d.startsWith(k(cursor).slice(0, 7)) && v.sessions.length).length;
  const monthPRs = Object.entries(idx).filter(([d]) => d.startsWith(k(cursor).slice(0, 7))).reduce((a, [, v]) => a + v.prs.length, 0);
  const plannedInMonth = cells.filter((d) => d.getMonth() === cursor.getMonth() && s.program?.schedule.includes(d.getDay()) && d >= start && k(d) <= today).length;
  const ra = rollingAvg(s.weights); const monthW = ra.filter((x) => x.date.startsWith(k(cursor).slice(0, 7)));
  const streak = (() => { let n = 0; const d = new Date(); for (let w = 0; w < 52; w++) { const ws = new Date(d); ws.setDate(d.getDate() - d.getDay() - w * 7); const any = Array.from({ length: 7 }, (_, i) => { const x = new Date(ws); x.setDate(ws.getDate() + i); return idx[k(x)]?.sessions.length; }).some(Boolean); if (any) n++; else if (w > 0) break; } return n; })();
  const day = idx[sel];
  const selDate = new Date(sel + "T12:00:00");
  const planned = s.program && s.program.schedule.includes(selDate.getDay()) ? s.program.days[s.program.schedule.indexOf(selDate.getDay())] : null;

  return <>
    <PageTitle title="Calendar" sub="Your training history, planned sessions, weigh-ins and progress, saved on this device" />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
      <Card className="p-4"><Stat label="Gym days this month" value={monthSessions} sub={plannedInMonth ? `${Math.round((monthSessions / plannedInMonth) * 100)}% of planned so far` : undefined} /></Card>
      <Card className="p-4"><Stat label="Weekly streak" value={`${streak} wk`} sub="weeks with ≥1 session" /></Card>
      <Card className="p-4"><Stat label="PRs this month" value={monthPRs} /></Card>
      <Card className="p-4"><Stat label="Weight this month" value={monthW.length >= 2 ? `${(monthW.at(-1)!.avg - monthW[0].avg >= 0 ? "+" : "")}${(monthW.at(-1)!.avg - monthW[0].avg).toFixed(1)} kg` : "—"} sub="7-day average change" /></Card>
    </div>
    <div className="grid lg:grid-cols-[1fr_340px] gap-4">
      <Card>
        <div className="flex items-center justify-between mb-4"><Button variant="ghost" size="sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft /></Button>
          <div className="font-black text-lg">{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div>
          <Button variant="ghost" size="sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight /></Button></div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-mute mb-1">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1.5">{cells.map((d) => {
          const key = k(d); const v = idx[key]; const inMonth = d.getMonth() === cursor.getMonth();
          const trained = !!v?.sessions.length; const plan = s.program?.schedule.includes(d.getDay()) && d >= new Date(start.toDateString());
          const missed = plan && !trained && key < today; const future = key > today;
          return <button key={key} onClick={() => setSel(key)} className={`aspect-square md:aspect-[1.1] rounded-xl p-1.5 text-left flex flex-col transition border ${sel === key ? "border-lime" : "border-transparent"} ${!inMonth ? "opacity-30" : ""} ${trained ? "bg-lime/90 text-black" : "bg-panel2"} ${key === today ? "ring-2 ring-ink/40" : ""}`}>
            <span className={`text-xs font-bold ${trained ? "" : "text-mute"}`}>{d.getDate()}</span>
            <span className="mt-auto flex flex-wrap gap-0.5 items-center">
              {trained && <Dumbbell size={11} />}{v?.prs.length ? <Trophy size={11} className={trained ? "" : "text-lime"} /> : null}
              {v?.weight && <Scale size={11} className={trained ? "" : "text-info"} />}{v?.kcal ? <Apple size={11} className={trained ? "" : v.protein >= t.protein * 0.9 ? "text-lime" : "text-mute"} /> : null}{v?.photo && <Camera size={11} />}
              {!trained && plan && future && <span className="w-1.5 h-1.5 rounded-full border border-lime" />}
              {missed && <span className="w-1.5 h-1.5 rounded-full bg-warn" />}
            </span></button>;
        })}</div>
        <div className="flex flex-wrap gap-3 text-[11px] text-mute mt-4"><span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-lime" />Trained</span><span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border border-lime" />Planned</span><span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-warn" />Missed</span><span className="flex items-center gap-1"><Trophy size={11} />PR</span><span className="flex items-center gap-1"><Scale size={11} />Weigh-in</span><span className="flex items-center gap-1"><Apple size={11} />Food logged</span><span className="flex items-center gap-1"><Camera size={11} />Photo</span></div>
      </Card>

      <Card className="h-fit space-y-4">
        <div><div className="text-xs text-mute uppercase tracking-wider">{selDate.toLocaleDateString(undefined, { weekday: "long" })}</div><div className="text-xl font-black">{selDate.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</div></div>
        {day?.sessions.length ? day.sessions.map((x) => <div key={x.id} className="bg-panel2 rounded-xl p-3 text-sm"><div className="flex justify-between font-semibold"><span className="flex items-center gap-2"><Dumbbell size={14} className="text-lime" />{x.workoutName}</span><span className="text-xs text-mute">{Math.round((new Date(x.finishedAt!).getTime() - new Date(x.startedAt).getTime()) / 60000)} min</span></div>
          <div className="text-xs text-mute mt-1">{Math.round(sessionVolume(x))} kg volume · {x.exercises.reduce((n, e) => n + e.sets.filter((z) => z.done).length, 0)} sets</div>
          <div className="mt-2 space-y-0.5 text-xs">{x.exercises.filter((e) => e.sets.some((z) => z.done)).map((e) => <div key={e.exerciseId}><span className="text-ink">{EX_BY_ID[e.exerciseId]?.name}</span> <span className="text-mute">{e.sets.filter((z) => z.done).map((z) => `${z.weight}×${z.reps}`).join(", ")}</span></div>)}</div></div>)
          : planned && sel >= today ? <div className="bg-panel2 rounded-xl p-3 text-sm"><div className="text-xs text-mute">Planned</div><div className="font-semibold">{planned.name}</div><div className="text-xs text-mute">{planned.exercises.length} exercises · ~{planned.estMinutes} min</div>{sel === today && <Link href={`/live?day=${s.program!.days.indexOf(planned)}`}><Button size="sm" className="mt-2">Start</Button></Link>}</div>
          : planned ? <div className="text-sm text-warn">Planned {planned.name}: not logged.</div> : <div className="text-sm text-mute flex items-center gap-2"><Moon size={14} />Rest day</div>}
        {day?.prs.length ? <div className="text-sm"><Badge tone="lime"><Trophy size={12} />PR</Badge> {day.prs.map((x) => EX_BY_ID[x]?.name).join(", ")}</div> : null}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-panel2 rounded-xl p-3"><div className="text-xs text-mute">Weigh-in</div><div className="font-bold">{day?.weight ? `${day.weight} kg` : "—"}</div>{ra.find((x) => x.date === sel) && <div className="text-xs text-mute">7d avg {ra.find((x) => x.date === sel)!.avg} kg</div>}</div>
          <div className="bg-panel2 rounded-xl p-3"><div className="text-xs text-mute">Nutrition</div><div className="font-bold">{day?.kcal ? `${Math.round(day.kcal)} kcal` : "—"}</div>{day?.kcal ? <div className="text-xs text-mute">{Math.round(day.protein)} / {t.protein} g protein</div> : null}</div>
        </div>
        {(() => { const h = s.habits.find((x) => x.date === sel); return h ? <div className="text-xs text-mute">Sleep {h.sleep ?? "—"} h · Water {h.waterL ?? "—"} L · Steps {h.steps ?? "—"}</div> : null; })()}
      </Card>
    </div>
  </>;
}
