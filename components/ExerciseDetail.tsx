"use client";
import { X, Heart } from "lucide-react";
import { EX_BY_ID, MUSCLE_LABEL, EQUIPMENT_LABEL } from "@/lib/exercises";
import { alternatives, availableEquip, classifyLevel } from "@/lib/engine";
import { exerciseTrend } from "@/lib/analysis";
import { useApp } from "@/lib/store";
import { Badge, MuscleMap } from "./ui";

export function ExerciseDetail({ id, onClose, onPick }: { id: string; onClose: () => void; onPick?: (id: string) => void }) {
  const s = useApp(); const p = s.profile!; const ex = EX_BY_ID[id]; if (!ex) return null;
  const fav = s.favourites.includes(id);
  const alts = alternatives(id, { eq: availableEquip(p), level: classifyLevel(p), injuries: p.injuryFlags, disliked: p.dislikedExercises, enjoyed: p.enjoyedExercises });
  const trend = exerciseTrend(s.sessions, id);
  const risky = ex.stress.filter((x) => p.injuryFlags.includes(x));
  return <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm grid place-items-end md:place-items-center" onClick={onClose}>
    <div className="card w-full md:max-w-2xl max-h-[90vh] overflow-auto p-6 rounded-b-none md:rounded-b-[20px]" onClick={(e) => e.stopPropagation()}>
      <div className="flex justify-between items-start gap-4">
        <div><h2 className="text-2xl font-black">{ex.name}</h2>
          <div className="flex flex-wrap gap-1 mt-2">{ex.primary.map((m) => <Badge key={m} tone="lime">{MUSCLE_LABEL[m]}</Badge>)}{ex.secondary.map((m) => <Badge key={m}>{MUSCLE_LABEL[m]}</Badge>)}</div></div>
        <div className="flex gap-2"><button aria-label="favourite" onClick={() => s.set({ favourites: fav ? s.favourites.filter((x) => x !== id) : [...s.favourites, id] })}><Heart className={fav ? "fill-lime text-lime" : "text-mute"} /></button><button onClick={onClose} aria-label="close"><X /></button></div>
      </div>
      {risky.length > 0 && <div className="mt-3 text-sm text-warn">This exercise loads your {risky.join(", ").replace("_", " ")}. Use it only if it's pain-free, or choose an alternative below.</div>}
      <div className="grid md:grid-cols-[auto_1fr] gap-6 mt-5">
        <div className="bg-panel2 rounded-2xl p-3 flex flex-col items-center"><MuscleMap primary={ex.primary} secondary={ex.secondary} size={150} /><div className="text-[10px] text-mute mt-1">Muscle diagram (video demos: see README)</div></div>
        <div className="space-y-4 text-sm">
          <div className="text-mute">Equipment: {ex.equipment.map((e) => EQUIPMENT_LABEL[e]).join(" + ")} · {ex.kind} · typical {ex.repRange[0]}–{ex.repRange[1]} {ex.kind === "cardio" ? "min" : "reps"}</div>
          <div><div className="font-semibold mb-1">How to</div><ol className="list-decimal pl-5 space-y-1 text-mute">{ex.instructions.map((x) => <li key={x}>{x}</li>)}</ol></div>
          <div><div className="font-semibold mb-1">Technique cues</div><ul className="space-y-1 text-mute">{ex.cues.map((x) => <li key={x}>✓ {x}</li>)}</ul></div>
          <div><div className="font-semibold mb-1">Common mistakes</div><ul className="space-y-1 text-mute">{ex.mistakes.map((x) => <li key={x}>✗ {x}</li>)}</ul></div>
          {ex.kind !== "cardio" && <div><div className="font-semibold mb-1">Choosing a starting weight</div><p className="text-mute">Warm up with 1–2 light sets. Pick a load you could lift for about 2–3 more reps than the target. If the last rep is quick and clean, go up next set. If form breaks down, go down.</p></div>}
        </div>
      </div>
      {trend.length > 0 && <div className="mt-5 text-sm"><div className="font-semibold mb-1">Your history</div><div className="flex gap-2 flex-wrap">{trend.slice(-8).map((t) => <span key={t.date} className="bg-panel2 rounded-lg px-2 py-1 text-xs">{t.date.slice(5)}: e1RM {t.e1rm} kg</span>)}</div></div>}
      <div className="mt-5"><div className="font-semibold text-sm mb-2">Alternatives with your equipment</div><div className="grid sm:grid-cols-2 gap-2">{alts.map((a) => <button key={a.id} onClick={() => onPick?.(a.id)} className={`bg-panel2 rounded-xl p-3 text-left text-sm ${onPick ? "hover:border-lime border border-transparent cursor-pointer" : ""}`}><div className="font-semibold">{a.name}</div><div className="text-xs text-mute">{a.equipment.map((e) => EQUIPMENT_LABEL[e]).join(", ")}</div>{onPick && <div className="text-xs text-lime mt-1">Use this instead</div>}</button>)}</div></div>
    </div>
  </div>;
}
