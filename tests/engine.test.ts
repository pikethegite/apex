import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTargets, classifyLevel, estimateTimeline, buildProgram, generateWorkout, alternatives, suggestNext, availableEquip, detectInjuryFlags, volumeWarnings } from "../lib/engine";
import { EX_BY_ID } from "../lib/exercises";
import { weeklyReport, bullseye, rollingAvg } from "../lib/analysis";
import { mealsFromPantry } from "../lib/nutrition";
import type { Profile, Session } from "../lib/types";

const base: Profile = { firstName: "T", age: 30, sex: "male", heightCm: 180, weightKg: 90, targetWeightKg: 80, country: "UK", units: "metric", activity: "light", steps: 7000, sleepHours: 7, physiqueNow: "average", physiqueGoal: "lean_athletic", measurements: { waist: 95 }, improveAreas: "", goals: ["lose_fat"], primaryGoal: "lose_fat", focusMuscles: [], deadlineEvent: "", timeline: 1, trainedConsistently: false, yearsTraining: 0, currentDays: 0, knowsMachines: true, knowsFreeWeights: false, strength: "none", familiarExercises: "", equipPref: "both", equipment: ["dumbbells", "cable", "leg_press", "lat_pulldown", "chest_press", "adjustable_bench", "bench", "seated_row", "leg_curl", "leg_extension"], daysPerWeek: 3, sessionMinutes: 60, intensityPref: "short", likesHeavy: true, likesCardio: false, dislikedExercises: [], enjoyedExercises: [], structured: true, split: "auto", injuries: "", pain: "", restrictions: "", conditions: "", clinicianLimits: "", injuryFlags: [], eatingPattern: "", weightDirection: "lose", diet: "omnivore", dietStyle: "high_protein", allergies: [], avoidFoods: [], mealsPerDay: 3, cooks: true, budget: "medium", currentProteinG: 80, tracksCalories: false, trackMode: "cal_protein", createdAt: new Date().toISOString() };

