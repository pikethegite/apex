"use client";
import { useState } from "react";
import { PageTitle } from "@/components/Shell";
import { Card, Chip, Badge, MuscleMap } from "@/components/ui";
import { ExerciseDetail } from "@/components/ExerciseDetail";
import { EXERCISES, MUSCLE_LABEL, EQUIPMENT_LABEL } from "@/lib/exercises";
import { availableEquip, canDo } from "@/lib/engine";
import { useApp } from "@/lib/store";
import type { Muscle } from "@/lib/types";

const GROUPS: Record<string, Muscle[]> = { Chest: ["chest_upper", "chest_mid", "chest_lower"], Back: ["lats", "upper_back", "traps", "lower_back"], Shoulders: ["front_delts", "side_delts", "rear_delts"], Arms: ["biceps", "triceps", "forearms"], Legs: ["quads", "hamstrings", "calves", "adductors"], Glutes: ["glutes"], Core: ["abs", "obliques"], Cardio: ["cardio"] };
export default function Library() {
  const p = useApp((s) => s.profile)!; const favs = useApp((s) => s.favourites);
  const [q, setQ] = useState(""); const [g, setG] = useState<string>("All"); const [mine, setMine] = useState(true); const [open, setOpen] = useState<string | null>(null);
  const eq = availableEquip(p);
  const list = EXERCISES.filter((e) => (g === "All" || (g === "Favourites" ? favs.includes(e.id) : e.primary.some((m) => GROUPS[g].includes(m)))) && (!mine || canDo(e, eq)) && (e.name + e.primary.join(" ")).toLowerCase().includes(q.toLowerCase()));
  return <>
    <PageTitle title="Exercise Library" sub={`${EXERCISES.length} exercises with instructions, cues, common mistakes and alternatives`} />
    <div className="flex flex-col gap-3 mb-5"><input placeholder="Search exercises or muscles…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex flex-wrap gap-2">{["All", "Favourites", ...Object.keys(GROUPS)].map((x) => <Chip key={x} active={g === x} onClick={() => setG(x)}>{x}</Chip>)}<label className="flex items-center gap-2 text-sm ml-auto"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Only my equipment</label></div></div>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{list.map((e) => <Card key={e.id} className="p-4 cursor-pointer hover:border-lime/50 flex gap-3" onClick={() => setOpen(e.id)}>
      <div className="bg-panel2 rounded-xl p-1 shrink-0"><MuscleMap primary={e.primary} secondary={e.secondary} size={70} /></div>
      <div className="min-w-0"><div className="font-bold">{e.name}</div><div className="text-xs text-mute mt-0.5">{e.primary.map((m) => MUSCLE_LABEL[m]).join(", ")}</div><div className="text-xs text-mute mt-1">{e.equipment.map((x) => EQUIPMENT_LABEL[x]).join(" + ")}</div>
        <div className="mt-2 flex gap-1"><Badge>{e.level}</Badge>{e.stress.some((s) => p.injuryFlags.includes(s)) && <Badge tone="warn">caution</Badge>}</div></div></Card>)}
      {!list.length && <div className="text-mute">No matches.</div>}</div>
    {open && <ExerciseDetail id={open} onClose={() => setOpen(null)} />}
  </>;
}
