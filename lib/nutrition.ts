import type { Profile, Recipe, Targets } from "./types";
import { uid } from "./engine";

// Per 100 g (raw unless stated). Values approximated from USDA FoodData Central / UK CoFID.
export interface Food { id: string; name: string; kcal: number; p: number; c: number; f: number; tags: string[]; unit?: { name: string; g: number }; cost: 1 | 2 | 3 }
const F = (id: string, name: string, kcal: number, p: number, c: number, f: number, tags: string, unit?: [string, number], cost: 1 | 2 | 3 = 1): Food =>
  ({ id, name, kcal, p, c, f, tags: tags.split(","), unit: unit ? { name: unit[0], g: unit[1] } : undefined, cost });

export const FOODS: Food[] = [
  F("chicken_breast", "Chicken breast (cooked)", 165, 31, 0, 3.6, "meat,protein", ["breast", 170], 2),
  F("chicken_thigh", "Chicken thigh (cooked)", 209, 26, 0, 10.9, "meat,protein", ["thigh", 110], 1),
  F("beef_mince5", "Lean beef mince 5% (cooked)", 175, 27, 0, 7, "meat,protein", undefined, 2),
  F("turkey_mince", "Turkey mince (cooked)", 170, 28, 0, 6.5, "meat,protein", undefined, 2),
  F("salmon", "Salmon (cooked)", 206, 22, 0, 12, "fish,protein", ["fillet", 125], 3),
  F("tuna_can", "Tuna, canned in water", 116, 26, 0, 1, "fish,protein", ["can drained", 110], 1),
  F("cod", "Cod (cooked)", 105, 23, 0, 0.9, "fish,protein", ["fillet", 140], 2),
  F("prawns", "Prawns (cooked)", 99, 24, 0, 0.3, "fish,shellfish,protein", undefined, 3),
  F("egg", "Egg", 143, 12.6, 0.7, 9.5, "egg,vegetarian,protein", ["egg", 50], 1),
  F("egg_white", "Egg whites", 52, 11, 0.7, 0.2, "egg,vegetarian,protein", undefined, 1),
  F("greek_yog", "Greek yoghurt 0%", 59, 10, 3.6, 0.4, "dairy,vegetarian,protein", ["pot", 170], 1),
  F("cottage", "Cottage cheese", 98, 11, 3.4, 4.3, "dairy,vegetarian,protein", undefined, 1),
  F("milk", "Semi-skimmed milk", 47, 3.4, 4.8, 1.7, "dairy,vegetarian", ["glass", 250], 1),
  F("whey", "Whey protein powder", 400, 80, 8, 6, "dairy,vegetarian,protein", ["scoop", 30], 2),
  F("cheddar", "Cheddar cheese", 403, 25, 1.3, 33, "dairy,vegetarian", ["slice", 25], 2),
  F("feta", "Feta", 264, 14, 4, 21, "dairy,vegetarian", undefined, 2),
  F("tofu", "Tofu, firm", 144, 17, 3, 9, "vegan,vegetarian,soy,protein", undefined, 1),
  F("tempeh", "Tempeh", 192, 20, 7.6, 11, "vegan,vegetarian,soy,protein", undefined, 2),
  F("lentils", "Lentils (cooked)", 116, 9, 20, 0.4, "vegan,vegetarian,legume,carb", undefined, 1),
  F("chickpeas", "Chickpeas (cooked)", 164, 8.9, 27, 2.6, "vegan,vegetarian,legume,carb", undefined, 1),
  F("black_beans", "Black beans (cooked)", 132, 8.9, 24, 0.5, "vegan,vegetarian,legume,carb", undefined, 1),
  F("edamame", "Edamame", 121, 12, 9, 5, "vegan,vegetarian,soy,protein", undefined, 2),
  F("rice", "White rice (cooked)", 130, 2.7, 28, 0.3, "vegan,vegetarian,grain,carb", ["cup", 160], 1),
  F("brown_rice", "Brown rice (cooked)", 123, 2.7, 26, 1, "vegan,vegetarian,grain,carb", ["cup", 160], 1),
  F("oats", "Oats (dry)", 379, 13, 68, 6.5, "vegan,vegetarian,grain,gluten,carb", ["serving", 40], 1),
  F("pasta", "Pasta (cooked)", 158, 5.8, 31, 0.9, "vegan,vegetarian,grain,gluten,carb", undefined, 1),
  F("bread_wm", "Wholemeal bread", 247, 13, 41, 3.4, "vegan,vegetarian,grain,gluten,carb", ["slice", 38], 1),
  F("wrap", "Tortilla wrap", 310, 8, 52, 7.5, "vegan,vegetarian,grain,gluten,carb", ["wrap", 62], 1),
  F("potato", "Potato (boiled)", 87, 1.9, 20, 0.1, "vegan,vegetarian,carb,veg", ["medium", 170], 1),
  F("sweet_potato", "Sweet potato (baked)", 90, 2, 21, 0.2, "vegan,vegetarian,carb,veg", ["medium", 150], 1),
  F("quinoa", "Quinoa (cooked)", 120, 4.4, 21, 1.9, "vegan,vegetarian,grain,carb", undefined, 2),
  F("broccoli", "Broccoli", 34, 2.8, 7, 0.4, "vegan,vegetarian,veg", undefined, 1),
  F("spinach", "Spinach", 23, 2.9, 3.6, 0.4, "vegan,vegetarian,veg", undefined, 1),
  F("peppers", "Bell pepper", 31, 1, 6, 0.3, "vegan,vegetarian,veg", ["pepper", 120], 1),
  F("tomato", "Tomato", 18, 0.9, 3.9, 0.2, "vegan,vegetarian,veg", ["tomato", 120], 1),
  F("onion", "Onion", 40, 1.1, 9.3, 0.1, "vegan,vegetarian,veg", ["onion", 110], 1),
  F("mixed_veg", "Frozen mixed veg", 65, 3, 11, 0.5, "vegan,vegetarian,veg", undefined, 1),
  F("banana", "Banana", 89, 1.1, 23, 0.3, "vegan,vegetarian,fruit,carb", ["banana", 118], 1),
  F("apple", "Apple", 52, 0.3, 14, 0.2, "vegan,vegetarian,fruit", ["apple", 180], 1),
  F("berries", "Mixed berries", 50, 0.7, 12, 0.3, "vegan,vegetarian,fruit", undefined, 2),
  F("avocado", "Avocado", 160, 2, 8.5, 14.7, "vegan,vegetarian,fat", ["half", 75], 2),
  F("olive_oil", "Olive oil", 884, 0, 0, 100, "vegan,vegetarian,fat", ["tbsp", 13], 1),
  F("peanut_butter", "Peanut butter", 588, 25, 20, 50, "vegan,vegetarian,nuts,fat", ["tbsp", 16], 1),
  F("almonds", "Almonds", 579, 21, 22, 50, "vegan,vegetarian,nuts,fat", ["handful", 28], 2),
  F("honey", "Honey", 304, 0.3, 82, 0, "vegetarian,carb", ["tsp", 7], 1),
  F("hummus", "Hummus", 166, 7.9, 14, 9.6, "vegan,vegetarian,legume", undefined, 1),
  F("soy_milk", "Soy milk", 33, 3.3, 0.6, 1.8, "vegan,vegetarian,soy", ["glass", 250], 1),
  F("coffee_latte", "Latte (semi-skimmed)", 54, 3.4, 5.4, 2, "dairy,vegetarian,drink", ["medium", 350], 2),
  F("cola", "Cola", 42, 0, 10.6, 0, "vegan,vegetarian,drink", ["can", 330], 1),
  F("orange_juice", "Orange juice", 45, 0.7, 10.4, 0.2, "vegan,vegetarian,drink", ["glass", 250], 1),
  F("pizza", "Pizza (cheese)", 266, 11, 33, 10, "vegetarian,gluten,dairy", ["slice", 107], 2),
  F("burger", "Beef burger in bun", 254, 13, 24, 12, "meat,gluten", ["burger", 220], 2),
];
export const FOOD_BY_ID = Object.fromEntries(FOODS.map((f) => [f.id, f]));
export const macrosFor = (f: Food, g: number) => ({ kcal: Math.round((f.kcal * g) / 100), protein: Math.round((f.p * g) / 10) / 10, carbs: Math.round((f.c * g) / 10) / 10, fat: Math.round((f.f * g) / 10) / 10 });
export function searchFoods(q: string) { const s = q.toLowerCase().trim(); return s ? FOODS.filter((f) => f.name.toLowerCase().includes(s) || f.id.includes(s)).slice(0, 12) : FOODS.slice(0, 12); }

