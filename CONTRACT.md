# Workout Tracker v2 — Architecture & Parallel Slice Contract

This document defines the shared foundation on branch `react-rewrite` so parallel feature workers can build in separate git worktrees without merge conflicts.

## Stack & Bundle Size Budget
- **Framework:** React JSX + hooks, aliased to **Preact (`preact/compat`)** in `vite.config.js` (1 runtime dependency: `preact`).
- **Build & Test:** Vite 6 + Vitest 3. Zero UI kits, zero CSS frameworks, zero backend.
- **PWA / Pages:** Static output in `dist/` with `base: './'`, hand-rolled network-first `public/sw.js`, and committed GitHub Pages workflow at `.github/workflows/deploy.yml`.
- **Bundle Size Budget:**
  - Target total JS: **< 60 KB raw** (current Phase 1: **56.5 KB raw / 20.0 KB gzipped**, vs baseline 81.0 KB raw / 25.6 KB gzipped).
  - Do **not** add heavy libraries (no chart libs like Chart.js/Recharts, no date libs like Moment/Day.js, no component kits). Use native SVG, `src/lib/logic.js`, and `src/styles/app.css`.
  - Keep FCP/LCP **≥ 20% faster** than baseline (`PERF.md`).

## Commands
```bash
npm install        # install dependencies
npm run dev        # Vite dev server on http://localhost:5174
npm test           # Vitest unit tests (logic + storage/migration)
npm run build      # Production build to dist/ (CSS inlined into index.html)
npm run preview    # Serve dist/ locally on http://localhost:4173
```

## Folder Layout
```
src/
  main.jsx                 # Entry point + SW registration
  App.jsx                  # WorkoutProvider + 5-tab shell
  styles/app.css           # Design tokens (light/dark) + shared primitives
  lib/
    logic.js               # Pure domain logic ported verbatim from main (ESM)
    storage.js             # localStorage ('workout-tracker-v1') + v1->v2 migration + backup
    format.js              # Date, number, set, and target formatting
  store/
    useWorkoutStore.jsx    # Context store + all state mutators
  components/
    BottomNav.jsx          # 5-tab bottom bar (Workout, History, Progress, Plan, More)
    BottomSheet.jsx        # Accessible modal bottom sheet
    Toast.jsx              # Status toast
    PlaceholderCard.jsx    # Placeholder card for unbuilt Phase 2 slices
  features/
    workout/               # Core logging flow (Phase 1 complete)
    templates/             # Slice 1
    screenshot-plan/       # Slice 2
    plate-calculator/      # Slice 3
    body-metrics/          # Slice 4
    exercise-notes/        # Slice 5
    history/               # Slice 6
    progress/              # Slice 7
    plan/                  # Slice 8
    notes-import/          # Slice 9
    backup/                # Slice 10
    more/                  # More hub routing to sub-views
```

## Data Continuity & Storage Contract (`src/lib/storage.js`)
- **Key:** `workout-tracker-v1` (unchanged from v1 so existing users keep all data on the same origin).
- **Schema Version:** `2`. `loadState()` reads v1 payloads (missing `schemaVersion`) without altering `workouts`, superset tags (`g`, `n`), `plan`, `overrides`, `custom`, `draft`, `unit`, or `restAlert`, and initializes new v2 fields cleanly.
- **Corrupt-data guard:** If `JSON.parse` fails, `loadFailed = true` prevents `saveState()` from overwriting unreadable storage.
- **Backup compatibility:** `restoreBackup(raw, currentState)` validates `app === 'workout-tracker'` via `cleanBackup()` so **legacy v1 backup JSON files** and **v2 backup JSON files** both restore cleanly.

### State Shape
```ts
interface WorkoutState {
  schemaVersion: 2;
  unit: 'lb' | 'kg';
  custom: { name: string; kind: 'weight' | 'body' | 'cardio' }[];
  workouts: {
    id: string;
    date: string;        // YYYY-MM-DD
    at: number;          // epoch ms
    dur?: number;        // seconds
    label?: string;
    ex: {
      name: string;
      g?: string;        // superset letter A-Z
      n?: number;        // superset position 1-9
      sets: { w: number | null; r: number | null; m: number | null; d: number | null; u: 'lb' | 'kg' }[];
    }[];
  }[];
  plan: { label: string; since?: string; ex: { name: string; sets: string; w: string; r: string; m: string; d: string }[] }[]; // 7 items, Mon..Sun
  overrides: Record<string, { skip: true } | PlanDay>;
  draft: DraftWorkout | null;
  lastBackup: string | null;
  planChanged: boolean;
  restAlert: number;     // seconds; 0 = off

  // New v2 fields:
  templates: { id: string; name: string; updatedAt: number; ex: { name: string; sets: number; g?: string; n?: number; target?: Record<string, number> }[] }[];
  bodyMetrics: { id: string; date: string; unit: 'lb' | 'kg'; weight?: number; waist?: number; chest?: number; arms?: number; thighs?: number; bodyFat?: number; note?: string }[];
  exerciseNotes: Record<string, string>;
  plans: { id: string; name: string; source?: string; createdAt: number; days: PlanDay[] }[];
}
```

