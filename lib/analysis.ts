import { EX_BY_ID } from "./exercises";
import { bestE1rm, e1rm, estimateTimeline, classifyLevel } from "./engine";
import type { FoodEntry, Habit, Measurement, Profile, Program, Session, Targets, WeighIn } from "./types";

export const dayKey = (d: Date | string) => (typeof d === "string" ? d : d.toISOString()).slice(0, 10);
const DAY = 864e5;

export function rollingAvg(w: WeighIn[], days = 7): { date: string; kg: number; avg: number }[] {
  const s = [...w].sort((a, b) => a.date.localeCompare(b.date));
  return s.map((x) => {
    const t = new Date(x.date).getTime();
    const win = s.filter((y) => { const ty = new Date(y.date).getTime(); return ty <= t && ty > t - days * DAY; });
    return { date: x.date, kg: x.kg, avg: Math.round((win.reduce((a, b) => a + b.kg, 0) / win.length) * 100) / 100 };
  });
}
/** kg/week slope of 7-day average over last `weeks` weeks (least squares) */
export function weightSlope(w: WeighIn[], weeks = 3): number | null {
  const ra = rollingAvg(w); const cutoff = Date.now() - weeks * 7 * DAY;
  const pts = ra.filter((x) => new Date(x.date).getTime() >= cutoff);
  if (pts.length < 6) return null;
  const xs = pts.map((p) => new Date(p.date).getTime() / (7 * DAY)), ys = pts.map((p) => p.avg);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const num = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0), den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return den ? num / den : null;
}

