import { EXERCISES, EX_BY_ID, MACHINE_EQUIP, PURE_MACHINE_EQUIP, FREE_EQUIP, MUSCLE_LABEL } from "./exercises";
import type { Equipment, Exercise, Goal, Level, Muscle, PlannedExercise, Profile, Program, Session, Split, Targets, Workout, InjuryFlag } from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);
const round = (n: number, s = 1) => Math.round(n / s) * s;

/* ----------------------------- Classification ----------------------------- */
export function classifyLevel(p: Pick<Profile, "trainedConsistently" | "yearsTraining" | "knowsFreeWeights" | "strength" | "currentDays">): Level {
  if (!p.trainedConsistently || p.yearsTraining < 0.75) return "beginner";
  let score = 0;
  if (p.yearsTraining >= 2) score += 2; else if (p.yearsTraining >= 1) score += 1;
  if (p.yearsTraining >= 4) score += 1;
  if (p.knowsFreeWeights) score += 1;
  if (p.strength === "strong") score += 2; else if (p.strength === "moderate") score += 1;
  if (p.currentDays >= 4) score += 1;
  return score >= 6 ? "advanced" : score >= 2 ? "intermediate" : "beginner";
}

const KW: [RegExp, InjuryFlag][] = [
  [/shoulder|rotator|labrum|impinge/i, "shoulder"], [/back|spine|disc|lumbar|sciatic/i, "lower_back"],
  [/knee|acl|mcl|menisc|patell/i, "knee"], [/elbow|tennis|golfer/i, "elbow"], [/wrist|carpal/i, "wrist"],
  [/hip|groin/i, "hip"], [/neck|cervical/i, "neck"],
];
export function detectInjuryFlags(text: string): InjuryFlag[] {
  const s = new Set<InjuryFlag>();
  for (const [re, f] of KW) if (re.test(text)) s.add(f);
  return [...s];
}
export function needsClinician(p: Profile): string[] {
  const out: string[] = [];
  if (p.pain.trim()) out.push("You reported current pain. Please get it assessed by a physiotherapist or doctor; Apex will avoid loading the affected area but cannot diagnose or rehabilitate it.");
  if (/heart|cardiac|chest pain|faint|diabet|hypertension|blood pressure|pregnan|epilep|eating disorder|kidney/i.test(p.conditions))
    out.push("You listed a medical condition that can affect exercise or nutrition. Get clearance from your clinician and follow their limits over any Apex recommendation.");
  if (p.age < 18) out.push("You are under 18: Apex will not set a calorie deficit. Training should be supervised and nutrition guided by a professional.");
  if (p.age >= 65) out.push("Over 65: a pre-exercise health check is recommended before starting a new programme.");
  return out;
}

/* ----------------------------- Nutrition targets ----------------------------- */
const ACT: Record<Profile["activity"], number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, athlete: 1.9 };
export function bmi(p: Pick<Profile, "weightKg" | "heightCm">) { return p.weightKg / (p.heightCm / 100) ** 2; }

export function calcTargets(p: Profile, kcalAdjust = 0): Targets {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161);
  // Blend occupation multiplier with step count (steps nudges by up to ±0.1)
  const stepAdj = Math.max(-0.1, Math.min(0.1, (p.steps - 7000) / 50000));
  const tdee = bmr * (ACT[p.activity] + stepAdj) + p.daysPerWeek * 250 / 7; // ~250 kcal per session averaged
  const notes: string[] = [];
  let kcal = tdee;
  const dir = p.weightDirection;
  const b = bmi(p);
  if (p.age < 18) { notes.push("Under 18: targets set at maintenance — no deficit."); }
  else if (dir === "lose") {
    // 0.5–0.75% BW/week ≈ 7700 kcal/kg; cap at 25% of TDEE
    const pct = b >= 30 ? 0.0075 : b >= 25 ? 0.006 : 0.005;
    const deficit = Math.min((p.weightKg * pct * 7700) / 7, tdee * 0.25);
    kcal = tdee - deficit;
    notes.push(`Deficit of ~${round(deficit, 10)} kcal/day targets ~${(pct * 100).toFixed(2)}% body weight per week (evidence: 0.5–1%/wk preserves lean mass).`);
  } else if (dir === "gain") {
    const surplus = classifyLevel(p) === "beginner" ? 0.1 : 0.06;
    kcal = tdee * (1 + surplus);
    notes.push(`Surplus of ~${Math.round(surplus * 100)}% to support muscle gain while limiting fat gain.`);
  } else notes.push("Maintenance calories — ideal for recomposition when protein is high and training is progressive.");
  kcal += kcalAdjust;
  if (kcalAdjust) notes.push(`Includes a ${kcalAdjust > 0 ? "+" : ""}${kcalAdjust} kcal adjustment from your weight trend review.`);
  const floor = p.sex === "male" ? 1500 : 1200;
  if (kcal < floor) { kcal = floor; notes.push(`Calories held at a safety floor of ${floor} kcal. Lower intakes require clinical supervision.`); }
  // Protein: use goal weight if BMI ≥ 30 so the target isn't inflated
  const refW = b >= 30 ? 25 * (p.heightCm / 100) ** 2 : p.weightKg;
  const perKg = dir === "lose" ? 2.0 : 1.8;
  const protein = round(refW * perKg, 5);
  if (b >= 30) notes.push("Protein based on a reference body weight (BMI 25) because protein needs scale with lean mass, not total mass.");
  const fat = round(Math.max(0.7 * p.weightKg, (kcal * 0.25) / 9), 5);
  const carbs = Math.max(50, round((kcal - protein * 4 - fat * 9) / 4, 5));
  return { kcal: round(kcal, 10), protein, carbs, fat, fibre: round((kcal / 1000) * 14), waterL: Math.round(p.weightKg * 0.035 * 10) / 10, tdee: round(tdee, 10), bmr: round(bmr, 10), notes };
}