## Store API (`useWorkoutStore()`)
All slices read `state` and call mutators from `useWorkoutStore()`:
- **Selectors / helpers:** `state`, `allExercises`, `kindOf(name)`, `getHint(ex, setIdx, field)`, `resolveSet(ex, setIdx)`, `toast(msg)`, `toastMsg`
- **Workout logging:** `startDraft(names?, label?)`, `startPlan(date?)`, `startFromTemplate(template)`, `updateDraftDate(date)`, `startWorkoutTimer()`, `cycleRestAlert()`, `addExerciseToDraft(name)`, `removeExerciseFromDraft(exIdx)`, `addSetToDraft(exIdx)`, `removeSetFromDraft(exIdx, setIdx)`, `updateSetField(exIdx, setIdx, field, value)`, `toggleSetDone(exIdx, setIdx)`, `groupDraftSupersets(indexes)`, `ungroupDraftSuperset(letter)`, `finishWorkout()`, `discardDraft()`, `addCustomExercise(name, kind)`, `deleteWorkout(id)`
- **Settings:** `setUnit(unit)`, `setRestAlert(sec)`
- **Templates:** `saveTemplate(tpl)`, `deleteTemplate(id)`
- **Body metrics:** `addBodyMetric(entry)`, `deleteBodyMetric(id)`
- **Exercise notes:** `setExerciseNote(name, note)`
- **Plan & named plans:** `savePlanDay(dayIndex, dayObj)`, `saveOverride(date, overrideObj)`, `saveNamedPlan(namedPlan)`, `deleteNamedPlan(id)`
- **Imports & backup:** `importWorkouts(list)`, `exportBackupData()`, `restoreBackupData(raw)`

## Component & Styling Conventions
- Write standard React functional components (`.jsx`) using hooks from `react`.
- Reuse CSS classes from `src/styles/app.css` (`.card`, `.btn`, `.btn.primary`, `.btn.bad`, `.row`, `.head`, `.section`, `.muted`, `.small`, `.seg`, `.list-row`, `.badge`, `.chip`, `.link`).
- Use `BottomSheet` for modals/pickers and `toast()` for confirmations.
- Do not modify `src/App.jsx`, `src/store/useWorkoutStore.jsx`, or `src/lib/storage.js` inside feature slices unless coordinated.

---

## Feature Slices & File Ownership

### 1. Templates (`templates`)
- **Goal:** Create, edit, delete, and launch reusable workout templates (including supersets) from the Workout tab, plus "Save as template" from a finished or active workout.
- **Entry point:** `TemplatesSection` rendered inside `WorkoutTab`.
- **Owned files:** `src/features/templates/*`, `tests/templates.test.js`

### 2. Screenshot-to-Plan Import (`screenshot-plan`)
- **Goal:** Upload a workout plan screenshot, extract/edit days & exercises (via client-side OCR/parsing or structured guided editor with image preview), and save as a weekly Plan or Templates.
- **Entry point:** `ScreenshotPlanView({ onBack })` routed from `MoreTab`.
- **Owned files:** `src/features/screenshot-plan/*`, `tests/screenshot-plan.test.js`

### 3. Plate Calculator (`plate-calculator`)
- **Goal:** Interactive barbell plate calculator supporting lb/kg, bar weight selector (45/35/20/15), and visual per-side plate breakdown.
- **Entry point:** `PlateCalculatorView({ onBack })` routed from `MoreTab`.
- **Owned files:** `src/features/plate-calculator/*`, `tests/plate-calculator.test.js`

### 4. Body Weight & Measurements (`body-metrics`)
- **Goal:** Log body weight, waist, chest, arms, thighs, body fat %, and notes; list entries and show a lightweight SVG trend line.
- **Entry point:** `BodyMetricsView({ onBack })` routed from `MoreTab`.
- **Owned files:** `src/features/body-metrics/*`, `tests/body-metrics.test.js`

### 5. Exercise Notes & Form Cues (`exercise-notes`)
- **Goal:** Inline view/edit of per-exercise notes (seat height, grip, cues) displayed on `ExerciseCard` and `SupersetCard` whenever that exercise is loaded.
- **Entry point:** `ExerciseNoteBadge({ exerciseName, note })` rendered inside `ExerciseCard` and `SupersetCard`.
- **Owned files:** `src/features/exercise-notes/*`, `tests/exercise-notes.test.js`