/** Diet/allergy compatibility */
export function allowed(f: Food, p: Pick<Profile, "diet" | "allergies" | "avoidFoods">) {
  const t = f.tags;
  if (p.diet === "vegan" && !t.includes("vegan")) return false;
  if (p.diet === "vegetarian" && !t.includes("vegetarian")) return false;
  if (p.diet === "pescatarian" && t.includes("meat")) return false;
  const al = p.allergies.map((a) => a.toLowerCase());
  const map: Record<string, string> = { dairy: "dairy", milk: "dairy", lactose: "dairy", egg: "egg", eggs: "egg", gluten: "gluten", wheat: "gluten", nut: "nuts", nuts: "nuts", peanut: "nuts", peanuts: "nuts", soy: "soy", fish: "fish", shellfish: "shellfish" };
  for (const a of al) { const tag = map[a] ?? a; if (t.includes(tag) || f.name.toLowerCase().includes(a)) return false; }
  for (const a of p.avoidFoods) if (a && f.name.toLowerCase().includes(a.toLowerCase())) return false;
  return true;
}

/** Parse free text like "eggs, chicken breast, rice and oats" into foods */
const SYN: Record<string, string> = { eggs: "egg", chicken: "chicken_breast", "chicken breast": "chicken_breast", "greek yogurt": "greek_yog", "greek yoghurt": "greek_yog", yogurt: "greek_yog", yoghurt: "greek_yog", tuna: "tuna_can", beef: "beef_mince5", mince: "beef_mince5", turkey: "turkey_mince", rice: "rice", oats: "oats", porridge: "oats", pasta: "pasta", bread: "bread_wm", potatoes: "potato", potato: "potato", "sweet potato": "sweet_potato", broccoli: "broccoli", spinach: "spinach", pepper: "peppers", peppers: "peppers", tomatoes: "tomato", tomato: "tomato", onion: "onion", banana: "banana", bananas: "banana", berries: "berries", milk: "milk", whey: "whey", "protein powder": "whey", cheese: "cheddar", feta: "feta", tofu: "tofu", tempeh: "tempeh", lentils: "lentils", chickpeas: "chickpeas", beans: "black_beans", "peanut butter": "peanut_butter", almonds: "almonds", avocado: "avocado", salmon: "salmon", cod: "cod", prawns: "prawns", shrimp: "prawns", quinoa: "quinoa", wraps: "wrap", wrap: "wrap", tortilla: "wrap", honey: "honey", "olive oil": "olive_oil", oil: "olive_oil", "cottage cheese": "cottage", hummus: "hummus", apple: "apple", apples: "apple", veg: "mixed_veg", vegetables: "mixed_veg", "egg whites": "egg_white", edamame: "edamame", "soy milk": "soy_milk" };
export function parsePantry(text: string): Food[] {
  const s = " " + text.toLowerCase().replace(/[^a-z\s,]/g, " ") + " ";
  const found = new Set<string>();
  const keys = Object.keys(SYN).sort((a, b) => b.length - a.length);
  let rest = s;
  for (const k of keys) { const re = new RegExp(`\\b${k}\\b`); if (re.test(rest)) { found.add(SYN[k]); rest = rest.replace(new RegExp(`\\b${k}\\b`, "g"), " "); } }
  return [...found].map((id) => FOOD_BY_ID[id]).filter(Boolean);
}