/* ----------------------------- Timeline ----------------------------- */
export interface Timeline {
  weeks: number; requestedWeeks: number | null; realistic: boolean; confidence: "low" | "moderate" | "high";
  weeklyRange: string; explanation: string; milestones: { week: number; label: string }[];
  accelerators: string[]; delayers: string[];
}
export function estimateTimeline(p: Profile): Timeline {
  const lvl = classifyLevel(p);
  const requestedWeeks = p.timeline ? p.timeline * 4.35 : null;
  const delta = p.targetWeightKg ? p.targetWeightKg - p.weightKg : 0;
  let weeks: number, weeklyRange: string, explanation: string;
  const muscleGoal = ["build_muscle", "gain_weight", "recomp", "strength"].includes(p.primaryGoal);
  if (delta < -0.5) {
    const lo = p.weightKg * 0.005, hi = p.weightKg * 0.0075;
    weeks = Math.ceil(Math.abs(delta) / ((lo + hi) / 2) * 1.15); // +15% for plateaus/diet breaks
    weeklyRange = `${lo.toFixed(1)}–${hi.toFixed(1)} kg/week loss`;
    explanation = `Losing ${Math.abs(delta).toFixed(1)} kg at a sustainable 0.5–0.75% of body weight per week, plus ~15% buffer for plateaus and life events.`;
  } else if (delta > 0.5) {
    const monthly = (p.sex === "male" ? 1 : 0.5) * (lvl === "beginner" ? 1 : lvl === "intermediate" ? 0.5 : 0.25);
    const perWeek = Math.max(0.1, (monthly * 1.6) / 4.35); // total weight incl. some fat & glycogen
    weeks = Math.ceil(delta / perWeek);
    weeklyRange = `${(perWeek * 0.7).toFixed(2)}–${(perWeek * 1.2).toFixed(2)} kg/week gain`;
    explanation = `Lean-mass gain slows with training age; as a ${lvl} a realistic rate of total weight gain is about ${perWeek.toFixed(2)} kg/week.`;
  } else if (muscleGoal || p.primaryGoal === "recomp") {
    weeks = lvl === "beginner" ? 16 : lvl === "intermediate" ? 24 : 36;
    weeklyRange = "Weight roughly stable; strength up and waist stable or down";
    explanation = "Recomposition/strength goals are measured by strength, measurements and photos rather than the scale. Visible change typically takes 3–6+ months.";
  } else {
    weeks = 12;
    weeklyRange = "Fitness markers (endurance, strength, resting HR) improving every 2–4 weeks";
    explanation = "General fitness improves noticeably within 8–12 weeks of consistent training (WHO 2020).";
  }
  const realistic = requestedWeeks === null || requestedWeeks >= weeks * 0.85;
  if (!realistic) explanation += ` Your ${p.timeline}-month deadline would require an unsafe rate of change. Apex plans for ~${Math.ceil(weeks / 4.35)} months instead and will show what is achievable by your deadline.`;
  const conf: Timeline["confidence"] = p.sleepHours >= 7 && p.daysPerWeek >= 3 && lvl !== "advanced" ? "moderate" : "low";
  const ms = [
    { week: 2, label: "Training habit established (6 sessions)" },
    { week: 4, label: "First month complete; first strength PRs" },
    { week: Math.round(weeks * 0.5), label: "50% of target progress" },
    { week: Math.round(weeks * 0.75), label: "75% — reassess physique & photos" },
    { week: weeks, label: "Goal reached (estimated)" },
  ].filter((m, i, a) => i === 0 || m.week > a[i - 1].week);
  return {
    weeks, requestedWeeks, realistic, confidence: conf, weeklyRange, explanation, milestones: ms,
    accelerators: ["Hitting protein daily", "≥7 h sleep", "8–10k daily steps", "Completing ≥90% of planned sessions", "Logging food accurately"],
    delayers: ["Inconsistent attendance", "Under-reporting food intake", "Poor sleep or high stress", "Injury or illness", "Frequent programme hopping"],
  };
}

