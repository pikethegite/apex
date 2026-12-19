# Apex: adaptive personal trainer

A working fitness coaching app built with Next.js 15, React 19, TypeScript, Tailwind v4, Zustand and Recharts. It needs no paid APIs or keys: all coaching logic runs in the app.

```bash
npm install
npm run dev                  # http://localhost:3000
npm test                     # engine unit tests
npm run build && npx next start -p 3100 & npm run e2e   # full browser journey
```

## What's in it
| Area | Where |
|---|---|
| Evidence base (20 principles with evidence strength and citations) | `lib/knowledge.ts`. Also shown in Settings → Evidence base |
| Onboarding A–J (validation, physique references, gym search, timeline realism check, assessment, **GENERATE MY PERSONAL FITNESS PLAN**) | `app/onboarding` |
| Edit answers later without restarting (re-tailors plan, keeps history) | Settings → **Edit my answers** (`/onboarding?edit=1`) |
| Workout engine: split choice, slot-based exercise selection by equipment, injuries, likes/dislikes and level; time budgeting; A/B day variation | `lib/engine.ts` |
| Substitution engine, volume/recovery warnings, double-progression load suggestions, muscle recovery | `lib/engine.ts` |
| 77-exercise library with instructions, cues, mistakes and a muscle diagram | `lib/exercises.ts`, `/library` |
| Live tracker: sets/reps/RIR/notes, rest timer, previous performance, PRs, volume; resumes after the app is closed | `/live` |
| Nutrition: Mifflin-St Jeor targets with safety floors, diary, food DB, barcode (Open Food Facts, free), "What can I eat?", weekly plan, swap one meal, shopping list | `lib/nutrition.ts`, `/nutrition` |
| Progress: 7-day rolling weight average, trend slope, measurements, private photo timeline and comparison, e1RM charts, habits | `/progress` |
| Weekly report: separates real stalls from poor logging, noise and poor recovery; calorie changes only on 3-week trends | `lib/analysis.ts` |
| The Bullseye: milestone rings, transparent weighted percentage, ETA, on-track status | `/bullseye` |
| Calendar: gym days, planned/missed sessions, PRs, weigh-ins, food, photos, streaks | `/calendar` |

## Saving progress
Every change is written to the device (localStorage) straight away. That includes onboarding answers in progress, unsaved edits and an unfinished workout, so closing the app loses nothing. Settings has **Export/Restore backup**, **Edit my answers**, **Redo assessment (keep history)** and **Start over completely**.

## What would need extra setup
- **Gym directory** is sample data with fictional names, plus manually added gyms. Real location search needs a Places API wired into `lib/gyms.ts#searchGyms`.
- **Cloud accounts/sync**: data currently stays on the device. `supabase/schema.sql` has the full production schema with row-level security on every user table. Connecting it means adding Supabase Auth and a sync adapter behind `lib/store.ts`. The store's shape already matches the schema.
- **Exercise video** isn't bundled. Each exercise shows a muscle diagram and written technique. Add licensed media through `exercises.media_url`.
- **Reminders** use browser notifications while the app is open. Push notifications in the background need a service worker and push service.
