// Artifact build test: a mock of the artifact db stands in for Claude's; a brand-new browser
// (empty localStorage) must get everything back from the db.
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const URL0 = "file://" + path.resolve(import.meta.dirname, "dist/index.html");
const store = new Map();
const b = await chromium.launch(); const errors = [];
async function newPage(w = 390) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 } }); const pg = await ctx.newPage();
  pg.on("pageerror", (e) => errors.push(e.message)); pg.on("console", (m) => m.type() === "error" && !/Failed to load resource|fonts/.test(m.text()) && errors.push(m.text()));
  await pg.exposeFunction("__db", (op, p, v) => { if (op === "set") store.set(p, v); if (op === "get") return store.get(p) ?? null; if (op === "del") store.delete(p);
    if (op === "list") return [...store].filter(([k]) => k.startsWith(p + "/") && !k.slice(p.length + 1).includes("/")).map(([k, d]) => ({ id: k.slice(p.length + 1), d })); });
  await pg.addInitScript(() => { const snap = (d) => ({ exists: d != null, data: () => d });
    const db = { doc: (p) => ({ set: (v) => window.__db("set", p, v), get: async () => snap(await window.__db("get", p)), delete: () => window.__db("del", p) }),
      collection: (p) => ({ get: async () => ({ docs: (await window.__db("list", p)).map(({ id, d }) => ({ id, ...snap(d) })) }) }) };
    window.claude = { use: async (n) => n === "db" ? db : n === "user" ? { id: async () => "u1" } : null }; });
  return { ctx, pg };
}
const step = async (n, f) => { await f(); console.log("✓", n); };
let { ctx, pg } = await newPage(); const cont = () => pg.getByRole("button", { name: "Continue" }).click();
await step("landing → onboarding", async () => { await pg.goto(URL0); await pg.getByRole("link", { name: "Start my assessment" }).click(); await pg.waitForURL("**#onboarding"); });
await step("onboarding", async () => {
  await pg.getByPlaceholder("Alex").fill("Sam"); const n = pg.locator("input[type=number]"); await n.nth(3).fill("88"); await n.nth(4).fill("80"); await cont();
  await pg.getByRole("button", { name: "Average" }).click(); await pg.getByRole("button", { name: "Lean & athletic" }).click(); await cont();
  await pg.getByRole("button", { name: "Lose body fat" }).click(); await cont(); await pg.getByRole("button", { name: "3 months" }).click(); await cont(); await cont();
  await pg.getByRole("button", { name: "Pure machines (no cables/Smith)" }).click(); await cont(); await cont(); await cont(); await cont();
  await pg.getByRole("button", { name: "GENERATE MY PERSONAL FITNESS PLAN" }).click(); await pg.waitForURL("**#dashboard**"); await pg.getByText("Good ").waitFor();
});
await step("live workout via hash link + in-app confirm", async () => {
  await pg.goto(URL0 + "#live-day-0"); await pg.getByRole("button", { name: "Start workout" }).click();
  const ws = pg.locator('input[inputmode="decimal"]'); await ws.nth(0).fill("40"); await ws.nth(1).fill("12"); await pg.getByLabel("complete set").nth(0).click();
  await pg.getByRole("button", { name: "Finish workout" }).click(); await pg.getByText("Workout saved").waitFor();
});
await step("food + weight", async () => {
  await pg.getByRole("button", { name: "Done" }).click(); await pg.waitForURL("**#dashboard");
  await pg.goto(URL0 + "#nutrition"); await pg.getByPlaceholder("Search foods…").fill("chicken breast"); await pg.getByRole("button", { name: /Chicken breast/ }).first().click();
  if (await pg.getByRole("button", { name: "Barcode" }).count()) throw new Error("barcode tab should be hidden");
  await pg.goto(URL0 + "#progress"); await pg.getByPlaceholder("kg").fill("87.4"); await pg.getByRole("button", { name: "Save" }).click(); await pg.getByText("87.4 kg").waitFor();
  await pg.waitForTimeout(1500); console.log("   badge:", await pg.locator(".fixed.top-2").textContent(), errors); await pg.getByText("Saved to your Claude account").waitFor();
});
await step("confirm dialog works (regenerate cancel)", async () => {
  await pg.goto(URL0 + "#workouts"); await pg.getByRole("button", { name: /Regenerate/ }).click(); await pg.getByRole("dialog").waitFor(); await pg.getByRole("button", { name: "Cancel" }).click();
});
await ctx.close();
({ ctx, pg } = await newPage(1280));
await step("NEW device (empty local storage) restores from db", async () => {
  await pg.goto(URL0); await pg.waitForTimeout(3000); console.log([...store.keys()], (await pg.locator("main").innerText()).slice(0,400), await pg.evaluate(() => localStorage.getItem("apex-fitness-v1")?.slice(0,200))); await pg.getByText("Good ").waitFor();
  const n = await pg.evaluate(() => JSON.parse(localStorage.getItem("apex-fitness-v1")).state); if (n.sessions.length !== 1 || n.food.length !== 1 || !n.weights.some((w) => w.kg === 87.4)) throw new Error("data not restored");
  if (n.profile.equipPref !== "pure_machines") throw new Error("pref lost");
  await pg.goto(URL0 + "#calendar"); await pg.getByText("Gym days this month").waitFor();
  await pg.goto(URL0 + "#settings"); await pg.getByRole("link", { name: "Edit my answers" }).click(); await pg.waitForURL("**#onboarding-edit-1"); await pg.getByText("Editing your answers").waitFor();
});
await b.close();
console.log("db docs:", [...store.keys()].join(", "));
if (errors.length) { console.log("Console errors:", errors); process.exit(1); }
console.log("ARTIFACT E2E PASSED");
