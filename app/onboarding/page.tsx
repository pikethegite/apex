"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Chip, Label, Physique, Badge, DemoNote } from "@/components/ui";
import { Logo } from "@/components/Shell";
import { ALL_EQUIPMENT, EQUIPMENT_LABEL, MACHINE_EQUIP, FREE_EQUIP } from "@/lib/exercises";
import { searchGyms } from "@/lib/gyms";
import { calcTargets, classifyLevel, detectInjuryFlags, estimateTimeline, needsClinician, recommendSplit, buildProgram, GOAL_LABEL, uid } from "@/lib/engine";
import { useApp, useHydrated } from "@/lib/store";
import { DISCLAIMER } from "@/lib/knowledge";
import { EX_BY_ID } from "@/lib/exercises";
import type { Equipment, Goal, Profile, Gym } from "@/lib/types";
import { ChevronLeft, ChevronRight, Upload, Check, AlertTriangle } from "lucide-react";

const DRAFT = "apex-onboarding-draft";
const EDIT_DRAFT = "apex-edit-draft";
const D: Profile = {
  firstName: "", age: 30, sex: "male", heightCm: 175, weightKg: 80, targetWeightKg: undefined, country: "", units: "metric",
  activity: "light", steps: 6000, sleepHours: 7, physiqueNow: "", physiqueGoal: "", measurements: {}, improveAreas: "",
  goals: [], primaryGoal: "build_muscle", focusMuscles: [], deadlineEvent: "", timeline: 6,
  trainedConsistently: false, yearsTraining: 0, currentDays: 0, knowsMachines: false, knowsFreeWeights: false, strength: "none", familiarExercises: "",
  equipPref: "both", equipment: ["dumbbells", "barbell", "squat_rack", "bench", "adjustable_bench", "cable", "lat_pulldown", "seated_row", "leg_press", "leg_extension", "leg_curl", "chest_press", "treadmill"],
  daysPerWeek: 4, sessionMinutes: 60, intensityPref: "short", likesHeavy: true, likesCardio: false, dislikedExercises: [], enjoyedExercises: [], structured: true, split: "auto",
  injuries: "", pain: "", restrictions: "", conditions: "", clinicianLimits: "", injuryFlags: [],
  eatingPattern: "", weightDirection: "maintain", diet: "omnivore", dietStyle: "high_protein", allergies: [], avoidFoods: [], mealsPerDay: 3, cooks: true, budget: "medium", currentProteinG: 80, tracksCalories: false, trackMode: "cal_protein",
  createdAt: "",
};
const STEPS = ["About you", "Physique", "Goals", "Timeline", "Experience", "Gym & equipment", "Preferences", "Health", "Nutrition", "Your assessment"];
const NOW = [
  { id: "slim", label: "Slim / low muscle", s: 14, w: 12, m: 0 }, { id: "average", label: "Average", s: 16, w: 16, m: 2 },
  { id: "soft", label: "Higher body fat", s: 18, w: 22, m: 3 }, { id: "athletic", label: "Athletic", s: 20, w: 14, m: 4 },
  { id: "muscular", label: "Muscular", s: 23, w: 15, m: 7 }, { id: "heavy_strong", label: "Big & strong", s: 22, w: 20, m: 6 },
];
const GOALP = [
  { id: "lean_athletic", label: "Lean & athletic", s: 20, w: 13, m: 4 }, { id: "muscular_defined", label: "Muscular & defined", s: 23, w: 14, m: 6 },
  { id: "bodybuilding", label: "Bodybuilding", s: 26, w: 13, m: 9 }, { id: "strong_functional", label: "Strong & functional", s: 22, w: 18, m: 6 },
  { id: "health", label: "General health", s: 17, w: 15, m: 2 }, { id: "weight_loss", label: "Weight loss & conditioning", s: 17, w: 14, m: 2 },
];
const GOALS = Object.keys(GOAL_LABEL) as Goal[];
const MUSCLES = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Glutes", "Core"];
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export default function Onboarding() {
  const router = useRouter();
  const complete = useApp((s) => s.completeOnboarding); const existing = useApp((s) => s.profile);
  const customGyms = useApp((s) => s.customGyms); const setApp = useApp((s) => s.set);
  const [p, setP] = useState<Profile>(D); const [step, setStep] = useState(0); const [loaded, setLoaded] = useState(false);
  const [gq, setGq] = useState(""); const [newGym, setNewGym] = useState<Partial<Gym> | null>(null); const [errors, setErrors] = useState<string[]>([]);
  const hydrated = useHydrated(); const [edit, setEdit] = useState(false);
  const key = edit ? EDIT_DRAFT : DRAFT;
  // Load: edit mode pre-fills from the saved profile (or an unfinished edit draft); otherwise resume the onboarding draft.
  useEffect(() => {
    if (!hydrated || loaded) return;
    const isEdit = (new URLSearchParams(location.search).get("edit") === "1" || /-edit-1$/.test(location.hash)) && !!existing;
    setEdit(isEdit);
    try {
      const d = JSON.parse(localStorage.getItem(isEdit ? EDIT_DRAFT : DRAFT) ?? "null");
      if (d) { setP({ ...D, ...d.p }); setStep(d.step ?? 0); } else if (isEdit) setP({ ...D, ...existing! });
    } catch { }
    setLoaded(true);
  }, [hydrated, loaded, existing]);
  // Every change is written to the device immediately, so closing the app never loses answers.
  useEffect(() => { if (loaded) try { localStorage.setItem(key, JSON.stringify({ p: { ...p, photoDataUrl: undefined }, step })); } catch { } }, [p, step, loaded, key]);
  const u = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const validate = (): string[] => {
    const e: string[] = [];
    if (step === 0) { if (!p.firstName.trim()) e.push("Enter your first name."); if (p.age < 13 || p.age > 100) e.push("Age must be 13–100."); if (p.heightCm < 120 || p.heightCm > 230) e.push("Height must be 120–230 cm."); if (p.weightKg < 30 || p.weightKg > 300) e.push("Weight must be 30–300 kg."); if (p.targetWeightKg && (p.targetWeightKg < 35 || p.targetWeightKg > 300)) e.push("Target weight looks invalid."); }
    if (step === 1 && !p.physiqueNow) e.push("Select the reference closest to your current physique."); if (step === 1 && !p.physiqueGoal) e.push("Select a goal physique.");
    if (step === 2 && !p.goals.length) e.push("Choose at least one goal.");
    if (step === 5 && p.equipment.length === 0 && p.equipPref !== "bodyweight") e.push("Select at least one piece of equipment, or choose bodyweight.");
    if (step === 6 && (p.daysPerWeek < 1 || p.daysPerWeek > 7)) e.push("Days per week must be 1–7.");
    return e;
  };
  const next = () => { const e = validate(); setErrors(e); if (!e.length) { setStep((s) => Math.min(STEPS.length - 1, s + 1)); window.scrollTo({ top: 0 }); } };

  const finalProfile = useMemo<Profile>(() => {
    const flags = detectInjuryFlags(`${p.injuries} ${p.pain} ${p.restrictions} ${p.clinicianLimits}`);
    const primary = p.goals.includes(p.primaryGoal) ? p.primaryGoal : p.goals[0] ?? "general_fitness";
    const dir: Profile["weightDirection"] = p.targetWeightKg && p.targetWeightKg < p.weightKg - 0.5 ? "lose" : p.targetWeightKg && p.targetWeightKg > p.weightKg + 0.5 ? "gain" : primary === "lose_fat" ? "lose" : primary === "gain_weight" ? "gain" : p.weightDirection;
    return { ...p, primaryGoal: primary, injuryFlags: flags, weightDirection: p.age < 18 && dir === "lose" ? "maintain" : dir };
  }, [p]);

  const onPhoto = (f?: File) => { if (!f) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); const sc = Math.min(1, 900 / img.height); c.width = img.width * sc; c.height = img.height * sc; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); u("photoDataUrl", c.toDataURL("image/jpeg", 0.75)); }; img.src = r.result as string; }; r.readAsDataURL(f); };
  const saveEdits = () => {
    const e = validate(); setErrors(e); if (e.length) return;
    const fp = { ...finalProfile, createdAt: existing!.createdAt };
    // Re-tailor everything: programme rebuilt; targets, timeline & Bullseye derive from the profile automatically. History is kept.
    setApp({ profile: fp, program: buildProgram(fp), kcalAdjust: 0 });
    localStorage.removeItem(EDIT_DRAFT); router.push("/dashboard?updated=1");
  };
  const cancelEdit = () => { localStorage.removeItem(EDIT_DRAFT); router.push("/settings"); };
  const finish = () => {
    if (edit) return saveEdits();
    const fp = { ...finalProfile, createdAt: new Date().toISOString() };
    complete(fp);
    if (p.photoDataUrl) setApp({ photos: [{ id: uid(), date: fp.createdAt.slice(0, 10), dataUrl: p.photoDataUrl }] });
    localStorage.removeItem(DRAFT); router.push("/dashboard?welcome=1");
  };

  if (!loaded) return null;
  return <div className="min-h-screen glow">
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-6"><Logo /><span className="font-black">APEX</span><span className="ml-auto text-sm text-mute">Step {step + 1} of {STEPS.length}</span></div>
      <div className="flex gap-1 mb-2">{STEPS.map((s, i) => <button key={s} onClick={() => (edit || i < step) && setStep(i)} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-lime" : "bg-panel2"}`} aria-label={s} />)}</div>
      <div className="text-xs text-mute mb-6">{STEPS[step]}{edit ? " · Editing your answers. Tap any bar above to jump to a section. Your history is kept." : existing ? " · You already have a plan. Finishing this will replace it." : ""}</div>

      <Card key={step} className="p-6 md:p-8 space-y-6">
        {step === 0 && <>
          <H t="Let's get to know you" s="We use these to estimate your energy needs and a realistic rate of progress." />
          <div className="grid md:grid-cols-2 gap-4">
            <F l="First name"><input value={p.firstName} onChange={(e) => u("firstName", e.target.value)} placeholder="Alex" /></F>
            <F l="Age"><input type="number" value={p.age} onChange={(e) => u("age", +e.target.value)} /></F>
            <F l="Sex" h="used for energy equations"><div className="flex gap-2">{(["male", "female"] as const).map((s) => <Chip key={s} active={p.sex === s} onClick={() => u("sex", s)}>{s[0].toUpperCase() + s.slice(1)}</Chip>)}</div></F>
            <F l="Units"><div className="flex gap-2"><Chip active={p.units === "metric"} onClick={() => u("units", "metric")}>Metric (kg, cm)</Chip><Chip active={p.units === "imperial"} onClick={() => u("units", "imperial")}>Imperial</Chip></div>{p.units === "imperial" && <p className="text-xs text-mute mt-1">Please enter metric values below for now. Charts show kg.</p>}</F>
            <F l="Height (cm)"><input type="number" value={p.heightCm} onChange={(e) => u("heightCm", +e.target.value)} /></F>
            <F l="Current weight (kg)"><input type="number" step="0.1" value={p.weightKg} onChange={(e) => u("weightKg", +e.target.value)} /></F>
            <F l="Target weight (kg)" h="optional"><input type="number" step="0.1" value={p.targetWeightKg ?? ""} onChange={(e) => u("targetWeightKg", e.target.value ? +e.target.value : undefined)} /></F>
            <F l="Country"><input value={p.country} onChange={(e) => u("country", e.target.value)} placeholder="United Kingdom" /></F>
            <F l="Occupation / daily activity"><select value={p.activity} onChange={(e) => u("activity", e.target.value as Profile["activity"])}><option value="sedentary">Desk job, little movement</option><option value="light">Light: some walking</option><option value="moderate">On my feet most of the day</option><option value="very">Physical job</option><option value="athlete">Very physical job + sport</option></select></F>
            <F l="Average daily steps"><input type="number" value={p.steps} onChange={(e) => u("steps", +e.target.value)} /></F>
            <F l="Typical sleep (hours)"><input type="number" step="0.5" value={p.sleepHours} onChange={(e) => u("sleepHours", +e.target.value)} /></F>
          </div></>}

        {step === 1 && <>
          <H t="Where are you now?" s="Pick the reference closest to you. These are simplified illustrations, used only to tailor your plan. Apex does not assess body fat from images." />
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">{NOW.map((x) => <button key={x.id} onClick={() => u("physiqueNow", x.id)} className={`card p-2 cursor-pointer ${p.physiqueNow === x.id ? "border-lime" : ""}`}><Physique shoulders={x.s} waist={x.w} mass={x.m} accent={p.physiqueNow === x.id} /><div className="text-xs mt-1">{x.label}</div></button>)}</div>
          <div className="grid md:grid-cols-2 gap-4">
            <F l="Progress photo" h="optional, stored only on this device"><label className="flex items-center gap-3 card p-3 cursor-pointer"><Upload size={18} className="text-lime" /><span className="text-sm">{p.photoDataUrl ? "Photo added ✓" : "Upload full-body photo"}</span><input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} /></label></F>
            <F l="Areas you most want to improve"><input value={p.improveAreas} onChange={(e) => u("improveAreas", e.target.value)} placeholder="e.g. belly fat, skinny arms, posture" /></F>
          </div>
          <div><Label hint="optional, in cm">Measurements</Label><div className="grid grid-cols-5 gap-2">{(["waist", "chest", "arm", "thigh", "hips"] as const).map((k) => <div key={k}><div className="text-xs text-mute mb-1 capitalize">{k}</div><input type="number" value={p.measurements[k] ?? ""} onChange={(e) => u("measurements", { ...p.measurements, [k]: e.target.value ? +e.target.value : undefined })} /></div>)}</div></div>
          <H t="What are you aiming for?" s="For inspiration only. Results depend on genetics, time and consistency, and are never guaranteed." />
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">{GOALP.map((x) => <button key={x.id} onClick={() => u("physiqueGoal", x.id)} className={`card p-2 cursor-pointer ${p.physiqueGoal === x.id ? "border-lime" : ""}`}><Physique shoulders={x.s} waist={x.w} mass={x.m} accent={p.physiqueGoal === x.id} /><div className="text-xs mt-1">{x.label}</div></button>)}</div>
        </>}

        {step === 2 && <>
          <H t="Your goals" s="Choose any that apply, then pick a primary goal." />
          <div className="flex flex-wrap gap-2">{GOALS.map((g) => <Chip key={g} active={p.goals.includes(g)} onClick={() => { const gs = toggle(p.goals, g); setP((x) => ({ ...x, goals: gs, primaryGoal: gs.includes(x.primaryGoal) ? x.primaryGoal : gs[0] ?? x.primaryGoal })); }}>{GOAL_LABEL[g]}</Chip>)}</div>
          {p.goals.length > 0 && <div className="grid md:grid-cols-2 gap-4">
            <F l="Primary goal"><select value={p.primaryGoal} onChange={(e) => u("primaryGoal", e.target.value as Goal)}>{p.goals.map((g) => <option key={g} value={g}>{GOAL_LABEL[g]}</option>)}</select></F>
            <F l="Secondary goal"><select value={p.secondaryGoal ?? ""} onChange={(e) => u("secondaryGoal", (e.target.value || undefined) as Goal)}><option value="">None</option>{p.goals.filter((g) => g !== p.primaryGoal).map((g) => <option key={g} value={g}>{GOAL_LABEL[g]}</option>)}</select></F>
          </div>}
          <F l="Muscle groups you most want to develop"><div className="flex flex-wrap gap-2">{MUSCLES.map((m) => <Chip key={m} active={p.focusMuscles.includes(m)} onClick={() => u("focusMuscles", toggle(p.focusMuscles, m))}>{m}</Chip>)}</div></F>
          <F l="Event or deadline motivating you?" h="optional"><input value={p.deadlineEvent} onChange={(e) => u("deadlineEvent", e.target.value)} placeholder="Wedding in June, holiday, competition…" /></F>
        </>}

        {step === 3 && <TimelineStep p={finalProfile} u={u} />}

        {step === 4 && <>
          <H t="Training experience" s="This sets your volume, exercise complexity and how fast to progress." />
          <div className="grid md:grid-cols-2 gap-4">
            <F l="Have you ever trained consistently?"><div className="flex gap-2"><Chip active={p.trainedConsistently} onClick={() => u("trainedConsistently", true)}>Yes</Chip><Chip active={!p.trainedConsistently} onClick={() => u("trainedConsistently", false)}>No</Chip></div></F>
            <F l="How long have you been training? (years)"><input type="number" step="0.5" value={p.yearsTraining} onChange={(e) => u("yearsTraining", +e.target.value)} /></F>
            <F l="Days per week you currently train"><input type="number" value={p.currentDays} onChange={(e) => u("currentDays", +e.target.value)} /></F>
            <F l="Current strength level"><select value={p.strength} onChange={(e) => u("strength", e.target.value as Profile["strength"])}><option value="none">Not sure / just starting</option><option value="novice">Novice: e.g. bench under 0.75× bodyweight</option><option value="moderate">Moderate: bench ~1× BW, squat ~1.25× BW</option><option value="strong">Strong: bench 1.25×+, squat 1.75×+ BW</option></select></F>
            <F l="Comfortable using gym machines?"><div className="flex gap-2"><Chip active={p.knowsMachines} onClick={() => u("knowsMachines", true)}>Yes</Chip><Chip active={!p.knowsMachines} onClick={() => u("knowsMachines", false)}>Not really</Chip></div></F>
            <F l="Comfortable with free weights?"><div className="flex gap-2"><Chip active={p.knowsFreeWeights} onClick={() => u("knowsFreeWeights", true)}>Yes</Chip><Chip active={!p.knowsFreeWeights} onClick={() => u("knowsFreeWeights", false)}>Not really</Chip></div></F>
          </div>
          <F l="Exercises you're familiar with"><input value={p.familiarExercises} onChange={(e) => u("familiarExercises", e.target.value)} placeholder="bench press, squats, lat pulldown…" /></F>
          <div className="card p-4 bg-panel2 flex items-center gap-3"><span className="text-mute text-sm">Classification:</span><Badge tone="lime">{classifyLevel(p).toUpperCase()}</Badge></div>
        </>}

        {step === 5 && <>
          <H t="Your gym" s="Search for your gym and branch, or add it yourself. Your exercises are chosen from the equipment it has." />
          <DemoNote>The gym directory here is sample data so search works offline. Live location search needs a Places API key on the server. You can add your own gym and its equipment below.</DemoNote>
          <input value={gq} onChange={(e) => setGq(e.target.value)} placeholder="Search by gym name or city…" />
          <div className="grid md:grid-cols-2 gap-2 max-h-64 overflow-auto">{searchGyms(gq, customGyms).map((g) => <button key={g.id} onClick={() => setP((x) => ({ ...x, gymId: g.id, equipment: g.equipment }))} className={`card p-3 text-left cursor-pointer ${p.gymId === g.id ? "border-lime" : ""}`}><div className="font-semibold text-sm">{g.name}</div><div className="text-xs text-mute">{g.branch} · {g.city} · {g.equipment.length} equipment types</div></button>)}</div>
          {!newGym ? <Button variant="soft" size="sm" onClick={() => setNewGym({ name: "", branch: "", city: "" })}>+ Add my gym manually</Button> :
            <div className="card p-4 grid md:grid-cols-4 gap-2 items-end"><input placeholder="Gym name" value={newGym.name} onChange={(e) => setNewGym({ ...newGym, name: e.target.value })} /><input placeholder="Branch" value={newGym.branch} onChange={(e) => setNewGym({ ...newGym, branch: e.target.value })} /><input placeholder="City" value={newGym.city} onChange={(e) => setNewGym({ ...newGym, city: e.target.value })} />
              <Button size="sm" disabled={!newGym.name} onClick={() => { const g: Gym = { id: uid(), name: newGym.name!, branch: newGym.branch || "", city: newGym.city || "", country: p.country, equipment: p.equipment, custom: true }; setApp({ customGyms: [...customGyms, g] }); setP((x) => ({ ...x, gymId: g.id })); setNewGym(null); }}>Save gym</Button></div>}
          <F l="Equipment preference"><div className="flex flex-wrap gap-2">{([["machines", "Machines only"], ["pure_machines", "Pure machines (no cables/Smith)"], ["free_weights", "Free weights only"], ["both", "Machines + free weights"], ["bodyweight", "Bodyweight"], ["everything", "Everything"]] as const).map(([k, l]) => <Chip key={k} active={p.equipPref === k} onClick={() => u("equipPref", k)}>{l}</Chip>)}</div></F>
          <F l="Available equipment" h="tap to toggle"><div className="flex flex-wrap gap-2">{ALL_EQUIPMENT.filter((e) => e !== "bodyweight").map((e) => <Chip key={e} active={p.equipment.includes(e)} onClick={() => u("equipment", toggle(p.equipment, e))}>{EQUIPMENT_LABEL[e]}</Chip>)}</div>
            <div className="flex gap-2 mt-2"><Button size="sm" variant="ghost" onClick={() => u("equipment", ALL_EQUIPMENT.filter((e) => e !== "bodyweight"))}>Select all</Button><Button size="sm" variant="ghost" onClick={() => u("equipment", MACHINE_EQUIP as Equipment[])}>Machines</Button><Button size="sm" variant="ghost" onClick={() => u("equipment", FREE_EQUIP as Equipment[])}>Free weights</Button><Button size="sm" variant="ghost" onClick={() => u("equipment", [])}>Clear</Button></div></F>
        </>}

        {step === 6 && <>
          <H t="Training preferences" />
          <div className="grid md:grid-cols-2 gap-4">
            <F l="Days per week you can train"><div className="flex gap-2">{[2, 3, 4, 5, 6].map((d) => <Chip key={d} active={p.daysPerWeek === d} onClick={() => u("daysPerWeek", d)}>{d}</Chip>)}</div></F>
            <F l="Session length"><div className="flex gap-2 flex-wrap">{[30, 45, 60, 75, 90].map((d) => <Chip key={d} active={p.sessionMinutes === d} onClick={() => u("sessionMinutes", d)}>{d} min</Chip>)}</div></F>
            <F l="Session style"><div className="flex gap-2"><Chip active={p.intensityPref === "short"} onClick={() => u("intensityPref", "short")}>Shorter & intense</Chip><Chip active={p.intensityPref === "long"} onClick={() => u("intensityPref", "long")}>Longer & steady</Chip></div></F>
            <F l="Enjoy lifting heavy?"><div className="flex gap-2"><Chip active={p.likesHeavy} onClick={() => u("likesHeavy", true)}>Yes</Chip><Chip active={!p.likesHeavy} onClick={() => u("likesHeavy", false)}>Not really</Chip></div></F>
            <F l="Enjoy cardio?"><div className="flex gap-2"><Chip active={p.likesCardio} onClick={() => u("likesCardio", true)}>Yes</Chip><Chip active={!p.likesCardio} onClick={() => u("likesCardio", false)}>No</Chip></div></F>
            <F l="Routine style"><div className="flex gap-2"><Chip active={p.structured} onClick={() => u("structured", true)}>Structured</Chip><Chip active={!p.structured} onClick={() => u("structured", false)}>Flexible</Chip></div></F>
            <F l="Exercises you dislike" h="comma separated"><input defaultValue={p.dislikedExercises.join(", ")} onBlur={(e) => u("dislikedExercises", list(e.target.value))} placeholder="deadlift, lunges" /></F>
            <F l="Exercises you enjoy"><input defaultValue={p.enjoyedExercises.join(", ")} onBlur={(e) => u("enjoyedExercises", list(e.target.value))} placeholder="bench press, pulldown" /></F>
          </div>
          <F l="Training split"><div className="flex flex-wrap gap-2">{([["auto", `AI recommended (${recommendSplit(finalProfile).split.replace("_", "/")})`], ["ppl", "Push/Pull/Legs"], ["upper_lower", "Upper/Lower"], ["full_body", "Full Body"], ["bro", "Bro Split"], ["strength", "Strength"], ["hypertrophy", "Hypertrophy"]] as const).map(([k, l]) => <Chip key={k} active={p.split === k} onClick={() => u("split", k)}>{l}</Chip>)}</div>
            <p className="text-xs text-mute mt-2">{recommendSplit(finalProfile).why}</p>{p.split === "bro" && <p className="text-xs text-warn mt-1">A bro split trains each muscle about once a week. Evidence slightly favours 2×/week, so we'll keep volume per session high.</p>}</F>
        </>}

        {step === 7 && <>
          <H t="Health, injuries & limitations" s="Describe in your own words. Apex steers exercises away from affected areas. It does not diagnose conditions or prescribe rehab." />
          <div className="grid gap-4">
            <F l="Previous injuries"><textarea rows={2} value={p.injuries} onChange={(e) => u("injuries", e.target.value)} placeholder="e.g. old ACL repair on left knee" /></F>
            <F l="Current pain"><textarea rows={2} value={p.pain} onChange={(e) => u("pain", e.target.value)} /></F>
            <F l="Movement restrictions"><textarea rows={2} value={p.restrictions} onChange={(e) => u("restrictions", e.target.value)} /></F>
            <F l="Relevant medical conditions"><textarea rows={2} value={p.conditions} onChange={(e) => u("conditions", e.target.value)} /></F>
            <F l="Restrictions from a healthcare professional"><textarea rows={2} value={p.clinicianLimits} onChange={(e) => u("clinicianLimits", e.target.value)} /></F>
          </div>
          {finalProfile.injuryFlags.length > 0 && <div className="text-sm">Areas we'll protect: {finalProfile.injuryFlags.map((f) => <Badge key={f} tone="warn">{f.replace("_", " ")}</Badge>)}</div>}
          {needsClinician(finalProfile).map((m) => <div key={m} className="flex gap-2 text-sm text-warn"><AlertTriangle size={16} className="shrink-0 mt-0.5" />{m}</div>)}
        </>}

        {step === 8 && <>
          <H t="Nutrition & lifestyle" />
          <div className="grid md:grid-cols-2 gap-4">
            <F l="Current eating pattern"><input value={p.eatingPattern} onChange={(e) => u("eatingPattern", e.target.value)} placeholder="Skip breakfast, big dinner…" /></F>
            <F l="Weight direction"><div className="flex gap-2">{(["lose", "maintain", "gain"] as const).map((d) => <Chip key={d} active={finalProfile.weightDirection === d} onClick={() => u("weightDirection", d)}>{d}</Chip>)}</div>{p.targetWeightKg && <p className="text-xs text-mute mt-1">Set automatically from your target weight.</p>}</F>
            <F l="Diet"><select value={p.diet} onChange={(e) => u("diet", e.target.value as Profile["diet"])}><option value="omnivore">No restriction</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option><option value="pescatarian">Pescatarian</option><option value="mediterranean">Mediterranean-style</option></select></F>
            <F l="Diet emphasis"><div className="flex gap-2"><Chip active={p.dietStyle === "high_protein"} onClick={() => u("dietStyle", "high_protein")}>High-protein</Chip><Chip active={p.dietStyle === "balanced"} onClick={() => u("dietStyle", "balanced")}>Balanced</Chip></div></F>
            <F l="Allergies" h="comma separated"><input defaultValue={p.allergies.join(", ")} onBlur={(e) => u("allergies", list(e.target.value))} placeholder="peanuts, dairy" /></F>
            <F l="Foods you avoid"><input defaultValue={p.avoidFoods.join(", ")} onBlur={(e) => u("avoidFoods", list(e.target.value))} placeholder="mushrooms" /></F>
            <F l="Meals per day"><div className="flex gap-2">{[2, 3, 4, 5].map((n) => <Chip key={n} active={p.mealsPerDay === n} onClick={() => u("mealsPerDay", n)}>{n}</Chip>)}</div></F>
            <F l="Cook at home?"><div className="flex gap-2"><Chip active={p.cooks} onClick={() => u("cooks", true)}>Yes</Chip><Chip active={!p.cooks} onClick={() => u("cooks", false)}>Rarely</Chip></div></F>
            <F l="Food budget"><div className="flex gap-2">{(["low", "medium", "high"] as const).map((b) => <Chip key={b} active={p.budget === b} onClick={() => u("budget", b)}>{b}</Chip>)}</div></F>
            <F l="Approx. protein you eat now (g/day)"><input type="number" value={p.currentProteinG} onChange={(e) => u("currentProteinG", +e.target.value)} /></F>
            <F l="Do you track calories?"><div className="flex gap-2"><Chip active={p.tracksCalories} onClick={() => u("tracksCalories", true)}>Yes</Chip><Chip active={!p.tracksCalories} onClick={() => u("tracksCalories", false)}>No</Chip></div></F>
            <F l="Tracking mode"><div className="flex gap-2"><Chip active={p.trackMode === "cal_protein"} onClick={() => u("trackMode", "cal_protein")}>Calories + protein</Chip><Chip active={p.trackMode === "macros"} onClick={() => u("trackMode", "macros")}>Full macros</Chip></div></F>
          </div>
        </>}

        {step === 9 && <Assessment p={finalProfile} onGenerate={finish} label={edit ? "SAVE & RE-TAILOR MY PLAN" : undefined} />}

        {errors.length > 0 && <div className="text-sm text-bad space-y-1">{errors.map((e) => <div key={e}>• {e}</div>)}</div>}
        {step < 9 && <div className="flex justify-between pt-2"><Button variant="ghost" disabled={step === 0} onClick={() => { setErrors([]); setStep(step - 1); }}><ChevronLeft size={16} />Back</Button><Button onClick={next}>Continue<ChevronRight size={16} /></Button></div>}
        {step === 9 && <Button variant="ghost" onClick={() => setStep(8)}><ChevronLeft size={16} />Edit answers</Button>}
        {edit && step < 9 && <div className="flex gap-2 border-t border-line pt-4"><Button variant="soft" className="flex-1" onClick={saveEdits}>Save changes now</Button><Button variant="ghost" onClick={cancelEdit}>Discard edits</Button></div>}
      </Card>
      <p className="text-[11px] text-mute mt-6 text-center">{DISCLAIMER}</p>
    </div>
  </div>;
}

function H({ t, s }: { t: string; s?: string }) { return <div><h2 className="text-2xl font-black tracking-tight">{t}</h2>{s && <p className="text-mute text-sm mt-1">{s}</p>}</div>; }
function F({ l, h, children }: { l: string; h?: string; children: React.ReactNode }) { return <div><Label hint={h}>{l}</Label>{children}</div>; }

function TimelineStep({ p, u }: { p: Profile; u: <K extends keyof Profile>(k: K, v: Profile[K]) => void }) {
  const tl = estimateTimeline(p);
  return <>
    <H t="When would you like to get there?" s="We'll check whether this is realistic and suggest a healthier alternative if it isn't." />
    <div className="flex flex-wrap gap-2">{([1, 3, 6, 9, 12, 0] as const).map((m) => <Chip key={m} active={p.timeline === m} onClick={() => u("timeline", m)}>{m ? `${m} month${m > 1 ? "s" : ""}` : "No fixed deadline"}</Chip>)}</div>
    <div className={`card p-5 ${tl.realistic ? "border-lime/40" : "border-warn/50"}`}>
      <div className="flex items-center gap-2 mb-2">{tl.realistic ? <Check className="text-lime" size={18} /> : <AlertTriangle className="text-warn" size={18} />}<span className="font-bold">{tl.realistic ? "Realistic" : "That deadline isn't realistic for a healthy rate of change"}</span></div>
      <div className="grid grid-cols-3 gap-4 my-4"><div><div className="text-xs text-mute">Estimated time</div><div className="text-2xl font-black">{tl.weeks} wks</div><div className="text-xs text-mute">≈ {(tl.weeks / 4.35).toFixed(1)} months</div></div><div><div className="text-xs text-mute">Weekly progress range</div><div className="font-semibold text-sm mt-1">{tl.weeklyRange}</div></div><div><div className="text-xs text-mute">Confidence</div><div className="font-semibold mt-1 capitalize">{tl.confidence}</div></div></div>
      <p className="text-sm text-mute">{tl.explanation}</p>
      <div className="mt-4 text-sm"><div className="font-semibold mb-1">Expected milestones</div>{tl.milestones.map((m) => <div key={m.label} className="flex gap-3"><span className="text-lime w-16">Week {m.week}</span>{m.label}</div>)}</div>
      <div className="grid md:grid-cols-2 gap-4 mt-4 text-sm"><div><div className="font-semibold mb-1 text-lime">Could speed things up</div>{tl.accelerators.map((a) => <div key={a} className="text-mute">+ {a}</div>)}</div><div><div className="font-semibold mb-1 text-warn">Could slow things down</div>{tl.delayers.map((a) => <div key={a} className="text-mute">− {a}</div>)}</div></div>
    </div>
    {!p.targetWeightKg && <p className="text-xs text-mute">Tip: add a target weight in step 1 to get a weight-based estimate.</p>}
  </>;
}

function Assessment({ p, onGenerate, label }: { p: Profile; onGenerate: () => void; label?: string }) {
  const t = calcTargets(p); const tl = estimateTimeline(p); const lvl = classifyLevel(p); const rec = recommendSplit(p);
  const prog = useMemo(() => buildProgram(p), [p]);
  const warn = needsClinician(p);
  return <div className="space-y-6">
    <H t={`${p.firstName || "Your"}'s fitness assessment`} s="Generated from your answers by Apex's evidence-based engine. These are estimates, not prescriptions." />
    <div className="grid md:grid-cols-3 gap-3">
      <Box l="Fitness profile" v={lvl[0].toUpperCase() + lvl.slice(1)} s={`${p.age} y · ${p.heightCm} cm · ${p.weightKg} kg`} />
      <Box l="Primary goal" v={GOAL_LABEL[p.primaryGoal]} s={p.secondaryGoal ? `then ${GOAL_LABEL[p.secondaryGoal]}` : undefined} />
      <Box l="Recommended split" v={(p.split === "auto" ? rec.split : p.split).replace("_", "/").toUpperCase()} s={`${p.daysPerWeek}×/week · ${p.sessionMinutes} min`} />
      <Box l="Daily calories" v={`${t.kcal} kcal`} s={`maintenance ≈ ${t.tdee}`} />
      <Box l="Daily protein" v={`${t.protein} g`} s={`${(t.protein / p.weightKg).toFixed(1)} g/kg`} />
      <Box l="Estimated timeline" v={`${tl.weeks} weeks`} s={`${tl.confidence} confidence`} />
    </div>
    <div className="card p-4 text-sm"><div className="font-semibold mb-1">Nutrition strategy</div><ul className="text-mute space-y-1">{t.notes.map((n) => <li key={n}>• {n}</li>)}<li>• Carbs {t.carbs} g · Fat {t.fat} g · Fibre {t.fibre} g · Water ~{t.waterL} L</li></ul></div>
    <div className="card p-4 text-sm"><div className="font-semibold mb-2">Initial programme</div><div className="grid md:grid-cols-2 gap-3">{prog.days.map((d) => <div key={d.id} className="bg-panel2 rounded-xl p-3"><div className="font-semibold">{d.name}</div><div className="text-xs text-mute">{d.exercises.map((e) => EX_BY_ID[e.exerciseId].name).join(" · ")}</div></div>)}</div></div>
    <div className="card p-4 text-sm"><span className="font-semibold">First milestone:</span> <span className="text-mute">{tl.milestones[0].label}, by week {tl.milestones[0].week}.</span></div>
    {warn.map((m) => <div key={m} className="flex gap-2 text-sm text-warn"><AlertTriangle size={16} className="shrink-0 mt-0.5" />{m}</div>)}
    <Button size="lg" className="w-full text-lg tracking-wide" onClick={onGenerate}>{label ?? "GENERATE MY PERSONAL FITNESS PLAN"}</Button>
  </div>;
}
function Box({ l, v, s }: { l: string; v: string; s?: string }) { return <div className="card p-4"><div className="text-xs text-mute uppercase tracking-wider">{l}</div><div className="text-xl font-black mt-1">{v}</div>{s && <div className="text-xs text-mute">{s}</div>}</div>; }
