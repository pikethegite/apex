import type { Equipment, Gym } from "./types";
import { ALL_EQUIPMENT } from "./exercises";

const FULL = ALL_EQUIPMENT.filter((e) => e !== "bodyweight");
const BASIC: Equipment[] = ["dumbbells", "barbell", "squat_rack", "bench", "adjustable_bench", "cable", "lat_pulldown", "seated_row", "leg_press", "leg_extension", "leg_curl", "treadmill", "bike", "pullup_bar"];
const BUDGET: Equipment[] = ["dumbbells", "smith", "cable", "chest_press", "pec_deck", "leg_press", "leg_extension", "leg_curl", "lat_pulldown", "seated_row", "assisted_pullup", "shoulder_press_machine", "lateral_raise_machine", "bicep_curl_machine", "tricep_machine", "adjustable_bench", "treadmill", "stairmaster", "bike", "rower"];
const HOME: Equipment[] = ["dumbbells", "adjustable_bench", "bands", "pullup_bar"];

/**
 * SAMPLE gym directory (fictional names) so search/branch selection works offline.
 * Production: replace `searchGyms` with a Places API lookup (server-side key) and store
 * crowd-sourced equipment lists in the gym_locations / gym_equipment tables.
 */
export const SAMPLE_GYMS: Gym[] = [
  { id: "ironworks-ldn-shoreditch", name: "IronWorks Gym (sample)", branch: "Shoreditch", city: "London", country: "UK", equipment: FULL },
  { id: "ironworks-man-central", name: "IronWorks Gym (sample)", branch: "Manchester Central", city: "Manchester", country: "UK", equipment: FULL },
  { id: "pulse-ldn-kx", name: "Pulse Fitness Club (sample)", branch: "King's Cross", city: "London", country: "UK", equipment: BUDGET },
  { id: "pulse-bham", name: "Pulse Fitness Club (sample)", branch: "Birmingham Bullring", city: "Birmingham", country: "UK", equipment: BUDGET },
  { id: "forge-nyc-soho", name: "The Forge Strength (sample)", branch: "SoHo", city: "New York", country: "USA", equipment: BASIC.concat(["kettlebells"]) },
  { id: "forge-la", name: "The Forge Strength (sample)", branch: "Venice", city: "Los Angeles", country: "USA", equipment: FULL },
  { id: "summit-syd", name: "Summit 24/7 (sample)", branch: "Surry Hills", city: "Sydney", country: "Australia", equipment: BUDGET.concat(["barbell", "squat_rack", "bench"]) },
  { id: "summit-tor", name: "Summit 24/7 (sample)", branch: "Downtown", city: "Toronto", country: "Canada", equipment: BUDGET },
  { id: "kinetic-dxb", name: "Kinetic Performance (sample)", branch: "Dubai Marina", city: "Dubai", country: "UAE", equipment: FULL },
  { id: "home", name: "Home gym", branch: "Dumbbells + bench + bands", city: "—", country: "—", equipment: HOME },
  { id: "hotel", name: "Hotel / travel", branch: "Bodyweight & bands", city: "—", country: "—", equipment: ["bands"] },
];
export function searchGyms(q: string, extra: Gym[] = []) {
  const s = q.toLowerCase().trim();
  const all = [...extra, ...SAMPLE_GYMS];
  return s ? all.filter((g) => `${g.name} ${g.branch} ${g.city} ${g.country}`.toLowerCase().includes(s)) : all;
}
