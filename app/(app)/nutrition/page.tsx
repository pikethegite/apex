"use client";
import { useMemo, useState } from "react";
import { useApp, useTargets } from "@/lib/store";
import { PageTitle } from "@/components/Shell";
import { Button, Card, Chip, Bar, Ring, DemoNote, Badge } from "@/components/ui";
import { dailyTotals } from "@/lib/analysis";
import { searchFoods, macrosFor, mealsFromPantry, weeklyPlan, shoppingList, buildMeal, FOODS, allowed } from "@/lib/nutrition";
import { uid } from "@/lib/engine";
import type { FoodEntry, Recipe } from "@/lib/types";
import { Trash2, ScanBarcode, Sparkles, Bookmark, RefreshCw, ShoppingCart } from "lucide-react";

const MEALS = ["breakfast", "lunch", "dinner", "snacks", "drinks"] as const;
type Meal = typeof MEALS[number];

export default function Nutrition() {
  const s = useApp(); const t = useTargets()!; const p = s.profile!;
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [tab, setTab] = useState<"diary" | "pantry" | "plan" | "recipes">("diary");
  const tot = dailyTotals(s.food, date);
  const add = (e: Omit<FoodEntry, "id" | "date">) => s.set({ food: [...s.food, { ...e, id: uid(), date }] });
  const remaining = { kcal: Math.max(0, t.kcal - tot.kcal), protein: Math.max(0, t.protein - tot.protein) };
  return <>
    <PageTitle title="Nutrition" sub="Estimated targets, not medical prescriptions" right={<div className="flex gap-2 flex-wrap">{([["diary", "Food diary"], ["pantry", "What can I eat?"], ["plan", "Meal plan"], ["recipes", "Saved recipes"]] as const).map(([k, l]) => <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}</div>} />
    <Card className="mb-4">
      <div className="flex flex-wrap items-center gap-6">
        <Ring value={tot.kcal} max={t.kcal} size={130} label={Math.round(remaining.kcal)} sub="kcal remaining" />
        <div className="flex-1 grid sm:grid-cols-2 lg:grid-cols-3 gap-4 min-w-[240px]">
          <M l="Calories" v={tot.kcal} m={t.kcal} u="kcal" />
          <M l="Protein" v={tot.protein} m={t.protein} u="g" />
          {p.trackMode === "macros" && <><M l="Carbs" v={tot.carbs} m={t.carbs} u="g" /><M l="Fat" v={tot.fat} m={t.fat} u="g" /></>}
          <div className="text-xs text-mute">Fibre ~{t.fibre} g · Water ~{t.waterL} L<br />Maintenance ≈ {t.tdee} kcal</div>
        </div>
        <div className="flex flex-col gap-2"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /><Button size="sm" variant="ghost" onClick={() => s.set({ profile: { ...p, trackMode: p.trackMode === "macros" ? "cal_protein" : "macros" } })}>{p.trackMode === "macros" ? "Simple mode" : "Show all macros"}</Button></div>
      </div>
      <details className="mt-3 text-xs text-mute"><summary className="cursor-pointer">How were these targets calculated?</summary><ul className="mt-2 space-y-1">{t.notes.map((n) => <li key={n}>• {n}</li>)}<li>• BMR {t.bmr} kcal (Mifflin–St Jeor, ±10% individual error) × activity, plus training.</li></ul></details>
    </Card>
    {tab === "diary" && <Diary date={date} add={add} />}
    {tab === "pantry" && <Pantry remaining={remaining} onLog={(r) => add({ meal: "lunch", name: r.title, grams: r.ingredients.reduce((a, i) => a + i.grams, 0), kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat, source: "recipe" })} />}
    {tab === "plan" && <Plan />}
    {tab === "recipes" && <div className="grid md:grid-cols-2 gap-3">{!s.recipes.length && <Card className="text-mute">Save recipes from "What can I eat?" or the meal plan.</Card>}{s.recipes.map((r) => <RecipeCard key={r.id} r={r} onLog={() => add({ meal: "dinner", name: r.title, grams: r.ingredients.reduce((a, i) => a + i.grams, 0), kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat, source: "recipe" })} onRemove={() => s.set({ recipes: s.recipes.filter((x) => x.id !== r.id) })} />)}</div>}
  </>;
}
function M({ l, v, m, u }: { l: string; v: number; m: number; u: string }) { return <div><div className="flex justify-between text-sm"><span>{l}</span><span className="text-mute">{Math.round(v)} / {m} {u}</span></div><Bar value={v} max={m} tone={l === "Protein" ? "info" : "lime"} /></div>; }

function Diary({ date, add }: { date: string; add: (e: Omit<FoodEntry, "id" | "date">) => void }) {
  const s = useApp(); const [meal, setMeal] = useState<Meal>("breakfast"); const [q, setQ] = useState(""); const [grams, setGrams] = useState(100);
  const [mode, setMode] = useState<"search" | "manual" | "barcode">("search");
  const [man, setMan] = useState({ name: "", grams: 100, kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const entries = s.food.filter((f) => f.date === date);
  return <div className="grid lg:grid-cols-[1fr_380px] gap-4">
    <div className="space-y-3">{MEALS.map((m) => { const es = entries.filter((e) => e.meal === m); const k = es.reduce((a, e) => a + e.kcal, 0);
      return <Card key={m} className="p-4"><div className="flex justify-between items-center"><div className="font-bold capitalize">{m}</div><div className="text-xs text-mute">{Math.round(k)} kcal · {Math.round(es.reduce((a, e) => a + e.protein, 0))} g protein</div></div>
        {es.map((e) => <div key={e.id} className="flex items-center gap-2 text-sm py-1.5 border-b border-line last:border-0"><span className="flex-1">{e.name} <span className="text-mute text-xs">{e.grams} g</span>{e.source === "photo" && <Badge tone="info">photo est.</Badge>}</span><span className="text-mute text-xs">{Math.round(e.kcal)} kcal · {e.protein} P</span><button onClick={() => s.set({ food: s.food.filter((x) => x.id !== e.id) })} className="text-mute hover:text-bad"><Trash2 size={14} /></button></div>)}
        <button className="text-xs text-lime mt-2" onClick={() => setMeal(m)}>+ Add to {m}</button></Card>; })}</div>
    <Card className="space-y-3 h-fit lg:sticky lg:top-6">
      <div className="font-bold">Add to <span className="text-lime capitalize">{meal}</span></div>
      <div className="flex gap-1 flex-wrap">{MEALS.map((m) => <Chip key={m} active={meal === m} onClick={() => setMeal(m)}>{m}</Chip>)}</div>
      <div className="flex gap-1">{([["search", "Search"], ["manual", "Manual"], ["barcode", "Barcode"]] as const).filter(([k]) => k !== "barcode" || !(globalThis as { __apexStorage?: unknown }).__apexStorage).map(([k, l]) => <Button key={k} size="sm" variant={mode === k ? "primary" : "soft"} onClick={() => setMode(k)}>{l}</Button>)}</div>
      {mode === "search" && <><input placeholder="Search foods…" value={q} onChange={(e) => setQ(e.target.value)} /><div className="flex items-center gap-2 text-sm"><span className="text-mute">Grams</span><input type="number" value={grams} onChange={(e) => setGrams(+e.target.value)} /></div>
        <div className="max-h-72 overflow-auto space-y-1">{searchFoods(q).map((f) => { const m = macrosFor(f, grams); return <button key={f.id} onClick={() => add({ meal, name: f.name, grams, ...m, source: "database" })} className="w-full text-left bg-panel2 rounded-lg px-3 py-2 text-sm hover:text-lime"><div>{f.name}</div><div className="text-xs text-mute">{grams} g: {m.kcal} kcal · P {m.protein} · C {m.carbs} · F {m.fat}{f.unit && ` · 1 ${f.unit.name} ≈ ${f.unit.g} g`}</div></button>; })}</div>
        <p className="text-[10px] text-mute">Built-in database ({FOODS.length} foods, values from USDA FoodData Central / UK CoFID). Use Barcode for packaged foods.</p></>}
      {mode === "manual" && <div className="space-y-2"><input placeholder="Food name" value={man.name} onChange={(e) => setMan({ ...man, name: e.target.value })} /><div className="grid grid-cols-3 gap-2 text-xs">{(["grams", "kcal", "protein", "carbs", "fat"] as const).map((k) => <label key={k}><span className="text-mute capitalize">{k}</span><input type="number" value={man[k]} onChange={(e) => setMan({ ...man, [k]: +e.target.value })} /></label>)}</div><Button className="w-full" disabled={!man.name} onClick={() => { add({ meal, ...man, source: "manual" }); setMan({ name: "", grams: 100, kcal: 0, protein: 0, carbs: 0, fat: 0 }); }}>Add</Button></div>}
      {mode === "barcode" && <Barcode onAdd={(e) => add({ meal, ...e })} />}
    </Card>
  </div>;
}

function Barcode({ onAdd }: { onAdd: (e: Omit<FoodEntry, "id" | "date" | "meal">) => void }) {
  const [code, setCode] = useState(""); const [grams, setGrams] = useState(100); const [res, setRes] = useState<{ name: string; per100: { kcal: number; p: number; c: number; f: number } } | null>(null); const [err, setErr] = useState("");
  const lookup = async (c = code) => {
    setErr(""); setRes(null);
    try { const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(c)}.json?fields=product_name,nutriments`); const j = await r.json();
      if (j.status !== 1) return setErr("Product not found in Open Food Facts. Add it manually.");
      const n = j.product.nutriments; setRes({ name: j.product.product_name || c, per100: { kcal: n["energy-kcal_100g"] ?? 0, p: n.proteins_100g ?? 0, c: n.carbohydrates_100g ?? 0, f: n.fat_100g ?? 0 } });
    } catch { setErr("Couldn't reach Open Food Facts. Check your connection."); }
  };
  const scan = async (file?: File) => {
    if (!file) return;
    // BarcodeDetector is available in Chromium-based browsers (Android/desktop). Elsewhere, type the number.
    const BD = (globalThis as unknown as { BarcodeDetector?: new (o: object) => { detect: (b: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!BD) return setErr("Camera barcode detection isn't supported in this browser. Type the number below.");
    const codes = await new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] }).detect(await createImageBitmap(file));
    if (!codes.length) return setErr("No barcode found in that photo. Try again, closer and in focus.");
    setCode(codes[0].rawValue); lookup(codes[0].rawValue);
  };
  return <div className="space-y-2">
    <label className="flex items-center gap-2 card p-3 cursor-pointer text-sm"><ScanBarcode size={18} className="text-lime" />Scan with camera<input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => scan(e.target.files?.[0])} /></label>
    <div className="flex gap-2"><input inputMode="numeric" placeholder="Barcode number" value={code} onChange={(e) => setCode(e.target.value)} /><Button onClick={() => lookup()} disabled={!code}>Look up</Button></div>
    {err && <div className="text-xs text-warn">{err}</div>}
    {res && <div className="bg-panel2 rounded-xl p-3 text-sm space-y-2"><div className="font-semibold">{res.name}</div><div className="text-xs text-mute">per 100 g: {res.per100.kcal} kcal · P {res.per100.p} · C {res.per100.c} · F {res.per100.f}</div>
      <div className="flex gap-2 items-center"><input type="number" value={grams} onChange={(e) => setGrams(+e.target.value)} /><span className="text-mute text-xs">g</span></div>
      <Button size="sm" className="w-full" onClick={() => onAdd({ name: res.name, grams, kcal: Math.round(res.per100.kcal * grams / 100), protein: +(res.per100.p * grams / 100).toFixed(1), carbs: +(res.per100.c * grams / 100).toFixed(1), fat: +(res.per100.f * grams / 100).toFixed(1), source: "barcode" })}>Add</Button></div>}
    <p className="text-[10px] text-mute">Data from Open Food Facts (open database, ODbL).</p>
  </div>;
}

function Pantry({ remaining, onLog }: { remaining: { kcal: number; protein: number }; onLog: (r: Recipe) => void }) {
  const s = useApp(); const p = s.profile!; const t = useTargets()!;
  const [text, setText] = useState("I have eggs, chicken breast, rice, broccoli, Greek yoghurt and oats at home."); const [n, setN] = useState(3);
  const [out, setOut] = useState<{ recipes: Recipe[]; blocked: string[]; subs: string[]; parsed: string[] } | null>(null);
  const go = () => {
    const rb = mealsFromPantry(text, p, t, remaining, n);
    setOut({ recipes: rb.recipes, blocked: rb.blocked.map((f) => f.name), subs: rb.subs, parsed: rb.parsed.map((f) => f.name) });
  };
  return <div className="space-y-4">
    <Card className="space-y-3"><div className="font-bold flex items-center gap-2"><Sparkles className="text-lime" size={18} />What can I eat with what I have at home?</div>
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex items-center gap-3 flex-wrap"><span className="text-sm text-mute">Meals:</span>{[1, 2, 3, 4].map((x) => <Chip key={x} active={n === x} onClick={() => setN(x)}>{x}</Chip>)}<span className="text-xs text-mute">Remaining today: {Math.round(remaining.kcal)} kcal · {Math.round(remaining.protein)} g protein</span><Button className="ml-auto" onClick={go}>Create meals</Button></div></Card>
    {out && <>
      <div className="flex gap-2 flex-wrap text-xs items-center"><span className="text-mute">Recognised: {out.parsed.join(", ") || "nothing. Try listing ingredients separated by commas"}</span></div>
      {out.blocked.length > 0 && <div className="text-sm text-warn">Excluded because of your allergies or diet: {out.blocked.join(", ")}</div>}
      <div className="grid md:grid-cols-3 gap-3">{out.recipes.map((r) => <RecipeCard key={r.id} r={r} onLog={() => onLog(r)} onSave={() => s.set({ recipes: [...s.recipes, r] })} />)}</div>
      {!out.recipes.length && <Card className="text-mute">No protein source recognised. Add one (e.g. eggs, chicken, tofu, Greek yoghurt, lentils).</Card>}
      {out.subs.length > 0 && <Card className="text-sm"><div className="font-semibold mb-1">Substitutions</div>{out.subs.map((x) => <div key={x} className="text-mute">• {x}</div>)}</Card>}
    </>}
  </div>;
}

function RecipeCard({ r, onLog, onSave, onRemove, onRegen }: { r: Recipe & { substitutions?: string[] }; onLog?: () => void; onSave?: () => void; onRemove?: () => void; onRegen?: () => void }) {
  return <Card className="p-4 space-y-2 text-sm">
    <div className="flex justify-between gap-2"><div className="font-bold">{r.title}</div>{onRemove && <button onClick={onRemove} className="text-mute hover:text-bad"><Trash2 size={14} /></button>}</div>
    <div className="flex gap-2 text-xs"><Badge tone="lime">{r.kcal} kcal</Badge><Badge tone="info">P {r.protein} g</Badge><Badge>C {r.carbs}</Badge><Badge>F {r.fat}</Badge></div>
    <ul className="text-xs text-mute">{r.ingredients.map((i) => <li key={i.name}>• {i.grams} g {i.name}</li>)}</ul>
    <ol className="text-xs text-mute list-decimal pl-4 space-y-0.5">{r.steps.map((x) => <li key={x}>{x}</li>)}</ol>
    {r.substitutions?.length ? <div className="text-xs text-mute">Swaps: {r.substitutions.join("; ")}</div> : null}
    <div className="text-[10px] text-mute">Estimated macros</div>
    <div className="flex gap-2 pt-1">{onLog && <Button size="sm" onClick={onLog}>Log it</Button>}{onSave && <Button size="sm" variant="soft" onClick={onSave}><Bookmark size={14} />Save</Button>}{onRegen && <Button size="sm" variant="soft" onClick={onRegen}><RefreshCw size={14} />Swap</Button>}</div>
  </Card>;
}

function Plan() {
  const s = useApp(); const p = s.profile!; const t = useTargets()!;
  const [seed, setSeed] = useState(0);
  const base = useMemo(() => weeklyPlan(p, t), [p, t]);
  const [plan, setPlan] = useState(base); const [day, setDay] = useState(0); const [showList, setShowList] = useState(false);
  const regen = (k: "breakfast" | "lunch" | "dinner" | "snacks") => {
    const pool = FOODS.filter((f) => allowed(f, p) && !f.tags.includes("drink") && !["pizza", "burger", "cola"].includes(f.id));
    const cur = plan[day].meals[k]; if (!cur) return;
    const ns = seed + 7; setSeed(ns);
    const r = buildMeal(pool, cur.kcal, cur.protein, k === "breakfast" || k === "snacks" ? (k === "snacks" ? "snack" : "breakfast") : "savoury", ns + day);
    setPlan(plan.map((d, i) => i === day ? { ...d, meals: { ...d.meals, [k]: r } } : d));
  };
  const d = plan[day]; const dayTot = Object.values(d.meals).reduce((a, r) => ({ kcal: a.kcal + (r?.kcal ?? 0), p: a.p + (r?.protein ?? 0) }), { kcal: 0, p: 0 });
  return <div className="space-y-4">
    <div className="flex gap-2 flex-wrap items-center">{plan.map((x, i) => <Chip key={x.day} active={day === i} onClick={() => setDay(i)}>{x.day}</Chip>)}<span className="text-xs text-mute ml-2">{dayTot.kcal} kcal · {dayTot.p} g protein (target {t.kcal} / {t.protein})</span><Button size="sm" variant="soft" className="ml-auto" onClick={() => setShowList(!showList)}><ShoppingCart size={14} />Shopping list</Button></div>
    {showList && <Card><div className="font-bold mb-2">Weekly shopping list</div><div className="grid sm:grid-cols-2 md:grid-cols-3 gap-1 text-sm">{shoppingList(plan).map((i) => <label key={i.name} className="flex gap-2 items-center"><input type="checkbox" />{i.name} <span className="text-mute">{i.grams >= 1000 ? `${(i.grams / 1000).toFixed(1)} kg` : `${i.grams} g`}</span></label>)}</div></Card>}
    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">{(["breakfast", "lunch", "dinner", "snacks"] as const).map((k) => d.meals[k] ? <div key={k}><div className="text-xs uppercase text-mute mb-1">{k}</div><RecipeCard r={d.meals[k]!} onRegen={() => regen(k)} onSave={() => s.set({ recipes: [...s.recipes, d.meals[k]!] })} /></div> : null)}</div>
    <p className="text-xs text-mute">Plans focus on affordable staples that fit your diet, allergies and budget. "Swap" replaces just that meal.</p>
  </div>;
}