/** Deterministic meal builder: protein + carb + veg + optional fat, scaled to a kcal/protein target. */
const isProt = (f: Food) => f.tags.includes("protein");
const isCarb = (f: Food) => f.tags.includes("carb") && !f.tags.includes("protein");
const isVeg = (f: Food) => f.tags.includes("veg") || f.tags.includes("fruit");
const isFat = (f: Food) => f.tags.includes("fat");

const METHODS: Record<string, (names: string[]) => { title: string; steps: string[] }> = {
  breakfast: (n) => ({ title: `${n[0]} power bowl`, steps: [`Prepare the ${n[1] ?? "base"} (e.g. cook oats with water/milk 3–4 min, or toast bread).`, `Cook or portion the ${n[0]}.`, `Top with ${n.slice(2).join(" and ") || "fruit"}.`, "Season to taste and serve."] }),
  savoury: (n) => ({ title: `${n[0]} with ${n[1] ?? "greens"}`, steps: [`Season and cook the ${n[0]} (pan-fry 5–8 min per side for meat/fish, until fully cooked; tofu until golden).`, `Cook the ${n[1] ?? "carb"} according to pack instructions.`, `Steam or sauté the ${n.slice(2).join(", ") || "vegetables"} 4–5 min.`, "Plate everything; add herbs, lemon, spices or a low-calorie sauce."] }),
  snack: (n) => ({ title: `${n.join(" + ")} snack`, steps: ["Portion the ingredients.", "Combine and enjoy."] }),
};