### 6. History (`history`)
- **Goal:** Full workout history list with search/filter, expandable workout details, superset badges, edit-in-draft, and delete with confirmation.
- **Entry point:** `HistoryTab` routed from `App.jsx`.
- **Owned files:** `src/features/history/*`, `tests/history.test.js`

### 7. Progress (`progress`)
- **Goal:** Port exercise progress SVG charts (top weight, est. 1RM, volume, reps, totalReps, minutes, distance), date range selector, and week streak / weekly count tiles using `src/lib/logic.js`.
- **Entry point:** `ProgressTab` routed from `App.jsx`.
- **Owned files:** `src/features/progress/*`, `tests/progress.test.js`

### 8. Plan (`plan`)
- **Goal:** Port weekly routine editor (Mon–Sun), monthly calendar grid with done/planned/missed/skipped dots, one-off date overrides, and switching between saved `plans`.
- **Entry point:** `PlanTab` routed from `App.jsx`.
- **Owned files:** `src/features/plan/*`, `tests/plan.test.js`

### 9. Notes Import (`notes-import`)
- **Goal:** Port Apple Notes paste & `.txt` file import using `parseNotes()` from `src/lib/logic.js`, editable preview with unreadable-line warnings, and **Save to History** / **Log this now** actions.
- **Entry point:** `NotesImportView({ onBack })` routed from `MoreTab`.
- **Owned files:** `src/features/notes-import/*`, `tests/notes-import.test.js`

### 10. Backup & Restore (`backup`)
- **Goal:** Port JSON backup download/Web Share and file restore (supporting both v1 and v2 backup files) plus 30-day / plan-changed backup reminder status.
- **Entry point:** `BackupView({ onBack })` routed from `MoreTab`.
- **Owned files:** `src/features/backup/*`, `tests/backup.test.js`

---

## Phase 2 shell mount points (branch `rw-shell`)

The shell now has four tabs, **Log, Plan, Progress, History**, plus a settings gear in the Log header. The More tab is gone. UX reference: `docs/ux-spec.md`.

| Slice | Mount point | Contract |
| --- | --- | --- |
| 1 templates | Log screen, `<TemplatesSection />` in `src/features/workout/WorkoutTab.jsx` | Keep the named export `TemplatesSection`. Rendered under the New Workout button. |
| 8 plan | Tab `plan`, lazy `src/features/plan/PlanTab.jsx`, wrapped in `<div data-mount="plan">` | Keep the named export `PlanTab`. Owns the Templates/Week segments. |
| 2 screenshot-plan | Reached from Plan | Keep `ScreenshotPlanView({ onBack })`. Import it from Plan (lazy import keeps it out of the startup bundle). |
| 9 notes-import | Reached from Plan | Keep `NotesImportView({ onBack })`, lazy. |
| 7 progress | Tab `progress`, lazy `src/features/progress/ProgressTab.jsx`, `<div data-mount="progress">` | Keep `ProgressTab`. Add Lifts/Body segments here. |
| 4 body-metrics | Body segment inside Progress | Keep `BodyMetricsView`; it may drop the `onBack` prop when embedded. |
| 6 history | Tab `history`, lazy `src/features/history/HistoryTab.jsx`, `<div data-mount="history">` | Keep `HistoryTab`. |
| 10 backup | Settings gear -> **Backup & Restore**, lazy `src/features/backup/BackupView.jsx`, `<div data-mount="backup">` | Keep `BackupView({ onBack })`. `onBack` returns to Settings. |
| 5 exercise-notes | `<ExerciseNoteBadge exerciseName note />` in `ExerciseCard.jsx` and `SupersetCard.jsx` | Keep that export and prop names. |
| 3 plate-calculator | Done in the shell: `PlateSheet` bottom sheet from any weight field's **Plates** button, plus Settings -> Plate calculator | `src/lib/plates.js` holds the math and settings (`workout-tracker-plates-v1`). |

Shared pieces:
- `BottomSheet({ open, title, onClose, children })` in `src/components/BottomSheet.jsx` is the one sheet for all slices.
- Design tokens and primitives live in `src/styles/app.css`. Tap targets are at least 44px. Dark mode follows `prefers-color-scheme`.
- Set rows are `Set | Previous | lb | Reps | ✓` via `src/features/workout/SetRows.jsx`.
- The active workout is full screen (`.active-workout`). Minimize shows `ResumeBar` above the tabs.
- The rest timer is the compact `.rest-bar` at the bottom of the active workout.
- Tabs other than Log, plus Settings, plates, and backup, are lazy chunks. Keep heavy code (OCR, charts) behind `import()` so the startup bundle stays under 60 KB raw.
- `niceDay(s)` without options avoids `Intl` on startup. Pass options only when a different format is needed.