export function dailyTotals(food: FoodEntry[], date: string) {
  return food.filter((f) => f.date === date).reduce((a, f) => ({ kcal: a.kcal + f.kcal, protein: a.protein + f.protein, carbs: a.carbs + f.carbs, fat: a.fat + f.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

export function exerciseTrend(sessions: Session[], exId: string) {
  return sessions.filter((s) => s.finishedAt).map((s) => {
    const el = s.exercises.find((e) => e.exerciseId === exId); if (!el) return null;
    const best = Math.max(0, ...el.sets.filter((x) => x.done && x.weight > 0).map((x) => e1rm(x.weight, x.reps)));
    return best ? { date: dayKey(s.finishedAt!), e1rm: Math.round(best * 10) / 10 } : null;
  }).filter(Boolean) as { date: string; e1rm: number }[];
}
/** Plateau: no e1RM improvement across the last 4+ exposures spanning ≥3 weeks */
export function plateaus(sessions: Session[]) {
  const ids = new Set(sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)));
  const out: { exId: string; name: string; exposures: number }[] = [];
  for (const id of ids) {
    const t = exerciseTrend(sessions, id); if (t.length < 4) continue;
    const recent = t.slice(-4); const span = (new Date(recent[3].date).getTime() - new Date(recent[0].date).getTime()) / DAY;
    const priorBest = Math.max(...t.slice(0, -3).map((x) => x.e1rm));
    if (span >= 21 && Math.max(...recent.slice(1).map((x) => x.e1rm)) <= priorBest * 1.005) out.push({ exId: id, name: EX_BY_ID[id]?.name ?? id, exposures: recent.length });
  }
  return out;
}

export interface Finding { area: string; status: "good" | "watch" | "action" | "info"; text: string; recommendation?: string }
export interface WeeklyReport { generatedAt: string; weekStart: string; findings: Finding[]; kcalAdjust: number; summary: string; deload: boolean }

export function weeklyReport(p: Profile, t: Targets, prog: Program | null, sessions: Session[], food: FoodEntry[], weights: WeighIn[], habits: Habit[]): WeeklyReport {
  const now = Date.now(); const wkAgo = now - 7 * DAY;
  const f: Finding[] = [];
  const done = sessions.filter((s) => s.finishedAt && new Date(s.finishedAt).getTime() >= wkAgo);
  const planned = prog?.daysPerWeek ?? p.daysPerWeek;
  const adherence = done.length / planned;
  // 1. Consistency
  f.push(adherence >= 0.9 ? { area: "Consistency", status: "good", text: `${done.length}/${planned} planned sessions completed this week.` }
    : adherence >= 0.5 ? { area: "Consistency", status: "watch", text: `${done.length}/${planned} sessions completed.`, recommendation: "Consistency drives results more than programme details. Consider scheduling sessions as fixed appointments (implementation intentions improve follow-through)." }
    : { area: "Consistency", status: "action", text: `${done.length}/${planned} sessions completed.`, recommendation: `If ${planned} days isn't realistic right now, reduce to ${Math.max(2, planned - 1)} days — a plan you complete beats a perfect plan you don't.` });
  // 2. Strength
  const lifted = new Set(done.flatMap((s) => s.exercises.map((e) => e.exerciseId)));
  let up = 0, flat = 0;
  for (const id of lifted) {
    const prev = bestE1rm(sessions.filter((s) => s.finishedAt && new Date(s.finishedAt).getTime() < wkAgo), id);
    const cur = bestE1rm(done, id); if (!prev || !cur) continue;
    if (cur > prev * 1.005) up++; else flat++;
  }
  if (up + flat) f.push({ area: "Strength", status: up >= flat ? "good" : "watch", text: `${up} exercise(s) improved, ${flat} held or dipped vs previous bests.`, recommendation: up >= flat ? "Your current programme is producing results — keep exercise selection and keep progressing gradually." : "Mixed week. Normal from time to time; we only intervene if the trend persists 3+ weeks." });
  const pl = plateaus(sessions);
  if (pl.length) f.push({ area: "Plateau", status: "action", text: `Stalled ≥3 weeks: ${pl.map((x) => x.name).join(", ")}.`, recommendation: "Swap to a variation targeting the same muscle, or add 1 set per week for that muscle if recovery is good." });
  // 3. Body weight
  const slope = weightSlope(weights);
  const logsWk = weights.filter((w) => new Date(w.date).getTime() >= wkAgo).length;
  const foodDays = new Set(food.filter((x) => new Date(x.date).getTime() >= wkAgo).map((x) => x.date)).size;
  let kcalAdjust = 0;
  if (slope === null) f.push({ area: "Body weight", status: "info", text: `Not enough weigh-ins for a trend (${logsWk} this week). Weigh 3–7×/week, same time, after the bathroom.` });
  else {
    const pct = (slope / p.weightKg) * 100;
    const dir = p.weightDirection;
    const msg = `7-day average trending ${slope >= 0 ? "+" : ""}${slope.toFixed(2)} kg/week (${pct.toFixed(2)}%).`;
    if (dir === "lose") {
      if (pct > -0.2) {
        if (foodDays < 5) f.push({ area: "Body weight", status: "watch", text: msg + " Weight is roughly stable.", recommendation: `Before changing calories, let's review logging: food was logged on only ${foodDays}/7 days. Unlogged days are the most common reason for a stall.` });
        else { kcalAdjust = -150; f.push({ area: "Body weight", status: "action", text: msg + " Stable for 3 weeks despite consistent logging.", recommendation: "Reduce daily calories by ~150 kcal, or add ~2,000 daily steps. Small change, then reassess in 2–3 weeks." }); }
      } else if (pct < -1.1) { kcalAdjust = +150; f.push({ area: "Body weight", status: "action", text: msg + " Faster than the recommended ≤1%/week.", recommendation: "Increase calories by ~150 kcal to protect muscle and performance." }); }
      else f.push({ area: "Body weight", status: "good", text: msg + " On target (0.2–1%/week)." });
    } else if (dir === "gain") {
      if (pct < 0.1) { kcalAdjust = foodDays >= 5 ? 150 : 0; f.push({ area: "Body weight", status: foodDays >= 5 ? "action" : "watch", text: msg + " Not gaining.", recommendation: foodDays >= 5 ? "Add ~150 kcal/day (e.g., a glass of milk + a banana)." : "Log more consistently so we can tell whether intake is the issue." }); }
      else if (pct > 0.6) { kcalAdjust = -100; f.push({ area: "Body weight", status: "watch", text: msg + " Faster than needed — likely more fat gain.", recommendation: "Trim ~100 kcal/day." }); }
      else f.push({ area: "Body weight", status: "good", text: msg + " Lean-gain pace." });
    } else f.push({ area: "Body weight", status: Math.abs(pct) < 0.3 ? "good" : "watch", text: msg, recommendation: Math.abs(pct) < 0.3 ? undefined : "Drifting from maintenance; adjust intake ~100–150 kcal if this continues." });
  }
  // 4. Protein
  const days = [...new Set(food.filter((x) => new Date(x.date).getTime() >= wkAgo).map((x) => x.date))];
  if (days.length) {
    const avgP = days.reduce((a, d) => a + dailyTotals(food, d).protein, 0) / days.length;
    const r = avgP / t.protein;
    f.push({ area: "Protein", status: r >= 0.9 ? "good" : r >= 0.7 ? "watch" : "action", text: `Average ${Math.round(avgP)} g/day on logged days (target ${t.protein} g).`, recommendation: r >= 0.9 ? undefined : "Add one protein-dense item per meal (Greek yoghurt, eggs, lean meat, tofu, whey)." });
  } else f.push({ area: "Protein", status: "info", text: "No food logged this week, so protein intake can't be assessed." });
  // 5. Recovery
  const hw = habits.filter((h) => new Date(h.date).getTime() >= wkAgo);
  const sleep = hw.filter((h) => h.sleep).map((h) => h.sleep!);
  const avgSleep = sleep.length ? sleep.reduce((a, b) => a + b) / sleep.length : p.sleepHours;
  const sore = hw.filter((h) => h.soreness).map((h) => h.soreness!);
  const avgSore = sore.length ? sore.reduce((a, b) => a + b) / sore.length : 2;
  const feel = done.filter((s) => s.feeling).map((s) => s.feeling!);
  const avgFeel = feel.length ? feel.reduce((a, b) => a + b) / feel.length : 3;
  const poorRecovery = (avgSleep < 6.5 ? 1 : 0) + (avgSore >= 4 ? 1 : 0) + (avgFeel <= 2 ? 1 : 0) + (flat > up * 2 && flat >= 3 ? 1 : 0);
  const deload = poorRecovery >= 2;
  f.push(deload ? { area: "Recovery", status: "action", text: `Multiple fatigue signals (sleep ~${avgSleep.toFixed(1)} h, soreness ${avgSore.toFixed(1)}/5, session rating ${avgFeel.toFixed(1)}/5).`, recommendation: "Take a lighter week: keep the same exercises and loads but cut sets by ~40–50%. Prioritise 7+ h sleep." }
    : { area: "Recovery", status: avgSleep < 7 ? "watch" : "good", text: `Sleep averaging ~${avgSleep.toFixed(1)} h.`, recommendation: avgSleep < 7 ? "7–9 h supports recovery and muscle retention. A consistent bedtime is the easiest lever." : undefined });
  // 6. Volume appropriateness
  if (prog) {
    const lvl = classifyLevel(p);
    f.push({ area: "Programme", status: "info", text: deload ? "Recommend a temporary volume reduction (see Recovery)." : pl.length ? "Targeted swaps suggested for stalled lifts; rest of the programme unchanged." : "No programme changes needed — changes are only made when evidence supports them.", recommendation: lvl === "beginner" && adherence >= 0.9 && up > flat ? "You're progressing quickly — that's normal for newer lifters. Keep going." : undefined });
  }
  const action = f.filter((x) => x.status === "action").length;
  const summary = action === 0 ? "You're on track. Keep doing what you're doing." : `${action} area(s) need attention this week. Each recommendation below explains why.`;
  return { generatedAt: new Date().toISOString(), weekStart: dayKey(new Date(wkAgo)), findings: f, kcalAdjust, summary, deload };
}

/* ----------------------------- Milestones ----------------------------- */
export interface Milestone { id: string; label: string; done: boolean; progress: number; detail: string }
export function milestones(p: Profile, sessions: Session[], weights: WeighIn[], food: FoodEntry[], measures: Measurement[], t: Targets): Milestone[] {
  const fin = sessions.filter((s) => s.finishedAt);
  const first = fin[0] ? new Date(fin[0].finishedAt!).getTime() : null;
  const daysIn = first ? (Date.now() - first) / DAY : 0;
  const start = p.weightKg; const cur = weights.length ? rollingAvg(weights).at(-1)!.avg : start;
  const change = Math.abs(cur - start);
  const target = p.targetWeightKg;
  const totalDelta = target ? Math.abs(target - start) : 0;
  const prCount = (() => { let n = 0; const seen: Record<string, number> = {};
    for (const s of fin) { const sb: Record<string, number> = {};
      for (const el of s.exercises) for (const st of el.sets) if (st.done && st.weight > 0) sb[el.exerciseId] = Math.max(sb[el.exerciseId] ?? 0, e1rm(st.weight, st.reps));
      for (const [id, v] of Object.entries(sb)) { if (seen[id] && v > seen[id] + 0.5) n++; seen[id] = Math.max(seen[id] ?? 0, v); } }
    return n; })();
  const days = [...new Set(food.map((x) => x.date))];
  const protDays = days.filter((d) => dailyTotals(food, d).protein >= t.protein * 0.9).length;
  const weeks = new Set(fin.map((s) => { const d = new Date(s.finishedAt!); const j = new Date(d.getFullYear(), 0, 1); return `${d.getFullYear()}-${Math.ceil(((d.getTime() - j.getTime()) / DAY + j.getDay() + 1) / 7)}`; }));
  const waistStart = p.measurements.waist; const waistNow = measures.at(-1)?.values.waist;
  const list: Milestone[] = [
    { id: "w5", label: "First 5 workouts", done: fin.length >= 5, progress: Math.min(1, fin.length / 5), detail: `${Math.min(fin.length, 5)}/5 sessions` },
    { id: "m1", label: "First month of consistency", done: daysIn >= 28 && fin.length >= p.daysPerWeek * 3, progress: Math.min(1, Math.min(daysIn / 28, fin.length / (p.daysPerWeek * 3))), detail: `${Math.floor(daysIn)} days, ${fin.length} sessions` },
    { id: "pr", label: "First strength PR", done: prCount >= 1, progress: prCount ? 1 : 0, detail: `${prCount} PRs so far` },
    { id: "nut", label: "Nutrition consistency (10 days on protein)", done: protDays >= 10, progress: Math.min(1, protDays / 10), detail: `${protDays}/10 days ≥90% protein target` },
    { id: "streak", label: "4-week training streak", done: weeks.size >= 4, progress: Math.min(1, weeks.size / 4), detail: `${weeks.size} distinct training weeks` },
  ];
  if (totalDelta > 1) {
    list.push({ id: "kg2", label: "First 2 kg of weight change", done: change >= 2, progress: Math.min(1, change / 2), detail: `${change.toFixed(1)} kg (7-day average)` });
    if (totalDelta >= 5) list.push({ id: "kg5", label: "First 5 kg of weight change", done: change >= 5, progress: Math.min(1, change / 5), detail: `${change.toFixed(1)} / 5 kg` });
    list.push({ id: "half", label: "50% of target weight change", done: change >= totalDelta / 2, progress: Math.min(1, change / (totalDelta / 2)), detail: `${change.toFixed(1)} / ${(totalDelta / 2).toFixed(1)} kg` });
  }
  if (waistStart && waistNow && p.weightDirection === "lose") list.push({ id: "waist", label: "Waist down 3 cm", done: waistStart - waistNow >= 3, progress: Math.max(0, Math.min(1, (waistStart - waistNow) / 3)), detail: `${(waistStart - waistNow).toFixed(1)} cm` });
  list.push({ id: "goal", label: "Final goal", done: false, progress: 0, detail: "Centre of the Bullseye" });
  return list;
}

/* ----------------------------- Bullseye ----------------------------- */
export interface Bullseye { percent: number; components: { label: string; weight: number; value: number; note: string }[]; ring: Milestone[]; current?: Milestone; next?: Milestone; weeksLeft: number; onTrack: "ahead" | "on track" | "behind" | "too early"; etaDate: string }
export function bullseye(p: Profile, sessions: Session[], weights: WeighIn[], food: FoodEntry[], measures: Measurement[], t: Targets): Bullseye {
  const ms = milestones(p, sessions, weights, food, measures, t);
  const tl = estimateTimeline(p);
  const fin = sessions.filter((s) => s.finishedAt);
  const startDate = new Date(p.createdAt).getTime();
  const weeksIn = Math.max(0, (Date.now() - startDate) / (7 * DAY));
  const expectedSessions = Math.max(1, Math.floor(weeksIn) * p.daysPerWeek);
  const adherence = Math.min(1, fin.length / Math.max(expectedSessions, p.daysPerWeek));
  const cur = weights.length ? rollingAvg(weights).at(-1)!.avg : p.weightKg;
  const comps: Bullseye["components"] = [];
  const delta = p.targetWeightKg ? p.targetWeightKg - p.weightKg : 0;
  if (Math.abs(delta) > 1) { const v = Math.max(0, Math.min(1, (cur - p.weightKg) / delta)); comps.push({ label: "Body weight (7-day avg)", weight: 0.35, value: v, note: `${cur.toFixed(1)} kg → target ${p.targetWeightKg} kg` }); }
  // strength: average % e1RM increase on lifted exercises vs first exposure, targeting +20% (beginner) / +10% / +5%
  const goalPct = { beginner: 0.2, intermediate: 0.1, advanced: 0.05 }[classifyLevel(p)];
  const ids = [...new Set(fin.flatMap((s) => s.exercises.map((e) => e.exerciseId)))];
  const gains = ids.map((id) => { const tr = exerciseTrend(sessions, id); return tr.length >= 2 ? Math.max(...tr.map((x) => x.e1rm)) / tr[0].e1rm - 1 : null; }).filter((x): x is number => x !== null);
  const sVal = gains.length ? Math.max(0, Math.min(1, gains.reduce((a, b) => a + b, 0) / gains.length / goalPct)) : 0;
  comps.push({ label: "Strength progression", weight: Math.abs(delta) > 1 ? 0.2 : 0.4, value: sVal, note: gains.length ? `avg +${(gains.reduce((a, b) => a + b, 0) / gains.length * 100).toFixed(1)}% e1RM (target +${goalPct * 100}%)` : "no repeat lifts yet" });
  comps.push({ label: "Timeline elapsed with adherence", weight: 0.25, value: Math.min(1, (weeksIn / tl.weeks) * adherence), note: `${weeksIn.toFixed(1)}/${tl.weeks} wks at ${Math.round(adherence * 100)}% adherence` });
  const msDone = ms.filter((m) => m.done).length / Math.max(1, ms.length - 1);
  comps.push({ label: "Milestones achieved", weight: 0.2, value: msDone, note: `${ms.filter((m) => m.done).length}/${ms.length - 1}` });
  const wsum = comps.reduce((a, c) => a + c.weight, 0);
  const percent = Math.round((comps.reduce((a, c) => a + c.value * c.weight, 0) / wsum) * 100);
  const expected = Math.min(100, (weeksIn / tl.weeks) * 100);
  const onTrack = weeksIn < 2 ? "too early" : percent >= expected * 1.1 ? "ahead" : percent >= expected * 0.8 ? "on track" : "behind";
  const weeksLeft = Math.max(0, Math.round(tl.weeks - weeksIn + (onTrack === "behind" ? tl.weeks * 0.1 : 0)));
  const open = ms.filter((m) => !m.done);
  return { percent, components: comps, ring: ms, current: [...ms].reverse().find((m) => m.done), next: open[0], weeksLeft, onTrack, etaDate: new Date(Date.now() + weeksLeft * 7 * DAY).toISOString().slice(0, 10) };
}