test("deficit is moderate and protein in evidence range", () => {
  const t = calcTargets(base);
  assert.ok(t.kcal < t.tdee && t.kcal > t.tdee * 0.74, "deficit ≤25%");
  assert.ok(t.protein / base.weightKg >= 1.6 && t.protein / base.weightKg <= 2.4);
});
test("minors never get a deficit; calorie floor respected", () => {
  assert.ok(calcTargets({ ...base, age: 16 }).kcal >= calcTargets({ ...base, age: 16, weightDirection: "maintain" }).kcal - 1);
  assert.ok(calcTargets({ ...base, sex: "female", weightKg: 45, heightCm: 150, age: 60, activity: "sedentary", steps: 1000, daysPerWeek: 1 }).kcal >= 1200);
});
test("unrealistic 1-month 10 kg loss flagged", () => {
  const tl = estimateTimeline(base); assert.equal(tl.realistic, false); assert.ok(tl.weeks > 15);
});
test("level classification", () => {
  assert.equal(classifyLevel(base), "beginner");
  assert.equal(classifyLevel({ ...base, trainedConsistently: true, yearsTraining: 5, knowsFreeWeights: true, strength: "strong", currentDays: 5 }), "advanced");
});
test("workouts only use available equipment", () => {
  const prog = buildProgram(base); const eq = availableEquip(base);
  assert.equal(prog.split, "full_body");
  for (const d of prog.days) for (const e of d.exercises) assert.ok(EX_BY_ID[e.exerciseId].equipment.every((q) => eq.has(q)), e.exerciseId);
});
test("chest day covers upper and mid chest; machines-only respected", () => {
  const w = generateWorkout({ focus: "chest", minutes: 60, profile: { ...base, equipment: [...base.equipment, "pec_deck", "smith", "barbell"] }, machinesOnly: true });
  const ms = w.exercises.flatMap((e) => EX_BY_ID[e.exerciseId].primary);
  assert.ok(ms.includes("chest_mid")); assert.ok(ms.includes("chest_upper"));
  assert.ok(w.exercises.every((e) => !EX_BY_ID[e.exerciseId].equipment.includes("dumbbells") && !EX_BY_ID[e.exerciseId].equipment.includes("barbell")));
});
test("no hack squat → alternative quad exercise", () => {
  const alts = alternatives("hack_squat", { eq: availableEquip(base), level: "beginner", injuries: [], disliked: [], enjoyed: [] });
  assert.ok(alts.length && alts[0].primary.includes("quads"));
});
test("injury keywords detected and deprioritised", () => {
  const flags = detectInjuryFlags("I had a rotator cuff tear and knee pain");
  assert.deepEqual(flags.sort(), ["knee", "shoulder"]);
});
test("double progression only adds load when all sets hit top with RIR", () => {
  const pe = { uid: "x", exerciseId: "machine_press", sets: 3, repMin: 8, repMax: 12, restSec: 120, rir: 2 };
  const mk = (reps: number[], rir = 2): Session[] => [{ id: "a", workoutName: "w", startedAt: "2026-01-01", finishedAt: "2026-01-01", exercises: [{ exerciseId: "machine_press", sets: reps.map((r) => ({ weight: 40, reps: r, done: true, rir })) }] }];
  assert.equal(suggestNext(mk([12, 12, 12]), pe, base).weight, 42.5);
  assert.equal(suggestNext(mk([12, 12, 12], 0), pe, base).weight, 40);
  assert.equal(suggestNext(mk([10, 9, 8]), pe, base).weight, 40);
});
test("volume warnings fire for excessive sessions", () => {
  const w = generateWorkout({ focus: "chest", minutes: 60, profile: base });
  w.exercises = w.exercises.map((e) => ({ ...e, sets: 8 }));
  assert.ok(volumeWarnings(w, "beginner").length > 0);
});
test("weekly report: stable weight + poor logging → review logging, not cut calories", () => {
  const weights = Array.from({ length: 21 }, (_, i) => ({ date: new Date(Date.now() - (20 - i) * 864e5).toISOString().slice(0, 10), kg: 90 + (i % 2 ? 0.6 : -0.6) }));
  const r = weeklyReport(base, calcTargets(base), buildProgram(base), [], [], weights, []);
  assert.equal(r.kcalAdjust, 0);
  assert.ok(r.findings.find((f) => f.area === "Body weight")!.recommendation!.includes("logging"));
});
test("rolling average smooths noise; bullseye bounded", () => {
  const ra = rollingAvg([{ date: "2026-01-01", kg: 90 }, { date: "2026-01-02", kg: 92 }]);
  assert.equal(ra[1].avg, 91);
  const b = bullseye(base, [], [], [], [], calcTargets(base)); assert.ok(b.percent >= 0 && b.percent <= 100);
});
test("pantry meals respect allergies", () => {
  const p = { ...base, allergies: ["egg"] };
  const out = mealsFromPantry("eggs, chicken breast, rice, broccoli, greek yoghurt, oats", p, calcTargets(p), { kcal: 1500, protein: 120 }, 3);
  assert.ok(out.blocked.some((f) => f.id === "egg"));
  assert.ok(out.recipes.length >= 2);
  assert.ok(out.recipes.every((r) => r.ingredients.every((i) => !/egg/i.test(i.name))));
});

test("pure machines excludes cables, Smith and free weights", () => {
  const p = { ...base, equipPref: "pure_machines" as const, equipment: [...base.equipment, "smith" as const, "barbell" as const] };
  const eq = availableEquip(p);
  for (const bad of ["cable", "smith", "dumbbells", "barbell", "bench"]) assert.ok(!eq.has(bad as never), bad);
  for (const f of ["push", "pull", "legs", "chest", "back"]) {
    const w = generateWorkout({ focus: f, minutes: 60, profile: p });
    assert.ok(w.exercises.length > 0, f);
    for (const e of w.exercises) assert.ok(EX_BY_ID[e.exerciseId].equipment.every((q) => !["cable", "smith", "dumbbells", "barbell"].includes(q)), e.exerciseId);
  }
  const w2 = generateWorkout({ focus: "push", minutes: 60, profile: base, pureMachines: true });
  assert.ok(w2.exercises.every((e) => !EX_BY_ID[e.exerciseId].equipment.includes("cable")));
});
