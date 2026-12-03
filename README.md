# MacroPulse Coach

**Real-time tactical esports macro coaching, win-probability delta attribution, and counterfactual rotation workbench.**

Built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (Category 2 — League of Legends + JetBrains `$1,000` AI Bonus).

- **Live Web App:** https://cocvn157.github.io/macropulse-coach/
- **Demo Video (HD):** https://cdn.jsdelivr.net/gh/cocvn157/macropulse-coach@media/macropulse-coach-demo.mp4
- **Source Repository:** https://github.com/cocvn157/macropulse-coach

![MacroPulse Coach Workbench](demo/screenshot.png)

---

## Core Capabilities

1. **Deterministic Coaching Engine (`shared/coachEngine.ts`)**
   - Simulates 3 competitive macro phases (`Baron Setup 24:00`, `Soul Point 28:15`, `Elder Base Defense 36:40`) at 1-second tick resolution using **FNV-1a** + **Mulberry32** deterministic PRNG.
   - Zero paid runtime API keys, zero live game-client memory hooks, 100% browser-safe and reproducible.
2. **Exact Win-Probability Delta Attribution**
   - Decomposes real-time win probability into exact basis-point (`bps`) contributions across 5 tactical dimensions:
     - **Vision Control** (`%` pit & river choke share)
     - **Objective Tempo** (reset timing & pit arrival lead)
     - **Gold Differential** (effective combat gold delta)
     - **Wave Priority** (mid + side lane shove states)
     - **Cooldown Readiness** (ultimate & Teleport synchronization)
   - Enforces the strict conservation invariant: `sum(attribution.deltaBps) === rawDeltaBps`.
3. **Counterfactual Callout & Rotation Recommender**
   - Ranks priority-ordered coaching calls (`P1`–`P4`) such as `Reset 45s Pre-Objective`, `Deep Ward Choke Sweep`, `Cross-Map Tower Trade`, and `Split 1-3-1 Pressure`.
   - Toggle live between **Execute Recommended Call** and **Hold Current Posture** to inspect minimap unit trajectories, vision wards, wave clash shifts, and counterfactual win-rate spread (`+3.8%` vs `-2.1%`).
4. **Interactive Tactical Workbench (`web/`)**
   - HiDPI `<canvas>` minimap with clickable 5v5 unit tokens, ward coverage rings, lane wave clash markers, and directional rotation/risk vectors.
   - Synchronized objective countdown timeline with counterfactual dual-curve trajectory preview.
   - Browser-safe Web Speech synthesis toggle (`window.speechSynthesis`) paired with a live callout log.
   - Keyboard shortcuts: `Space` (Play/Pause), `1` `2` `3` (Switch scenario), `C` (Toggle counterfactual), `R` (Reset).
5. **Post-Phase Coaching Digest & Replay Verification**
   - Automatically identifies the peak counterfactual turning point, top positive driver, and weakest hold-posture dimension.
   - Double-pass deterministic replay verification (`verifyDeterministicReplay`) with `0 bps` drift guarantee and exportable **JSON** (`macropulse.briefing.v1`) / **Markdown** coaching briefings.

---

## JetBrains AI & IDE Integration

- [`.junie/guidelines.md`](.junie/guidelines.md) — Typed coaching invariants, deterministic telemetry schema (`macropulse.briefing.v1`), UI craft guardrails, and verification rules tailored for **JetBrains Junie**.
- [`.idea/`](.idea) — Ready-to-run JetBrains WebStorm / IntelliJ IDEA module definition (`macropulse-coach.iml`), VCS mapping, and shared XML Run Configurations:
  - `Dev Server` (`npm run dev`)
  - `Vitest Suite` (`npm run test`)
  - `Typecheck` (`npm run typecheck`)

---

## Quick Start

```bash
npm install
npm run test       # Run 51 deterministic Vitest unit & invariant tests
npm run typecheck  # Strict TypeScript check (0 errors)
npm run build      # Production build to dist/
npm run dev        # Start local Vite dev server
```

## License

MIT — see [LICENSE](LICENSE).