/* ----------------------------- Split recommendation ----------------------------- */
export function recommendSplit(p: Profile): { split: Exclude<Split, "auto">; why: string } {
  const lvl = classifyLevel(p);
  const d = p.daysPerWeek;
  if (p.primaryGoal === "strength" && d >= 3) return { split: "strength", why: "Your primary goal is strength: heavy compound lifts 3–4×/week with lower reps (strongest evidence for maximal strength)." };
  if (d <= 3) return { split: "full_body", why: `With ${d} days, full-body sessions hit every muscle ~${d}×/week, meeting the evidence-based 2×/week frequency.` };
  if (d === 4) return { split: "upper_lower", why: "4 days fits Upper/Lower perfectly: each muscle trained 2×/week with manageable session length." };
  if (d === 5) return { split: lvl === "beginner" ? "upper_lower" : "ppl", why: lvl === "beginner" ? "Upper/Lower with an extra full-body day keeps volume appropriate for a beginner." : "PPL + Upper/Lower hybrid gives 2×/week frequency across 5 days." };
  return { split: "ppl", why: "6 days suits Push/Pull/Legs twice per week (2× frequency, moderate per-session volume)." };
}

/* ----------------------------- Equipment filtering ----------------------------- */
export function availableEquip(p: Pick<Profile, "equipment" | "equipPref">): Set<Equipment> {
  let s = new Set<Equipment>([...p.equipment, "bodyweight"]);
  if (p.equipPref === "machines") s = new Set([...s].filter((e) => MACHINE_EQUIP.includes(e) || e === "bench" || e === "adjustable_bench" || e === "bodyweight"));
  if (p.equipPref === "pure_machines") s = new Set([...s].filter((e) => PURE_MACHINE_EQUIP.includes(e) || e === "bodyweight"));
  if (p.equipPref === "free_weights") s = new Set([...s].filter((e) => FREE_EQUIP.includes(e) || e === "bodyweight" || ["treadmill", "bike", "rower", "stairmaster"].includes(e)));
  if (p.equipPref === "bodyweight") s = new Set(["bodyweight", ...([...s].filter((e) => e === "bands" || e === "pullup_bar" || e === "bench"))] as Equipment[]);
  return s;
}
export const canDo = (e: Exercise, eq: Set<Equipment>) => e.equipment.every((x) => eq.has(x));
const LVL = { beginner: 0, intermediate: 1, advanced: 2 };

export interface PickCtx { eq: Set<Equipment>; level: Level; injuries: InjuryFlag[]; disliked: string[]; enjoyed: string[]; exclude: Set<string>; prefMachines?: boolean }
export function scoreExercise(e: Exercise, c: PickCtx) {
  let s = 0;
  if (e.stress.some((f) => c.injuries.includes(f))) s -= 50;
  if (c.disliked.some((d) => d && e.name.toLowerCase().includes(d.toLowerCase()))) s -= 100;
  if (c.enjoyed.some((d) => d && e.name.toLowerCase().includes(d.toLowerCase()))) s += 15;
  if (LVL[e.level] > LVL[c.level]) s -= 20 * (LVL[e.level] - LVL[c.level]);
  if (c.level === "beginner" && e.equipment.some((q) => MACHINE_EQUIP.includes(q))) s += 4; // stable machines aid learning
  if (c.prefMachines && e.equipment.some((q) => MACHINE_EQUIP.includes(q))) s += 6;
  if (e.equipment.includes("bodyweight") && e.kind !== "cardio") s -= 3; // prefer loadable when available
  return s;
}
export function pickExercise(slot: Slot, c: PickCtx): Exercise | null {
  const cands = EXERCISES.filter((e) => !c.exclude.has(e.id) && canDo(e, c.eq) &&
    (slot.patterns ? slot.patterns.includes(e.pattern) : true) &&
    e.primary.some((m) => slot.muscles.includes(m)) && (slot.kind ? e.kind === slot.kind : true));
  if (!cands.length) return null;
  cands.sort((a, b) => scoreExercise(b, c) - scoreExercise(a, c) || (slot.preferOrder ? slot.preferOrder.indexOf(a.id) - slot.preferOrder.indexOf(b.id) : 0));
  return cands[0];
}

