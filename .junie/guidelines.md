# MacroPulse Coach — JetBrains AI (Junie) Engineering Guidelines

This file defines the architectural invariants, deterministic simulation contracts, telemetry schemas, and verification rules for **MacroPulse Coach**.

## 1. Architecture Boundaries
- `shared/` — Pure, runtime-agnostic TypeScript coaching engine (`coachEngine.ts`, `presets.ts`, `types.ts`). Zero DOM, zero `window`, zero network I/O, zero non-deterministic `Math.random()` or `Date.now()` in simulation paths.
- `web/` — React 19 + Vite + Tailwind v4 + HTML5 Canvas tactical workbench. Consumes `@shared/*` directly. All numeric telemetry must render with `font-variant-numeric: tabular-nums` (`IBM Plex Mono`).
- `.idea/` — Shared JetBrains WebStorm / IntelliJ IDEA project configuration and runnable targets (`Dev Server`, `Vitest Suite`, `Typecheck`).

## 2. Typed Coaching Invariants (Must Never Break)
1. **Deterministic PRNG Contract:** Every tick calculation uses `fnv1a32` seeded with `(scenarioId, tick, counterfactualActive, seed)` piped into `mulberry32`. Re-running `simulatePhase(scenarioId, counterfactual, seed)` with identical inputs must produce bit-identical `replayHash` and `winProbabilityBps`.
2. **Exact Basis-Point Attribution Conservation:**
   For every `TickSnapshot`:
   ```ts
   sum(attribution.map(f => f.deltaBps)) === rawDeltaBps
   winProbabilityBps === clamp(baselineWinProbBps + rawDeltaBps, 500, 9500)
   ```
   The 5 attribution dimensions are fixed and exhaustive:
   - `visionControl` (Vision Control %)
   - `objectiveTempo` (Objective Tempo)
   - `goldDiff` (Gold Differential)
   - `wavePriority` (Wave Priority)
   - `cooldownReadiness` (Cooldown Readiness)
3. **Counterfactual Uplift Invariant:**
   When `counterfactualActive === true` ("Execute Recommended Call"), `recommendedWinProbBps >= holdWinProbBps` on decision windows, and `counterfactualDeltaBps === recommendedWinProbBps - holdWinProbBps`.
4. **Priority Callout Ordering:**
   `callouts` returned by `evaluateTick(...)` are sorted strictly ascending by priority rank (`P1` -> `P2` -> `P3` -> `P4`), with deterministic tie-breaking by `upliftBps` descending.
5. **Defensive-Only & Zero-Secret Policy:**
   No external API keys, no live game-client memory hooks, no telemetry beacons. All scenarios run locally from deterministic presets or user-scrubbed local state.

## 3. Deterministic Telemetry Schema
Every exported JSON briefing (`CoachingBriefingExport`) conforms to:
- `schemaVersion`: `"macropulse.briefing.v1"`
- `scenarioId`: `"baron-setup" | "soul-point" | "elder-defense"`
- `seed`: non-negative 32-bit integer
- `counterfactualMode`: `"execute_recommended" | "hold_posture"`
- `replayVerification`: `{ valid: boolean; ticksChecked: number; digestHex: string; maxInvariantDriftBps: number }`
- `summary`: `{ startWinProbPct: number; endWinProbPct: number; counterfactualUpliftPct: number; turningPointTick: number; topCallouts: CalloutRecommendation[] }`
- `timeline`: array of `TickSnapshot` summaries with exact `winProbabilityBps` and 5-factor `attribution` basis points.

## 4. UI & Visual Craft Rules
- Tactical broadcast dark surfaces (`#0B0F17` canvas, `#131A26` card, `#1A2233` raised row), `1px` hairlines (`rgba(238, 242, 248, 0.08)`).
- Typography: `IBM Plex Sans` for UI copy (`400`/`500`/`600`), `IBM Plex Mono` for clocks, coordinates, and `bps` deltas.
- Restraint: sky (`#38BDF8`) and amber (`#F59E0B`) accents; semantic emerald (`#4CC38A`) and rose (`#E5484D`) reserved strictly for win-probability gain/loss. Never use purple gradients, neon glows, emoji badges, or `transition-all`.

## 5. Mandatory Verification Commands
Run all three before any commit or PR:
1. `npx.cmd vitest run` — Must pass all 48+ unit and invariant tests.
2. `npx.cmd tsc --noEmit` — Must exit `0` with zero TypeScript diagnostics.
3. `npm.cmd run build` — Must emit a clean production bundle in `dist/`.
