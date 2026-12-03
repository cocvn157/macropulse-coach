# Devpost Submission — MacroPulse Coach

## Project Name
**MacroPulse Coach**

## Tagline
Real-time tactical esports macro coaching workbench with basis-point win-probability attribution and counterfactual rotation analysis.

## Track / Category
- **Primary Track:** Category 2 — League of Legends (Entry #2 alongside `RiftDraft Pro`)
- **Bonus Track:** JetBrains `$1,000` AI Bonus (`.junie/guidelines.md` + `.idea/` shared run configurations)

## Links
- **Live App:** https://cocvn157.github.io/macropulse-coach/
- **GitHub Repository:** https://github.com/cocvn157/macropulse-coach
- **HD Demo Video:** https://cdn.jsdelivr.net/gh/cocvn157/macropulse-coach@media/macropulse-coach-demo.mp4

## Inspiration
Between minutes 22 and 38 of competitive MOBA matches, macro decisions around major river objectives (Baron Setup, Soul Point, and Elder Base Defense) regularly decide games in under 45 seconds. Traditional post-game VOD review happens too late, while raw win-probability graphs fail to tell coaches *why* win probability moved or *what counterfactual rotation* would have recovered the setup. **MacroPulse Coach** gives esports analysts and shotcallers a deterministic live coaching desk that explains every basis point of win probability and quantifies the counterfactual uplift of executing a recommended call versus holding posture.

## What It Does
- **3 Match-Critical Macro Presets:** `Baron Setup 24:00`, `Soul Point 28:15`, and `Elder Base Defense 36:40` simulated across 75 one-second ticks.
- **Exact Win-Probability Delta Attribution:** Decomposes win probability into 5 transparent basis-point factors (`Vision Control`, `Objective Tempo`, `Gold Differential`, `Wave Priority`, `Cooldown Readiness`).
- **Counterfactual Rotation Toggle (`C`):** Switch instantly between *Execute Recommended Call* and *Hold Current Posture* to visualize unit pathing, ward lines, wave shifts, and exact win-rate uplift (`+3.8%` vs `-2.1%`).
- **Priority Callout Recommender + Web Speech Cues:** Ranks `P1`–`P4` actionable calls (`Reset 45s Pre-Objective`, `Deep Ward Choke Sweep`, `Cross-Map Tower Trade`, `Split 1-3-1 Pressure`) with optional browser-native voice callout cues.
- **Post-Phase Digest & Deterministic Replay Verification:** Verifies double-pass FNV-1a + Mulberry32 replay integrity (`0 bps` drift) and exports structured JSON (`macropulse.briefing.v1`) and Markdown briefings.

## How We Built It
- **Engine (`shared/`):** Pure TypeScript deterministic simulation powered by `fnv1a32` + `mulberry32`, verified by **51 Vitest invariant tests** and strict `tsc --noEmit`.
- **Workbench UI (`web/`):** React 19, Tailwind CSS v4, HiDPI HTML5 `<canvas>` tactical minimap, SVG counterfactual trajectory curve, Lucide icons, and bundled `IBM Plex Sans` / `IBM Plex Mono` (`@fontsource`) fonts on `#0B0F17` / `#131A26` broadcast surfaces.
- **JetBrains AI Readiness:** Authored `.junie/guidelines.md` specifying typed invariants and telemetry schemas alongside `.idea/runConfigurations/` (`Dev Server`, `Vitest Suite`, `Typecheck`).

## Built With
TypeScript, React 19, Vite, Tailwind CSS v4, HTML5 Canvas, Vitest, Web Speech API, JetBrains WebStorm / Junie Guidelines, GitHub Pages.