/** Substitution engine: same primary muscle + similar movement pattern, ranked */
export function alternatives(exId: string, c: Omit<PickCtx, "exclude">, n = 5): Exercise[] {
  const ex = EX_BY_ID[exId];
  if (!ex) return [];
  return EXERCISES.filter((e) => e.id !== ex.id && canDo(e, c.eq) && e.primary.some((m) => ex.primary.includes(m)))
    .map((e) => ({ e, s: scoreExercise(e, { ...c, exclude: new Set() }) + (e.pattern === ex.pattern ? 20 : 0) + (e.kind === ex.kind ? 8 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.e);
}

/* ----------------------------- Workout templates ----------------------------- */
interface Slot { muscles: Muscle[]; patterns?: string[]; kind?: Exercise["kind"]; weight: number; preferOrder?: string[] }
const S = (muscles: Muscle[], patterns?: string[], weight = 1, kind?: Exercise["kind"]): Slot => ({ muscles, patterns, weight, kind });

export const FOCI: Record<string, { label: string; slots: Slot[] }> = {
  chest: { label: "Chest", slots: [S(["chest_mid"], ["h_press"], 1.2), S(["chest_upper"], ["incline_press"], 1.1), S(["chest_mid", "chest_lower"], ["fly", "dip"]), S(["chest_upper", "chest_lower"], ["fly"], 0.8), S(["triceps"], ["tri_ext"], 0.7)] },
  back: { label: "Back", slots: [S(["lats"], ["v_pull"], 1.2), S(["upper_back", "lats"], ["h_pull"], 1.2), S(["lats"], ["h_pull", "pullover", "v_pull"]), S(["rear_delts"], ["rear_fly"], 0.8), S(["biceps"], ["curl"], 0.7)] },
  shoulders: { label: "Shoulders", slots: [S(["front_delts"], ["v_press"], 1.2), S(["side_delts"], ["lat_raise"], 1.2), S(["rear_delts"], ["rear_fly"]), S(["side_delts"], ["lat_raise"], 0.8), S(["traps"], ["shrug"], 0.6)] },
  arms: { label: "Arms", slots: [S(["biceps"], ["curl"]), S(["triceps"], ["tri_ext", "h_press"]), S(["biceps"], ["curl"]), S(["triceps"], ["tri_ext"]), S(["biceps", "forearms"], ["curl"], 0.8)] },
  biceps: { label: "Biceps", slots: [S(["biceps"], ["curl"], 1.2), S(["biceps"], ["curl"]), S(["biceps", "forearms"], ["curl"]), S(["lats"], ["v_pull"], 0.7)] },
  triceps: { label: "Triceps", slots: [S(["triceps"], ["h_press", "dip"], 1.2), S(["triceps"], ["tri_ext"]), S(["triceps"], ["tri_ext"]), S(["chest_mid"], ["h_press"], 0.6)] },
  legs: { label: "Legs", slots: [S(["quads", "glutes"], ["squat"], 1.3), S(["hamstrings", "glutes"], ["hinge"], 1.2), S(["quads", "glutes"], ["squat", "lunge"]), S(["quads"], ["knee_ext"], 0.9), S(["hamstrings"], ["knee_flex"], 0.9), S(["calves"], ["calf"], 0.8)] },
  glutes: { label: "Glutes", slots: [S(["glutes"], ["hip_ext"], 1.3), S(["hamstrings", "glutes"], ["hinge"], 1.2), S(["glutes", "quads"], ["lunge"]), S(["glutes"], ["hip_ext"], 0.9), S(["hamstrings"], ["knee_flex"], 0.8)] },
  core: { label: "Abs & Core", slots: [S(["abs"], ["core_flex"]), S(["abs", "obliques"], ["core_anti"]), S(["abs"], ["core_flex", "core_anti"]), S(["obliques"], ["core_anti"], 0.8)] },
  push: { label: "Push", slots: [S(["chest_mid"], ["h_press"], 1.2), S(["front_delts"], ["v_press"], 1.1), S(["chest_upper"], ["incline_press"]), S(["side_delts"], ["lat_raise"]), S(["triceps"], ["tri_ext"]), S(["chest_mid", "chest_lower"], ["fly"], 0.7)] },
  pull: { label: "Pull", slots: [S(["lats"], ["v_pull"], 1.2), S(["upper_back"], ["h_pull"], 1.2), S(["lats"], ["h_pull", "pullover"]), S(["rear_delts"], ["rear_fly"]), S(["biceps"], ["curl"]), S(["biceps", "forearms"], ["curl"], 0.7)] },
  upper: { label: "Upper Body", slots: [S(["chest_mid"], ["h_press"], 1.1), S(["lats"], ["v_pull"], 1.1), S(["front_delts"], ["v_press", "incline_press"]), S(["upper_back"], ["h_pull"]), S(["side_delts"], ["lat_raise"], 0.8), S(["biceps"], ["curl"], 0.7), S(["triceps"], ["tri_ext"], 0.7)] },
  lower: { label: "Lower Body", slots: [S(["quads", "glutes"], ["squat"], 1.3), S(["hamstrings", "glutes"], ["hinge"], 1.2), S(["glutes", "quads"], ["lunge", "hip_ext"]), S(["hamstrings"], ["knee_flex"]), S(["quads"], ["knee_ext"], 0.8), S(["calves"], ["calf"], 0.7), S(["abs"], ["core_flex", "core_anti"], 0.6)] },
  full: { label: "Full Body", slots: [S(["quads", "glutes"], ["squat"], 1.2), S(["chest_mid", "chest_upper"], ["h_press", "incline_press"], 1.1), S(["lats", "upper_back"], ["v_pull", "h_pull"], 1.1), S(["hamstrings", "glutes"], ["hinge", "hip_ext"]), S(["side_delts", "front_delts"], ["lat_raise", "v_press"], 0.8), S(["abs"], ["core_anti", "core_flex"], 0.6)] },
  cardio: { label: "Cardio", slots: [S(["cardio"], ["cardio"], 1, "cardio"), S(["cardio"], ["cardio"], 1, "cardio")] },
};
export const FOCUS_KEYS = Object.keys(FOCI);

export interface GenOpts { focus: string; minutes: number; profile: Profile; machinesOnly?: boolean; pureMachines?: boolean; exclude?: string[]; heavy?: boolean }
export function generateWorkout(o: GenOpts): Workout {
  const p = o.profile;
  const level = classifyLevel(p);
  let eq = availableEquip(p);
  if (o.machinesOnly) eq = new Set([...eq].filter((e) => MACHINE_EQUIP.includes(e) || e === "bench" || e === "adjustable_bench"));
  if (o.pureMachines) eq = new Set([...eq].filter((e) => PURE_MACHINE_EQUIP.includes(e) || e === "bodyweight"));
  (o.exclude ?? []).forEach((x) => eq.delete(x as Equipment));
  const ctx: PickCtx = { eq, level, injuries: p.injuryFlags, disliked: p.dislikedExercises, enjoyed: p.enjoyedExercises, exclude: new Set(), prefMachines: o.machinesOnly || o.pureMachines || p.equipPref === "machines" || p.equipPref === "pure_machines" };
  const f = FOCI[o.focus] ?? FOCI.full;
  const reasoning: string[] = [];
  const strengthBias = o.heavy ?? (p.primaryGoal === "strength" || p.split === "strength");
  const exercises: PlannedExercise[] = [];
  let minutes = 6; // warm-up
  const isCardio = o.focus === "cardio";
  for (const slot of f.slots) {
    const ex = pickExercise(slot, ctx) ?? (exercises.length ? pickExercise(slot, { ...ctx, exclude: new Set() }) : null);
    if (ex && exercises.some((e) => e.exerciseId === ex.id)) { const prev = exercises.find((e) => e.exerciseId === ex.id)!; prev.sets = Math.min(5, prev.sets + 1); minutes += 2; continue; }
    if (!ex) { reasoning.push(`No available exercise for ${slot.muscles.map((m) => MUSCLE_LABEL[m]).join("/")} with your equipment — slot skipped.`); continue; }
    ctx.exclude.add(ex.id);
    if (isCardio) {
      const mins = Math.min(ex.repRange[1], Math.max(ex.repRange[0], Math.round((o.minutes - 5) / f.slots.length)));
      exercises.push({ uid: uid(), exerciseId: ex.id, sets: 1, repMin: mins, repMax: mins, restSec: 120, rir: 3, note: "Moderate intensity (zone 2)" });
      minutes += mins + 2; continue;
    }
    const compound = ex.kind === "compound";
    let sets = Math.round((level === "beginner" ? 2.6 : level === "intermediate" ? 3 : 3.4) * slot.weight);
    sets = Math.max(2, Math.min(5, sets));
    let [repMin, repMax] = ex.repRange;
    if (strengthBias && compound) { repMin = 3; repMax = 6; }
    else if (compound) { repMin = Math.max(repMin, 6); repMax = Math.min(repMax, 12); }
    const restSec = compound ? (strengthBias ? 180 : 120) : 75;
    const setTime = (40 + restSec) / 60;
    if (minutes + sets * setTime > o.minutes) {
      const fit = Math.floor((o.minutes - minutes) / setTime);
      if (fit < 2) { reasoning.push(`Stopped at ${exercises.length} exercises to fit ${o.minutes} minutes.`); break; }
      sets = Math.min(sets, fit);
    }
    minutes += sets * setTime + 1;
    const rir = level === "beginner" ? 3 : compound ? 2 : 1;
    exercises.push({ uid: uid(), exerciseId: ex.id, sets, repMin, repMax, restSec, rir });
    if (p.injuryFlags.length && !ex.stress.some((s) => p.injuryFlags.includes(s)))
      void 0;
  }
  if (p.injuryFlags.length) reasoning.push(`Exercises that load your declared ${p.injuryFlags.join(", ").replace("_", " ")} area were deprioritised. Stop any movement that causes pain.`);
  if (exercises.some((e) => EX_BY_ID[e.exerciseId].kind === "compound")) reasoning.unshift(`Ordered big compound movements first while you're freshest, then isolation work.`);
  if (o.focus === "chest") reasoning.push("Covers mid chest (flat press), upper chest (incline) and lower/stretch emphasis (flys/dips) for balanced development.");
  if (strengthBias) reasoning.push("Strength emphasis: compounds in the 3–6 rep range with longer rests (heavier loads best for maximal strength).");
  reasoning.push(`Beginning at ~${exercises[0]?.rir ?? 2} reps in reserve: effective stimulus with manageable fatigue.`);
  const muscles = [...new Set(exercises.flatMap((e) => EX_BY_ID[e.exerciseId].primary))];
  return { id: uid(), name: `${f.label} Day`, focus: o.focus, muscles, exercises, estMinutes: Math.round(minutes), reasoning };
}

const SPLIT_DAYS: Record<Exclude<Split, "auto">, (d: number) => string[]> = {
  full_body: (d) => Array(d).fill("full"),
  upper_lower: (d) => (["upper", "lower", "upper", "lower", "full", "upper"]).slice(0, d),
  ppl: (d) => d === 5 ? ["push", "pull", "legs", "upper", "lower"] : (["push", "pull", "legs", "push", "pull", "legs"]).slice(0, d),
  bro: (d) => (["chest", "back", "legs", "shoulders", "arms", "core"]).slice(0, d),
  strength: (d) => (["lower", "upper", "lower", "upper", "full"]).slice(0, d),
  hypertrophy: (d) => d <= 3 ? Array(d).fill("full") : d === 4 ? ["upper", "lower", "upper", "lower"] : (["push", "pull", "legs", "upper", "lower", "full"]).slice(0, d),
};
const SCHED: Record<number, number[]> = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };

export function buildProgram(p: Profile): Program {
  const rec = recommendSplit(p);
  const split: Exclude<Split, "auto"> = p.split === "auto" ? rec.split : p.split;
  const d = Math.max(1, Math.min(6, p.daysPerWeek));
  const foci = SPLIT_DAYS[split](d);
  const heavy = split === "strength";
  const days = foci.map((f, i) => {
    const w = generateWorkout({ focus: f, minutes: p.sessionMinutes, profile: p, heavy });
    // vary exercise choice on repeated day types (A/B)
    const prior = foci.slice(0, i).filter((x) => x === f).length;
    if (prior) {
      const alt = generateWorkout({ focus: f, minutes: p.sessionMinutes, profile: p, heavy, exclude: [] });
      const used = new Set(alt.exercises.map((e) => e.exerciseId));
      alt.exercises = alt.exercises.map((pe) => {
        const a = alternatives(pe.exerciseId, { eq: availableEquip(p), level: classifyLevel(p), injuries: p.injuryFlags, disliked: p.dislikedExercises, enjoyed: p.enjoyedExercises }, 6).find((x) => !used.has(x.id) && x.kind === EX_BY_ID[pe.exerciseId].kind && !x.stress.some((st) => p.injuryFlags.includes(st)));
        if (!a) return pe; used.add(a.id); return { ...pe, exerciseId: a.id, uid: uid() };
      });
      alt.name = `${FOCI[f].label} Day ${"ABCDEF"[prior]}`; return alt;
    }
    return w;
  });
  if (p.likesCardio || ["lose_fat", "endurance", "general_fitness"].includes(p.primaryGoal) || p.goals.includes("endurance")) {
    days.forEach((w) => { if (w.focus !== "cardio") w.reasoning.push("Optional: 10–20 min low-intensity cardio after lifting supports heart health (WHO: 150–300 min/week)."); });
  }
  const rationale = [rec.why, `Split: ${split.replace("_", "/").toUpperCase()} × ${d} days. ${split !== rec.split ? `(You chose this over our suggestion of ${rec.split}.)` : ""}`,
    `Weekly sets per muscle are set for a ${classifyLevel(p)} (evidence: ~10+ sets/week drives hypertrophy; volume scales with experience).`];
  return { id: uid(), split, daysPerWeek: d, createdAt: new Date().toISOString(), days, schedule: SCHED[d], rationale };
}

/* ----------------------------- Volume / recovery checks ----------------------------- */
export function weeklyVolume(prog: Program): Record<string, number> {
  const v: Record<string, number> = {};
  for (const d of prog.days) for (const pe of d.exercises) {
    const ex = EX_BY_ID[pe.exerciseId]; if (!ex || ex.kind === "cardio") continue;
    ex.primary.forEach((m) => (v[m] = (v[m] ?? 0) + pe.sets));
    ex.secondary.forEach((m) => (v[m] = (v[m] ?? 0) + pe.sets * 0.5));
  }
  return v;
}
export function volumeWarnings(w: Workout, level: Level, prog?: Program): string[] {
  const out: string[] = [];
  const total = w.exercises.reduce((a, e) => a + e.sets, 0);
  const cap = level === "beginner" ? 18 : level === "intermediate" ? 24 : 30;
  if (total > cap) out.push(`${total} working sets in one session is high for a ${level} (suggested ≤${cap}). Quality usually drops after this point.`);
  const per: Record<string, number> = {};
  for (const pe of w.exercises) EX_BY_ID[pe.exerciseId]?.primary.forEach((m) => (per[m] = (per[m] ?? 0) + pe.sets));
  for (const [m, s] of Object.entries(per)) if (s > 11 && m !== "cardio") out.push(`${s} sets for ${MUSCLE_LABEL[m as Muscle]} in one session — beyond ~10–11 sets per session, extra sets add fatigue more than growth.`);
  if (prog) {
    const v = weeklyVolume(prog);
    const hi = level === "advanced" ? 24 : 20;
    for (const [m, s] of Object.entries(v)) if (s > hi) out.push(`${MUSCLE_LABEL[m as Muscle]}: ~${Math.round(s)} weekly sets exceeds a recoverable range for most ${level} lifters.`);
  }
  if (w.exercises.some((e) => e.restSec < 45 && EX_BY_ID[e.exerciseId]?.kind === "compound")) out.push("Rest under 45 s on compound lifts will likely reduce performance on later sets.");
  return out;
}

/* ----------------------------- Progression ----------------------------- */
export function e1rm(w: number, r: number) { return r <= 1 ? w : w * (1 + r / 30); }
export function lastPerformance(sessions: Session[], exId: string) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const el = sessions[i].exercises.find((e) => e.exerciseId === exId && e.sets.some((s) => s.done));
    if (el) return { session: sessions[i], log: el };
  }
  return null;
}
export function bestE1rm(sessions: Session[], exId: string, before?: string) {
  let best = 0;
  for (const s of sessions) { if (before && s.id === before) continue; for (const el of s.exercises) if (el.exerciseId === exId) for (const st of el.sets) if (st.done && st.weight > 0) best = Math.max(best, e1rm(st.weight, st.reps)); }
  return best;
}
export interface Suggestion { weight: number | null; reps: string; message: string }
export function suggestNext(sessions: Session[], pe: PlannedExercise, p: Profile): Suggestion {
  const ex = EX_BY_ID[pe.exerciseId];
  const last = lastPerformance(sessions, pe.exerciseId);
  const reps = `${pe.repMin}–${pe.repMax}`;
  if (!last) {
    if (ex?.kind === "cardio") return { weight: null, reps: `${pe.repMin} min`, message: "Moderate effort — you should be able to talk in sentences." };
    return { weight: null, reps, message: `First time: pick a load you could lift ~${pe.repMax + pe.rir} times. Do 1–2 lighter warm-up sets first. If you hit the top of the range easily, add weight next set.` };
  }
  const done = last.log.sets.filter((s) => s.done);
  const top = Math.max(...done.map((s) => s.weight));
  const allTop = done.length >= pe.sets && done.every((s) => s.reps >= pe.repMax);
  const lowRir = done.some((s) => (s.rir ?? 2) <= 0);
  const missedLow = done.filter((s) => s.reps < pe.repMin).length;
  const inc = ex.equipment.includes("barbell") || ex.equipment.includes("smith") ? (ex.pattern === "squat" || ex.pattern === "hinge" ? 5 : 2.5) : ex.equipment.includes("dumbbells") ? 2 : 2.5;
  if (allTop && !lowRir) return { weight: top + inc, reps, message: `Last time you hit ${pe.repMax}+ reps on every set at ${top} kg. Add ${inc} kg if your technique felt solid; otherwise repeat and own the weight.` };
  if (allTop && lowRir) return { weight: top, reps, message: `You reached the top of the range but sets went to failure. Repeat ${top} kg until it feels like ~1–2 reps in reserve, then progress.` };
  if (missedLow >= 2) return { weight: Math.max(0, round(top * 0.92, inc)), reps, message: `Two or more sets fell below ${pe.repMin} reps at ${top} kg. Drop ~8% and build reps back up — not a failure, just better load selection.` };
  return { weight: top, reps, message: `Stay at ${top} kg and aim to beat last time by 1 rep on at least one set (double progression).` };
}

