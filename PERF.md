# Performance Benchmark (PERF.md)

## Method
- **Baseline commit SHA:** `790ec74c623783d0c38f1ddeaa0ec2a9930756d1` (`origin/main`, untouched plain JS app: `index.html`, `style.css`, `logic.js`, `app.js`)
- **Server:** Local Node.js static HTTP server (`127.0.0.1`) with `gzip` compression for text/JS/CSS assets (matching GitHub Pages) and `Cache-Control: no-cache`.
- **Lighthouse CLI:** Mobile form factor, simulated throttling (`--form-factor=mobile --throttling-method=simulate --only-categories=performance`), headless Chrome, **5 runs**, median reported.
- **Open-workout TTI:** Headless Chrome (`390×844`) via CDP with `Emulation.setCPUThrottlingRate({ rate: 4 })`, **5 runs**, median reported:
  - `navToOpenMs`: navigation start -> click primary **New Workout** button -> **Start Workout** button painted (`requestAnimationFrame`).
  - `clickToOpenMs`: click **New Workout** -> **Start Workout** button painted.

## Results (5-Run Medians)

| Metric | Baseline (`790ec74`) | React 19 + Vite | Preact (`preact/compat`) + Vite | Preact vs Baseline |
| --- | ---: | ---: | ---: | ---: |
| Lighthouse Performance Score | 100 | 100 | 100 | 0 |
| First Contentful Paint (FCP) | 1,052 ms | 602 ms (-42.8%) | **601 ms** | **-42.9% faster** |
| Largest Contentful Paint (LCP) | 1,202 ms | 602 ms (-49.9%) | **601 ms** | **-50.0% faster** |
| Total Blocking Time (TBT) | 0 ms | 0 ms | **0 ms** | 0 ms |
| Lighthouse TTI | 1,202 ms | 602 ms (-49.9%) | **601 ms** | **-50.0% faster** |
| Total JS Transferred (gzip) | 25.6 KB (25,615 B) | 82.3 KB (82,306 B) | **20.0 KB (19,969 B)** | **-22.0% smaller** |
| Total JS Resource Size (raw) | 81.0 KB (81,013 B) | 264.7 KB (264,748 B) | **56.5 KB (56,528 B)** | **-30.2% smaller** |
| Click-to-open Workout (4× CPU) | 22 ms | 19 ms (-13.6%) | **19 ms** | **-13.6% faster** |
| Cold Nav-to-open Workout (4× CPU) | 81 ms | 123 ms (+51.9%) | 103 ms | +27.2% |

## Why We Chose Preact (`preact/compat`)
1. **React 19** hit the FCP/LCP speed target (-43% to -50% via inlined CSS + single ES module), **but** blew past the JS size budget at **264.7 KB raw / 82.3 KB gzipped** (3.2× baseline) and regressed cold nav-to-open by +51.9% (123 ms vs 81 ms).
2. **Preact via `preact/compat`** uses the **exact same React JSX + hooks component code** (zero rewrite for feature workers), while slashing total JS to **56.5 KB raw / 20.0 KB gzipped** — **30.2% smaller raw, 22.0% smaller transferred, and 43–50% faster FCP/LCP/TTI** than baseline, with only **1 runtime dependency** (`preact`).

## Phase 2 shell (`rw-shell`) — re-measured Dec 31, 2026

Same method as above: gzip static server, mobile Lighthouse ×5 median, headless Chrome 390×844 with 4× CPU throttling ×5 median for open-workout.

Changes aimed at cold open:
- `niceDay()` no longer calls `toLocaleDateString` on startup. CPU profiling showed the first `Intl` date format was the largest JS cost on the Log screen (about 4–5 ms unthrottled, more at 4×).
- Plan, Progress, History, Settings, the plate calculator, and Backup are lazy chunks, loaded on first use.
- The Log screen renders less: the rest display moved to the compact bottom rest bar.

| Metric | Baseline (`790ec74`) | Phase 1 (`1d1dc7b`) | Phase 2 shell (`rw-shell`) | Shell vs baseline |
| --- | ---: | ---: | ---: | ---: |
| Lighthouse Performance Score | 100 | 100 | 100 | 0 |
| First Contentful Paint (FCP) | 1,052 ms | 601 ms | **601 ms** | **-42.9%** |
| Largest Contentful Paint (LCP) | 1,202 ms | 601 ms | **601 ms** | **-50.0%** |
| Total Blocking Time (TBT) | 0 ms | 0 ms | 0 ms | 0 |
| Lighthouse TTI | 1,202 ms | 601 ms | **601 ms** | **-50.0%** |
| Total JS Transferred (gzip) | 25,615 B | 20,583 B | 21,398 B | -16.5% |
| Total JS Resource Size (raw) | 81,013 B | 59,059 B | **58,353 B** | **-28.0%** |
| Click-to-open Workout (4× CPU) | 22 ms (27 ms re-measured) | 19 ms | 28 ms | +27% vs recorded, about equal to re-measured baseline |
| Cold Nav-to-open Workout (4× CPU) | 81 ms (73 ms re-measured) | 103 ms (100 ms re-measured) | 89 ms | +9.9% vs recorded, +22% vs re-measured baseline |

Re-measured columns were taken back to back in the same session. The Mac was busier than during Phase 1 (load average about 3–6, versus a quiet machine earlier), and baseline itself came in at 73 ms instead of 81 ms.

