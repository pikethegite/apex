// End-to-end journey: onboarding → plan → live workout → food → weight → plan edits → reload persistence → calendar → reset.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100"; const SHOTS = process.env.SHOTS;
const b = await chromium.launch();
process.on('unhandledRejection', async (e) => { console.error(e.message); process.exit(1); }); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const pg = await ctx.newPage();
const errors = []; pg.on("pageerror", (e) => errors.push(e.message)); pg.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
const shot = async (n) => { if (!SHOTS) return; await pg.waitForTimeout(400); await pg.screenshot({ path: `${SHOTS}/${n}.png` }); };
const step = async (name, fn) => { await fn(); console.log("✓", name); };
const cont = () => pg.getByRole("button", { name: "Continue" }).click();

await step("landing → onboarding", async () => { await pg.goto(BASE); await pg.getByRole("link", { name: "Start my assessment" }).click(); await pg.waitForURL("**/onboarding**"); });
await step("validation blocks empty name", async () => { await cont(); await pg.getByText("Enter your first name.").waitFor(); });
await step("step A", async () => { await pg.getByPlaceholder("Alex").fill("Sam"); const n = pg.locator("input[type=number]"); await n.nth(3).fill("88"); await n.nth(4).fill("80"); await cont(); });
await step("draft survives reload mid-onboarding", async () => { await pg.reload(); await pg.getByText("Where are you now?").waitFor(); });
await step("step B physique", async () => { await pg.getByRole("button", { name: "Average" }).click(); await pg.getByRole("button", { name: "Lean & athletic" }).click(); await cont(); });
await step("step C goals", async () => { await pg.getByRole("button", { name: "Lose body fat" }).click(); await pg.getByRole("button", { name: "Build muscle" }).click(); await cont(); });
await step("step D timeline realism", async () => { await pg.getByRole("button", { name: "1 month" }).click(); await pg.getByText("That deadline isn't realistic").waitFor(); await shot("timeline"); await cont(); });
await step("step E", cont);
await step("step F gym search", async () => { await pg.getByPlaceholder("Search by gym name or city…").fill("london"); await pg.getByText("Shoreditch").click(); await cont(); });
await step("step G", cont);
await step("step H injury", async () => { await pg.locator("textarea").first().fill("old shoulder impingement"); await pg.getByText("Areas we'll protect").waitFor(); await cont(); });
await step("step I", cont);
await step("assessment + generate", async () => { await pg.getByText("Daily protein").waitFor(); await shot("assessment"); await pg.getByRole("button", { name: "GENERATE MY PERSONAL FITNESS PLAN" }).click(); await pg.waitForURL("**/dashboard**"); await pg.getByText("Good ").waitFor(); await shot("dashboard"); });
await step("live workout logged", async () => {
  await pg.goto(`${BASE}/live?day=0`); await pg.getByRole("button", { name: "Start workout" }).click();
  const ws = pg.locator('input[inputmode="decimal"]'); const checks = pg.getByLabel("complete set");
  await ws.nth(0).fill("40"); await ws.nth(1).fill("12"); await checks.nth(0).click(); await pg.getByText("Rest", { exact: true }).waitFor(); await shot("live");
  await pg.reload(); await pg.locator('input[inputmode="decimal"]').nth(0).waitFor(); // active session resumes after reload
  const w2 = pg.locator('input[inputmode="decimal"]'); await w2.nth(2).fill("45"); await w2.nth(3).fill("10"); await pg.getByLabel("complete set").nth(1).click();
  await pg.getByRole("button", { name: "Finish workout" }).click(); await pg.getByText("Workout saved").waitFor(); await shot("summary");
});
await step("food logged via search", async () => { await pg.goto(`${BASE}/nutrition`); await pg.getByPlaceholder("Search foods…").fill("chicken breast"); await pg.getByRole("button", { name: /Chicken breast/ }).first().click(); await pg.getByText("Chicken breast (cooked)").first().waitFor(); });
await step("pantry meals", async () => { await pg.getByRole("button", { name: "What can I eat?" }).click(); await pg.getByRole("button", { name: "Create meals" }).click(); await pg.getByText("Recognised:").waitFor(); await shot("pantry"); });
await step("weight logged", async () => { await pg.goto(`${BASE}/progress`); await pg.getByPlaceholder("kg").fill("87.4"); await pg.getByRole("button", { name: "Save" }).click(); await pg.getByText("87.4 kg").waitFor(); });
await step("persistence: close browser, reopen", async () => {
  const state = await ctx.storageState(); await ctx.close();
  const ctx2 = await b.newContext({ viewport: { width: 1280, height: 900 }, storageState: state }); const p2 = await ctx2.newPage();
  await p2.goto(BASE); await p2.waitForURL("**/dashboard**"); await p2.getByText("Good ").waitFor();
  await p2.goto(`${BASE}/calendar`); await p2.getByText("Gym days this month").waitFor(); await p2.getByText(/kg volume/).waitFor(); await p2.waitForTimeout(400);
  if (SHOTS) await p2.screenshot({ path: `${SHOTS}/calendar.png` });
  await p2.goto(`${BASE}/bullseye`); await p2.getByText("How your percentage is calculated").waitFor(); if (SHOTS) await p2.screenshot({ path: `${SHOTS}/bullseye.png` });
  await p2.goto(`${BASE}/workouts`); await p2.getByText("Weekly sets per muscle").waitFor(); if (SHOTS) await p2.screenshot({ path: `${SHOTS}/workouts.png` });
  // Edit answers without restarting: change training days 3→5 and confirm the programme is re-tailored and persisted.
  await p2.goto(`${BASE}/settings`); await p2.getByRole("link", { name: "Edit my answers" }).click(); await p2.waitForURL("**/onboarding/?edit=1");
  await p2.getByLabel("Preferences").click(); await p2.getByText("Days per week you can train").waitFor();
  await p2.getByRole("button", { name: "5", exact: true }).first().click();
  await p2.reload(); await p2.getByText("Editing your answers").waitFor(); // unsaved edit survives closing
  await p2.getByRole("button", { name: "Save changes now" }).click(); await p2.waitForURL("**/dashboard**");
  await p2.reload(); await p2.goto(`${BASE}/workouts`); await p2.getByText("5 days/week").waitFor();
  const hist = await p2.evaluate(() => JSON.parse(localStorage.getItem("apex-fitness-v1")).state.sessions.length); if (hist < 1) throw new Error("history lost on edit");
  console.log("✓ edit answers re-tailors plan, keeps history, persists");
  await p2.goto(`${BASE}/settings`); await p2.getByRole("button", { name: "Start over completely" }).click(); await p2.getByPlaceholder("RESET").fill("RESET");
  await p2.getByRole("button", { name: "Delete all data and restart" }).click(); await p2.waitForURL("**/onboarding**");
  const left = await p2.evaluate(() => JSON.parse(localStorage.getItem("apex-fitness-v1")).state.sessions.length); if (left !== 0) throw new Error("reset failed");
  console.log("✓ reset wipes data");
});
await b.close();
if (errors.length) { console.log("Console errors:", errors); process.exit(1); }
console.log("E2E PASSED");
