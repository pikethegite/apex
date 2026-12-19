"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { FoodEntry, Gym, Habit, Measurement, Profile, Program, Recipe, Session, WeighIn, Workout } from "./types";
import type { WeeklyReport } from "./analysis";
import { buildProgram, calcTargets } from "./engine";

/**
 * All user data is persisted to the device (localStorage) after every change, so closing
 * the app never loses progress. The shape mirrors the Postgres schema in supabase/schema.sql
 * so a cloud sync adapter can be added without touching UI code.
 */
export interface State {
  profile: Profile | null; program: Program | null; kcalAdjust: number;
  sessions: Session[]; active: Session | null; activePlan: Workout | null;
  food: FoodEntry[]; weights: WeighIn[]; measures: Measurement[]; photos: { id: string; date: string; dataUrl: string }[];
  habits: Habit[]; recipes: Recipe[]; favourites: string[]; customWorkouts: Workout[];
  reports: WeeklyReport[]; customGyms: Gym[]; theme: "dark" | "light"; reminders: boolean;
  set: (p: Partial<State>) => void;
  completeOnboarding: (p: Profile) => void;
  reset: () => void;
}
const initial = {
  profile: null, program: null, kcalAdjust: 0, sessions: [], active: null, activePlan: null, food: [], weights: [], measures: [], photos: [],
  habits: [], recipes: [], favourites: [], customWorkouts: [], reports: [], customGyms: [], theme: "dark" as const, reminders: false,
};

export const useApp = create<State>()(persist((set) => ({
  ...initial,
  set: (p) => set(p),
  completeOnboarding: (p) => set({
    profile: p, program: buildProgram(p),
    weights: [{ date: new Date().toISOString().slice(0, 10), kg: p.weightKg }],
    measures: Object.keys(p.measurements).length ? [{ date: new Date().toISOString().slice(0, 10), values: p.measurements }] : [],
  }),
  reset: () => set({ ...initial }),
}), { name: "apex-fitness-v1", storage: createJSONStorage(() => ((globalThis as { __apexStorage?: Storage }).__apexStorage ?? localStorage)), version: 1 }));

export const useTargets = () => {
  const p = useApp((s) => s.profile); const adj = useApp((s) => s.kcalAdjust);
  return p ? calcTargets(p, adj) : null;
};

/** Zustand's persist rehydrates async; gate UI until it has loaded to avoid redirect flashes. */
import { useEffect, useState } from "react";
export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => { const u = useApp.persist.onFinishHydration(() => setH(true)); setH(useApp.persist.hasHydrated()); return u; }, []);
  return h;
}
