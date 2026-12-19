export type Sex = "male" | "female";
export type Level = "beginner" | "intermediate" | "advanced";
export type Goal =
  | "build_muscle" | "lose_fat" | "gain_weight" | "strength"
  | "endurance" | "general_fitness" | "athletic" | "recomp";
export type Split = "ppl" | "upper_lower" | "full_body" | "bro" | "strength" | "hypertrophy" | "auto";
export type EquipPref = "machines" | "pure_machines" | "free_weights" | "both" | "bodyweight" | "everything";
export type Equipment =
  | "dumbbells" | "barbell" | "smith" | "cable" | "chest_press" | "pec_deck" | "leg_press"
  | "hack_squat" | "leg_extension" | "leg_curl" | "lat_pulldown" | "seated_row"
  | "assisted_pullup" | "shoulder_press_machine" | "incline_press_machine" | "lateral_raise_machine" | "bicep_curl_machine" | "tricep_machine" | "squat_rack" | "bench" | "adjustable_bench"
  | "kettlebells" | "bands" | "treadmill" | "stairmaster" | "bike" | "rower" | "pullup_bar" | "bodyweight";

export type Muscle =
  | "chest_upper" | "chest_mid" | "chest_lower" | "front_delts" | "side_delts" | "rear_delts"
  | "lats" | "upper_back" | "traps" | "lower_back" | "biceps" | "triceps" | "forearms"
  | "quads" | "hamstrings" | "glutes" | "calves" | "adductors" | "abs" | "obliques" | "cardio";

export interface Profile {
  firstName: string; age: number; sex: Sex; heightCm: number; weightKg: number;
  targetWeightKg?: number; country: string; units: "metric" | "imperial";
  activity: "sedentary" | "light" | "moderate" | "very" | "athlete";
  steps: number; sleepHours: number;
  physiqueNow: string; physiqueGoal: string; photoDataUrl?: string;
  measurements: Partial<Record<MeasureKey, number>>; improveAreas: string;
  goals: Goal[]; primaryGoal: Goal; secondaryGoal?: Goal; focusMuscles: string[];
  deadlineEvent: string; timeline: 1 | 3 | 6 | 9 | 12 | 0;
  trainedConsistently: boolean; yearsTraining: number; currentDays: number;
  knowsMachines: boolean; knowsFreeWeights: boolean;
  strength: "none" | "novice" | "moderate" | "strong"; familiarExercises: string;
  gymId?: string; equipPref: EquipPref; equipment: Equipment[];
  daysPerWeek: number; sessionMinutes: number; intensityPref: "short" | "long";
  likesHeavy: boolean; likesCardio: boolean; dislikedExercises: string[]; enjoyedExercises: string[];
  structured: boolean; split: Split;
  injuries: string; pain: string; restrictions: string; conditions: string; clinicianLimits: string;
  injuryFlags: InjuryFlag[];
  eatingPattern: string; weightDirection: "lose" | "maintain" | "gain";
  diet: "omnivore" | "vegetarian" | "vegan" | "pescatarian" | "mediterranean";
  dietStyle: "high_protein" | "balanced";
  allergies: string[]; avoidFoods: string[]; mealsPerDay: number; cooks: boolean;
  budget: "low" | "medium" | "high"; currentProteinG: number; tracksCalories: boolean;
  trackMode: "macros" | "cal_protein";
  createdAt: string;
}
export type InjuryFlag = "shoulder" | "lower_back" | "knee" | "elbow" | "wrist" | "hip" | "neck";
export type MeasureKey = "waist" | "chest" | "arm" | "thigh" | "hips";

export interface Exercise {
  id: string; name: string; primary: Muscle[]; secondary: Muscle[];
  equipment: Equipment[]; kind: "compound" | "isolation" | "cardio";
  pattern: string; level: Level; stress: InjuryFlag[];
  instructions: string[]; cues: string[]; mistakes: string[];
  repRange: [number, number];
}

export interface PlannedExercise {
  uid: string; exerciseId: string; sets: number; repMin: number; repMax: number;
  restSec: number; rir: number; note?: string;
}
export interface Workout {
  id: string; name: string; focus: string; muscles: Muscle[];
  exercises: PlannedExercise[]; estMinutes: number; reasoning: string[];
}
export interface Program {
  id: string; split: Split; daysPerWeek: number; createdAt: string;
  days: Workout[]; schedule: number[]; // weekday (0=Sun) per day index
  rationale: string[];
}
export interface SetLog { weight: number; reps: number; done: boolean; rir?: number; note?: string }
export interface ExerciseLog { exerciseId: string; sets: SetLog[]; target?: { repMin: number; repMax: number } }
export interface Session {
  id: string; workoutName: string; startedAt: string; finishedAt?: string;
  exercises: ExerciseLog[]; notes?: string; feeling?: number;
}
export interface FoodEntry {
  id: string; date: string; meal: "breakfast" | "lunch" | "dinner" | "snacks" | "drinks";
  name: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; source: string;
}
export interface WeighIn { date: string; kg: number }
export interface Measurement { date: string; values: Partial<Record<MeasureKey, number>> }
export interface Habit { date: string; sleep?: number; waterL?: number; steps?: number; energy?: number; soreness?: number }
export interface Recipe {
  id: string; title: string; ingredients: { name: string; grams: number }[];
  steps: string[]; kcal: number; protein: number; carbs: number; fat: number; tags: string[];
}
export interface Gym { id: string; name: string; city: string; country: string; branch: string; equipment: Equipment[]; custom?: boolean }
export interface Targets { kcal: number; protein: number; carbs: number; fat: number; fibre: number; waterL: number; tdee: number; bmr: number; notes: string[] }