export function sessionVolume(s: Session) { return s.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).reduce((b, x) => b + x.weight * x.reps, 0), 0); }
export function compareSession(s: Session, history: Session[]): string[] {
  const prev = history.filter((h) => h.id !== s.id && h.finishedAt && h.finishedAt < (s.finishedAt ?? s.startedAt));
  const out: string[] = [];
  for (const el of s.exercises) {
    const ex = EX_BY_ID[el.exerciseId]; if (!ex || ex.kind === "cardio") continue;
    const done = el.sets.filter((x) => x.done && x.reps > 0); if (!done.length) continue;
    const last = lastPerformance(prev, el.exerciseId);
    const best = done.reduce((a, b) => (e1rm(b.weight, b.reps) > e1rm(a.weight, a.reps) ? b : a));
    if (!last) { out.push(`${ex.name}: baseline set — ${best.weight} kg × ${best.reps}.`); continue; }
    const lb = last.log.sets.filter((x) => x.done).reduce((a, b) => (e1rm(b.weight, b.reps) > e1rm(a.weight, a.reps) ? b : a), last.log.sets[0]);
    const d = e1rm(best.weight, best.reps) - e1rm(lb.weight, lb.reps);
    if (d > 0.5) out.push(`${ex.name}: ${best.weight} kg × ${best.reps} vs ${lb.weight} kg × ${lb.reps} last time — performance improved.`);
    else if (d < -2) out.push(`${ex.name}: ${best.weight} kg × ${best.reps} vs ${lb.weight} kg × ${lb.reps} last time — lower today. One session isn't a trend; check sleep, food and stress.`);
    else out.push(`${ex.name}: matched last session (${best.weight} kg × ${best.reps}).`);
    if (bestE1rm(prev, el.exerciseId) > 0 && e1rm(best.weight, best.reps) > bestE1rm(prev, el.exerciseId) + 0.5) out.push(`🏆 New estimated 1RM PR on ${ex.name}.`);
  }
  return out;
}

