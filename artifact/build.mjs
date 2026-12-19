// Builds the Claude-artifact version of Apex into artifact/dist/index.html (one self-contained page).
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "artifact/dist"); mkdirSync(out, { recursive: true });
const r = await build({
  entryPoints: [path.join(root, "artifact/main.tsx")], bundle: true, write: false, format: "iife", minify: true, target: "es2020",
  jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, legalComments: "none",
  alias: { "next/link": path.join(root, "artifact/shims/link.tsx"), "next/navigation": path.join(root, "artifact/shims/navigation.ts"), "@": root },
});
const js = r.outputFiles[0].text;
writeFileSync(path.join(out, "in.css"), `@import "tailwindcss" source(none);\n@source "../../app";\n@source "../../components";\n@source "../../artifact";\n` + readFileSync(path.join(root, "app/globals.css"), "utf8").replace('@import "tailwindcss";', ""));
execSync(`npx @tailwindcss/cli -i ${out}/in.css -o ${out}/out.css --minify`, { stdio: "inherit", cwd: root });
const css = readFileSync(path.join(out, "out.css"), "utf8");
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Apex personal trainer</title>
<meta name="claude:search" content="Apex is a personal fitness trainer app: guided onboarding builds a training plan, workouts are tracked set by set, and food, weight, body measurements and progress photos are logged. It has a dark interface with a lime accent, charts, a goal bullseye and a training calendar. Similar to a gym workout tracker or calorie counter.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap">
<style>${css}</style></head><body class="min-h-screen"><div id="root"><div style="min-height:100vh;display:grid;place-items:center;color:#8b919c;font-family:system-ui">Loading Apex…</div></div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
writeFileSync(path.join(out, "index.html"), html);
console.log("built", (html.length / 1024).toFixed(0) + " KB");
