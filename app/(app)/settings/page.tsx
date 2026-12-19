"use client";
import { notice } from "@/components/Dialog";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { PageTitle } from "@/components/Shell";
import { Button, Card, Chip, Label } from "@/components/ui";
import { ALL_EQUIPMENT, EQUIPMENT_LABEL } from "@/lib/exercises";
import { searchGyms } from "@/lib/gyms";
import { buildProgram, calcTargets, detectInjuryFlags } from "@/lib/engine";
import { KNOWLEDGE, DISCLAIMER } from "@/lib/knowledge";
import type { Profile } from "@/lib/types";
import Link from "next/link";
import { Pencil, RotateCcw, Download, Upload, Bell, Sun, Moon, AlertTriangle } from "lucide-react";

export default function Settings() {
  const s = useApp(); const p = s.profile!; const router = useRouter();
  const [gq, setGq] = useState(""); const [confirmText, setConfirmText] = useState(""); const [showReset, setShowReset] = useState(false);
  const setP = (patch: Partial<Profile>, rebuild = false) => { const np = { ...p, ...patch }; s.set({ profile: np, ...(rebuild ? { program: buildProgram(np) } : {}) }); };
  const exportData = async () => { const { set: _a, completeOnboarding: _b, reset: _c, ...data } = useApp.getState();
    if ((globalThis as { __apexStorage?: unknown }).__apexStorage) { try { await navigator.clipboard.writeText(JSON.stringify(data)); notice("Backup copied. Paste it into a note or file to keep it safe."); } catch { notice("Couldn't copy the backup here."); } return; }
    const b = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `apex-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
  const importData = (f?: File) => { if (!f) return; f.text().then((txt) => { try { const d = JSON.parse(txt); if (!d.profile) throw 0; s.set(d); notice("Backup restored."); } catch { notice("That file isn't a valid Apex backup."); } }); };
  const notify = async () => { if (!("Notification" in window) || (globalThis as { __apexStorage?: unknown }).__apexStorage) return notice("Notifications aren't supported in this browser."); const r = await Notification.requestPermission(); s.set({ reminders: r === "granted" }); if (r === "granted") new Notification("Apex reminders on", { body: "We'll remind you on training days when the app is open." }); };
  return <>
    <PageTitle title="Profile & Settings" />
    <div className="grid lg:grid-cols-2 gap-4">
      <Card className="space-y-4 lg:col-span-2 border-lime/30"><div className="flex items-center justify-between gap-3 flex-wrap"><div><div className="font-bold">Edit my answers</div><div className="text-sm text-mute">Change anything from your assessment (goals, body stats, gym, schedule, injuries, diet) without starting over. Your programme, calories, protein, timeline and Bullseye are re-tailored, and your history is kept.</div></div><Link href="/onboarding?edit=1"><Button><Pencil size={16} />Edit my answers</Button></Link></div></Card>
      <Card className="space-y-4"><div className="font-bold">Quick edits</div><div className="text-xs text-mute -mt-2">Changes save instantly and update your plan.</div>
        <div className="grid grid-cols-2 gap-3">{([["firstName", "Name", "text"], ["age", "Age", "number"], ["heightCm", "Height (cm)", "number"], ["weightKg", "Starting weight (kg)", "number"], ["targetWeightKg", "Target weight (kg)", "number"], ["daysPerWeek", "Training days / week", "number"], ["sessionMinutes", "Session length (min)", "number"], ["steps", "Daily steps", "number"]] as const).map(([k, l, ty]) =>
          <div key={k}><Label>{l}</Label><input type={ty} defaultValue={(p[k] as string | number | undefined) ?? ""} onBlur={(e) => setP({ [k]: ty === "number" ? (e.target.value ? +e.target.value : undefined) : e.target.value } as Partial<Profile>, k === "daysPerWeek" || k === "sessionMinutes" || k === "weightKg" || k === "targetWeightKg")} /></div>)}</div>
        <div><Label>Weight direction</Label><div className="flex gap-2">{(["lose", "maintain", "gain"] as const).map((d) => <Chip key={d} active={p.weightDirection === d} onClick={() => setP({ weightDirection: d })}>{d}</Chip>)}</div></div>
        <div><Label>Injuries / limitations</Label><textarea rows={2} defaultValue={p.injuries} onBlur={(e) => setP({ injuries: e.target.value, injuryFlags: detectInjuryFlags(`${e.target.value} ${p.pain} ${p.restrictions}`) }, true)} /><div className="text-xs text-mute mt-1">Protected: {p.injuryFlags.join(", ") || "none"}</div></div>
        <div className="text-xs text-mute">Calories {calcTargets(p, s.kcalAdjust).kcal} · Protein {calcTargets(p).protein} g. Updates when your profile changes.</div>
      </Card>

      <Card className="space-y-4"><div className="font-bold">Gym & equipment</div>
        <input placeholder="Switch gym: search…" value={gq} onChange={(e) => setGq(e.target.value)} />
        {gq && <div className="space-y-1 max-h-40 overflow-auto">{searchGyms(gq, s.customGyms).map((g) => <button key={g.id} className="w-full text-left bg-panel2 rounded-lg px-3 py-2 text-sm" onClick={() => { setP({ gymId: g.id, equipment: g.equipment }, true); setGq(""); }}>{g.name} · {g.branch}</button>)}</div>}
        <div className="text-sm text-mute">Current: {[...searchGyms("", s.customGyms)].find((g) => g.id === p.gymId)?.name ?? "Custom equipment"}</div>
        <div className="flex flex-wrap gap-1.5">{ALL_EQUIPMENT.filter((e) => e !== "bodyweight").map((e) => <Chip key={e} active={p.equipment.includes(e)} onClick={() => setP({ equipment: p.equipment.includes(e) ? p.equipment.filter((x) => x !== e) : [...p.equipment, e] }, true)}>{EQUIPMENT_LABEL[e]}</Chip>)}</div>
        <div className="text-xs text-mute">Your programme updates automatically when equipment changes. Unavailable exercises are swapped for equivalents.</div>
      </Card>

      <Card className="space-y-3"><div className="font-bold">App</div>
        <div className="flex gap-2"><Chip active={s.theme === "dark"} onClick={() => s.set({ theme: "dark" })}><Moon size={12} className="inline" /> Dark</Chip><Chip active={s.theme === "light"} onClick={() => s.set({ theme: "light" })}><Sun size={12} className="inline" /> Light</Chip></div>
        <Button variant="soft" size="sm" onClick={notify}><Bell size={14} />{s.reminders ? "Reminders enabled" : "Enable workout reminders"}</Button>
        <div className="text-xs text-mute">Your progress saves automatically on this device after every change, so it's all there when you reopen the app. Use backup to move it to another device.</div>
        <div className="flex gap-2"><Button variant="soft" size="sm" onClick={exportData}><Download size={14} />Export backup</Button><label className="inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold bg-panel2 border border-line cursor-pointer"><Upload size={14} />Restore<input type="file" accept="application/json" className="hidden" onChange={(e) => importData(e.target.files?.[0])} /></label></div>
      </Card>

      <Card className="space-y-3 border-bad/30"><div className="font-bold flex items-center gap-2"><RotateCcw size={16} />Restart</div>
        <p className="text-sm text-mute">Prefer to go through the whole questionnaire again from a blank form? Redo it and <b>keep</b> your history (workouts, weights, food), or start completely fresh.</p>
        <div className="flex gap-2 flex-wrap"><Button variant="soft" onClick={() => { localStorage.removeItem("apex-onboarding-draft"); s.set({ profile: null, program: null, kcalAdjust: 0 }); router.push("/onboarding"); }}>Redo assessment (keep history)</Button>
          <Button variant="danger" onClick={() => setShowReset(true)}>Start over completely</Button></div>
        {showReset && <div className="bg-bad/10 rounded-xl p-3 space-y-2"><div className="text-sm flex gap-2"><AlertTriangle size={16} className="text-bad shrink-0" />This permanently deletes everything on this device: profile, workouts, weights, food logs and photos. Consider exporting a backup first. Type <b>RESET</b> to confirm.</div>
          <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESET" /><Button variant="danger" disabled={confirmText !== "RESET"} onClick={() => { s.reset(); localStorage.removeItem("apex-onboarding-draft"); router.push("/onboarding"); }}>Delete all data and restart</Button></div>}
      </Card>

      <Card className="lg:col-span-2"><details><summary className="font-bold cursor-pointer">Evidence base ({KNOWLEDGE.length} principles)</summary><div className="grid md:grid-cols-2 gap-3 mt-3">{KNOWLEDGE.map((k) => <div key={k.id} className="bg-panel2 rounded-xl p-3 text-sm"><div className="flex justify-between"><span className="font-semibold">{k.topic}</span><span className={`text-xs ${k.evidence === "strong" ? "text-lime" : k.evidence === "moderate" ? "text-warn" : "text-mute"}`}>{k.evidence} evidence</span></div><div className="text-mute text-xs mt-1">{k.rule}</div><div className="text-[10px] text-mute mt-1 italic">{k.source}</div></div>)}</div></details>
        <p className="text-xs text-mute mt-4">{DISCLAIMER}</p></Card>
    </div>
  </>;
}
