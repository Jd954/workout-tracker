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