### Why cold open is still not 20% faster
Trace breakdown of cold nav-to-open (4× CPU):
- The New Workout button is inserted earlier than in the baseline (about 30–38 ms vs about 44–50 ms). Startup JS is not the problem anymore.
- After the button is in the DOM, the baseline yields to the benchmark's polling within about 1–5 ms. The Preact build does not yield for about 20 ms. In that window Chrome finishes parsing and fires `load`, then does a forced style/layout pass (about 15 ms, including first system-font lookup and text shaping) before the next task runs. The baseline pays a similar layout, but it overlaps with parsing because its scripts are classic scripts at the end of `<body>` and its static tab bar is already in the HTML.
- Tried and rejected: removing StrictMode (no change), deferring service-worker registration (no change), removing CSS or shadows (no change), a pre-rendered static shell or hidden warm-up text (no reliable gain, and a pre-rendered New Workout button could be clicked before its handler exists), and switching fonts (no change).
- Result: cold open improved from Phase 1's 103 ms to about 89 ms, but it is still slower than the baseline's 81 ms, so the 20% target (≤ 65 ms) is not met on this metric. FCP, LCP, TTI, and raw JS size are more than 20% better. Gzip JS is 16.5% smaller than baseline, short of 20%, because the shell adds the full-screen workout, rest bar, settings, and Previous column.

## Phase 2 Integrated (All Four Feature Slices + Integration Fixes)

Measured back-to-back in the same session against baseline `790ec74` (5-run medians, local gzip HTTP server with `Cache-Control: no-cache`, mobile Lighthouse simulated throttling, and 4×-CPU headless Chrome at `390×844`):

| Metric | Baseline (`790ec74`, recorded / re-measured) | Phase 2 Integrated | Change vs Re-measured (vs Recorded) | Met 20%? |
| --- | ---: | ---: | ---: | --- |
| Lighthouse Performance Score | 100 / 100 | **100** | 0 | N/A (max 100) |
| First Contentful Paint (FCP) | 1,052 ms / 1,052 ms | **601 ms** | **-42.9%** | **Yes** |
| Largest Contentful Paint (LCP) | 1,202 ms / 1,202 ms | **601 ms** | **-50.0%** | **Yes** |
| Total Blocking Time (TBT) | 0 ms / 0 ms | **3 ms** | +3 ms | N/A (near 0) |
| Lighthouse TTI | 1,202 ms / 1,202 ms | **631 ms** | **-47.5%** | **Yes** |
| Main JS Resource Size (raw) | 81.01 KB / 81.01 KB | **57.97 KB (57,966 B)** | **-28.4%** | **Yes** (under 60 KB budget) |
| Main JS Transferred (gzip) | 25.62 KB / 25.65 KB | **21.55 KB (21,549 B)** | **-16.0%** (-15.9%) | No (4 pp short of 20%) |
| Click-to-open Workout (4× CPU) | 22 ms / 31 ms | **17 ms** | **-45.2%** (-22.7%) | **Yes** |
| Cold Nav-to-open Workout (4× CPU) | 81 ms / 73 ms | **60 ms** | **-17.8%** (**-25.9%**) | **Yes vs recorded (≤ 65 ms)** / 1.6 ms shy of 20% vs re-measured 73 ms |

### What unlocked the 60 ms cold open & 57.97 KB main chunk
- Split `parseNotes` / `matchExerciseName` into `src/lib/notes-parser.js` and `cleanBackup` / `exportBackup` / `restoreBackup` into `src/lib/clean-backup.js` + `src/lib/backup-storage.js` so they load only with Notes Import and Backup.
- Lazy-loaded `ExercisePickerSheet` and `SupersetPickerSheet` on demand, and disabled Vite's `modulepreload` polyfill for ES2020 browsers.
- Avoided mounting `TemplatesSection` on the Log tab when no templates exist yet, eliminating 3 lazy chunk fetches during cold start.
- Added deferred idle prefetch (3 s + `requestIdleCallback`) of lazy UI tabs/sheets so the service worker caches them for offline reloads without competing with cold start.

## After PR #3: faster repeat opens (Dec 31, 2026)

Compared with the PR #3 merge (`65dd28c`) using `checks/speed.mjs`, which sits next to the repo. 8 runs each (30 for typing), medians, builds taken in turns, headless Chrome at 390×844 with 4× CPU throttling. "Slow 4G" means every reply waits 150 ms and is sent at 1.6 Mbps, applied in the server so it also covers service worker requests. It leaves out connection setup. "A year" is 208 made-up workouts.

| What | PR #3 | Now | Change |
| --- | ---: | ---: | ---: |
| Opening again later, slow 4G, a year of workouts | 354 ms | **195 ms** | **-44.9%** |
| Opening again later, slow 4G, empty app | 340 ms | **190 ms** | **-44.1%** |
| Typing one digit in a weight box, a year of workouts | 3.4 ms | **2.7 ms** | **-21%** (18-28% likely range) |
| Startup work only, a year of workouts | 59.8 ms | 50.3 ms | -15.8% |
| Tap Repeat on a recent workout, a year of workouts | 24.5 ms | 23.4 ms | -4.7% |
| Startup work only, empty app | 43.4 ms | 43.3 ms | no change |
| First ever open, slow 4G, empty app | 467 ms | 467 ms | no change |

- `sw.js` serves `assets/` from the cache, because those names contain a content hash. The page itself is still network-first, so a release shows on the next open.
- `byDate` uses plain comparison. `localeCompare` cost about 9 ms on startup (4× CPU) to load language data.
- `newestFirst` sorts the workouts once per list. The store must keep replacing the `workouts` array and never edit it in place.