export function buildMeal(pool: Food[], kcalTarget: number, proteinTarget: number, kind: "breakfast" | "savoury" | "snack", seed = 0): Recipe | null {
  const prot = pool.filter(isProt), carb = pool.filter(isCarb), veg = pool.filter(isVeg), fat = pool.filter(isFat);
  if (!prot.length) return null;
  const pick = <T,>(a: T[], k = 0) => a.length ? a[(seed + k) % a.length] : undefined;
  const P = pick(prot)!; const C = pick(carb, 1); const V = pick(veg, 2); const Fa = kind !== "snack" ? pick(fat, 3) : undefined;
  // protein portion to hit protein target (cap 300 g)
  let pg = Math.min(300, Math.max(kind === "snack" ? 100 : 120, Math.round((proteinTarget * 0.85) / (P.p / 100) / 10) * 10));
  if (P.id === "whey") pg = 30; if (P.id === "egg") pg = Math.min(200, Math.max(100, Math.round(pg / 50) * 50));
  const items: { f: Food; g: number }[] = [{ f: P, g: pg }];
  if (V) items.push({ f: V, g: V.tags.includes("fruit") ? 100 : 150 });
  if (Fa) items.push({ f: Fa, g: Fa.id === "olive_oil" ? 7 : 15 });
  const used = items.reduce((a, i) => a + (i.f.kcal * i.g) / 100, 0);
  if (C) { const g = Math.max(30, Math.min(C.id === "oats" ? 100 : 350, Math.round(((kcalTarget - used) / (C.kcal / 100)) / 10) * 10)); items.splice(1, 0, { f: C, g }); }
  const tot = items.reduce((a, i) => ({ kcal: a.kcal + (i.f.kcal * i.g) / 100, p: a.p + (i.f.p * i.g) / 100, c: a.c + (i.f.c * i.g) / 100, f: a.f + (i.f.f * i.g) / 100 }), { kcal: 0, p: 0, c: 0, f: 0 });
  const m = METHODS[kind](items.map((i) => i.f.name.replace(/ \(.+\)/, "").toLowerCase()));
  return {
    id: uid(), title: m.title.replace(/^./, (c) => c.toUpperCase()), ingredients: items.map((i) => ({ name: i.f.name, grams: i.g })), steps: m.steps,
    kcal: Math.round(tot.kcal), protein: Math.round(tot.p), carbs: Math.round(tot.c), fat: Math.round(tot.f), tags: [kind, "rule-based estimate"],
  };
}

export function mealsFromPantry(text: string, p: Profile, t: Targets, remaining: { kcal: number; protein: number }, count = 3) {
  const parsed = parsePantry(text);
  const blocked = parsed.filter((f) => !allowed(f, p));
  const pool = parsed.filter((f) => allowed(f, p));
  const kcalEach = Math.max(300, Math.min(900, (remaining.kcal > 300 ? remaining.kcal : t.kcal) / count));
  const protEach = Math.max(25, (remaining.protein > 20 ? remaining.protein : t.protein) / count);
  const recipes: Recipe[] = [];
  for (let i = 0; i < count * 3 && recipes.length < count; i++) {
    const kind = pool.some((f) => f.id === "oats" || f.id === "greek_yog") && i === 0 ? "breakfast" : "savoury";
    const r = buildMeal(pool, kcalEach, protEach, kind, i);
    if (r && !recipes.some((x) => x.title === r.title)) recipes.push(r);
  }
  const subs = ["No carb source? Add rice, potatoes or bread for training days.", "Swap chicken ↔ turkey ↔ tofu 1:1 by weight for similar protein (tofu is lower).", "Greek yoghurt ↔ cottage cheese works in most breakfasts."];
  return { parsed, blocked, recipes, subs };
}

export function weeklyPlan(p: Profile, t: Targets) {
  const pool = FOODS.filter((f) => allowed(f, p) && !f.tags.includes("drink") && !["pizza", "burger", "cola"].includes(f.id) && (p.budget !== "low" || f.cost <= 2));
  const bpool = pool.filter((f) => ["oats", "greek_yog", "egg", "bread_wm", "berries", "banana", "whey", "cottage", "tofu", "peanut_butter", "soy_milk", "spinach"].includes(f.id));
  const meals = Math.max(3, Math.min(5, p.mealsPerDay));
  const snackN = meals - 3;
  const split = { breakfast: 0.25, lunch: 0.3, dinner: 0.32, snacks: 0.13 };
  if (!snackN) { split.lunch = 0.35; split.dinner = 0.4; split.snacks = 0; }
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => {
    const b = buildMeal(bpool.length > 2 ? bpool : pool, t.kcal * split.breakfast, t.protein * split.breakfast, "breakfast", i);
    const l = buildMeal(pool, t.kcal * split.lunch, t.protein * split.lunch, "savoury", i * 3 + 1);
    const dn = buildMeal(pool, t.kcal * split.dinner, t.protein * split.dinner, "savoury", i * 3 + 5);
    const s = snackN ? buildMeal(bpool.length > 2 ? bpool : pool, t.kcal * split.snacks, t.protein * split.snacks, "snack", i + 2) : null;
    return { day: d, meals: { breakfast: b, lunch: l, dinner: dn, snacks: s } };
  });
  return days;
}
export function shoppingList(plan: ReturnType<typeof weeklyPlan>) {
  const m: Record<string, number> = {};
  for (const d of plan) for (const r of Object.values(d.meals)) r?.ingredients.forEach((i) => (m[i.name] = (m[i.name] ?? 0) + i.grams));
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([name, g]) => ({ name, grams: g }));
}