/* ----------------------------- Recovery ----------------------------- */
export function muscleRecovery(sessions: Session[], now = Date.now()): Record<string, number> {
  // 0..1 recovered; large muscles ~72h, small ~48h for hard sessions
  const r: Record<string, number> = {};
  for (const s of sessions) {
    const t = new Date(s.finishedAt ?? s.startedAt).getTime(); const h = (now - t) / 3.6e6; if (h > 96) continue;
    for (const el of s.exercises) {
      const ex = EX_BY_ID[el.exerciseId]; if (!ex || ex.kind === "cardio") continue;
      const sets = el.sets.filter((x) => x.done).length; if (!sets) continue;
      for (const m of ex.primary) {
        const need = ["quads", "hamstrings", "glutes", "lats", "chest_mid", "lower_back"].includes(m) ? 72 : 48;
        const v = Math.min(1, h / (need * Math.min(1.3, 0.6 + sets * 0.15)));
        r[m] = Math.min(r[m] ?? 1, v);
      }
    }
  }
  return r;
}

export const GOAL_LABEL: Record<Goal, string> = {
  build_muscle: "Build muscle", lose_fat: "Lose body fat", gain_weight: "Gain weight", strength: "Improve strength",
  endurance: "Improve endurance", general_fitness: "General fitness", athletic: "Athletic performance", recomp: "Body recomposition",
};
