import { describe, expect, it } from "vitest";
import {
  DEFAULT_SIMULATION_SEED,
  buildCoachingDigest,
  clamp,
  evaluateTick,
  exportBriefingJson,
  exportBriefingMarkdown,
  fnv1a32,
  formatBpsDelta,
  formatMatchClock,
  formatObjectiveCountdown,
  formatPctDelta,
  getAllScenarios,
  mulberry32,
  simulatePhase,
  verifyDeterministicReplay,
} from "../coachEngine";
import { SCENARIO_ORDER, SCENARIO_PRESETS } from "../presets";
import type { ScenarioId } from "../types";

describe("PRNG & hashing primitives", () => {
  it("fnv1a32 produces deterministic 32-bit unsigned hashes", () => {
    const a = fnv1a32("baron-setup|42|202609");
    const b = fnv1a32("baron-setup|42|202609");
    const c = fnv1a32("baron-setup|43|202609");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(2 ** 32);
  });

  it("mulberry32 yields identical sequences for identical seeds", () => {
    const r1 = mulberry32(fnv1a32("seed-alpha"));
    const r2 = mulberry32(fnv1a32("seed-alpha"));
    const seq1 = Array.from({ length: 12 }, () => r1());
    const seq2 = Array.from({ length: 12 }, () => r2());
    expect(seq1).toEqual(seq2);
    for (const v of seq1) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("mulberry32 produces distinct sequences for distinct seeds", () => {
    const r1 = mulberry32(101);
    const r2 = mulberry32(102);
    expect(r1()).not.toBe(r2());
  });
});

describe("Formatting helpers", () => {
  it("formats match clock MM:SS accurately", () => {
    expect(formatMatchClock(0)).toBe("00:00");
    expect(formatMatchClock(1395)).toBe("23:15");
    expect(formatMatchClock(1440)).toBe("24:00");
    expect(formatMatchClock(-5)).toBe("00:00");
  });

  it("formats objective countdown labels before, at, and after spawn", () => {
    expect(formatObjectiveCountdown(45)).toBe("T-45s");
    expect(formatObjectiveCountdown(5)).toBe("T-05s");
    expect(formatObjectiveCountdown(0)).toBe("LIVE");
    expect(formatObjectiveCountdown(-12)).toBe("+12s");
  });

  it("formats basis points and percentage deltas consistently", () => {
    expect(formatBpsDelta(380)).toBe("+380 bps");
    expect(formatBpsDelta(-210)).toBe("-210 bps");
    expect(formatPctDelta(380)).toBe("+3.8%");
    expect(formatPctDelta(-210)).toBe("-2.1%");
    expect(clamp(120, 0, 100)).toBe(100);
    expect(clamp(-10, 0, 100)).toBe(0);
  });
});

describe("Scenario presets", () => {
  it("exposes all 3 esports presets in canonical order", () => {
    const scenarios = getAllScenarios();
    expect(scenarios.map((s) => s.id)).toEqual(SCENARIO_ORDER);
    expect(scenarios).toHaveLength(3);
  });

  it.each(SCENARIO_ORDER)("preset %s has complete 5v5 rosters and valid clocks", (id) => {
    const preset = SCENARIO_PRESETS[id];
    expect(preset.rosterBlue).toHaveLength(5);
    expect(preset.rosterRed).toHaveLength(5);
    expect(preset.objectiveClockSec).toBeGreaterThan(preset.startClockSec);
    expect(preset.totalTicks).toBe(75);
    expect(preset.baselineWinProbBps).toBeGreaterThan(3000);
    expect(preset.baselineWinProbBps).toBeLessThan(7000);
  });
});

describe("Basis-point attribution & counterfactual invariants", () => {
  it.each(SCENARIO_ORDER)(
    "%s preserves exact sum(attribution.deltaBps) === rawDeltaBps across every tick and mode",
    (scenarioId) => {
      for (const counterfactual of [true, false]) {
        const sim = simulatePhase(scenarioId, counterfactual, DEFAULT_SIMULATION_SEED);
        expect(sim.snapshots).toHaveLength(SCENARIO_PRESETS[scenarioId].totalTicks + 1);
        for (const snap of sim.snapshots) {
          expect(snap.attribution).toHaveLength(5);
          const sum = snap.attribution.reduce((acc, f) => acc + f.deltaBps, 0);
          expect(sum).toBe(snap.rawDeltaBps);
          expect(snap.winProbabilityBps).toBe(
            clamp(snap.baselineWinProbBps + snap.rawDeltaBps, 500, 9500),
          );
        }
      }
    },
  );

  it.each(SCENARIO_ORDER)(
    "%s delivers positive counterfactual uplift during objective contest window",
    (scenarioId) => {
      const contestTick = 45; // objective spawn
      const snapRec = evaluateTick(scenarioId, contestTick, true);
      const snapHold = evaluateTick(scenarioId, contestTick, false);
      expect(snapRec.winProbabilityBps).toBeGreaterThan(snapHold.winProbabilityBps);
      expect(snapRec.counterfactualDeltaBps).toBe(
        snapRec.recommendedWinProbBps - snapRec.holdWinProbBps,
      );
      expect(snapRec.counterfactualDeltaBps).toBeGreaterThan(200);
      expect(snapHold.counterfactualDeltaBps).toBe(snapRec.counterfactualDeltaBps);
    },
  );

  it("clamps tick input safely outside [0, totalTicks]", () => {
    const low = evaluateTick("baron-setup", -99, true);
    const high = evaluateTick("baron-setup", 999, true);
    expect(low.tick).toBe(0);
    expect(high.tick).toBe(75);
  });

  it("visionSharePct rises under Execute Recommended Call vs Hold Current Posture", () => {
    for (const id of SCENARIO_ORDER) {
      const rec = evaluateTick(id, 60, true);
      const hold = evaluateTick(id, 60, false);
      expect(rec.visionSharePct).toBeGreaterThan(hold.visionSharePct);
    }
  });

  it("effective gold differential improves in Execute Recommended Call vs Hold", () => {
    for (const id of SCENARIO_ORDER) {
      const rec = evaluateTick(id, 70, true);
      const hold = evaluateTick(id, 70, false);
      expect(rec.goldDiff).toBeGreaterThan(hold.goldDiff);
    }
  });
});

describe("Live Callout & Rotation Recommender", () => {
  it.each(SCENARIO_ORDER)(
    "%s ranks 4 callouts strictly P1..P4 at every phase stage",
    (scenarioId) => {
      for (const tick of [0, 15, 35, 55, 75]) {
        const snap = evaluateTick(scenarioId, tick, true);
        expect(snap.callouts).toHaveLength(4);
        expect(snap.callouts.map((c) => c.priority)).toEqual(["P1", "P2", "P3", "P4"]);
        expect(snap.primaryCallout.id).toBe(snap.callouts[0].id);
        for (const c of snap.callouts) {
          expect(c.upliftBps).toBeGreaterThan(0);
          expect(c.blindRiskBps).toBeLessThan(0);
          expect(c.rolesInvolved.length).toBeGreaterThan(0);
        }
      }
    },
  );

  it("baron-setup prioritizes Reset 45s Pre-Objective at tick 0 and Deep Ward Choke Sweep at tick 30", () => {
    const t0 = evaluateTick("baron-setup", 0, true);
    const t30 = evaluateTick("baron-setup", 30, true);
    expect(t0.primaryCallout.code).toBe("RESET_45S_PRE_OBJECTIVE");
    expect(t30.primaryCallout.code).toBe("DEEP_WARD_CHOKE_SWEEP");
  });

  it("elder-defense prioritizes Split 1-3-1 Pressure early in the phase", () => {
    const t5 = evaluateTick("elder-defense", 5, true);
    expect(t5.primaryCallout.code).toBe("SPLIT_131_PRESSURE");
  });

  it("soul-point prioritizes Cross-Map Tower Trade during mid-setup window", () => {
    const t32 = evaluateTick("soul-point", 32, true);
    expect(t32.primaryCallout.code).toBe("CROSS_MAP_TOWER_TRADE");
  });
});

describe("Tactical minimap entity simulation", () => {
  it.each(SCENARIO_ORDER)(
    "%s generates 10 units, 3 lanes, wards, and mode-specific rotation arrows",
    (scenarioId) => {
      const rec = evaluateTick(scenarioId, 45, true);
      const hold = evaluateTick(scenarioId, 45, false);

      expect(rec.units).toHaveLength(10);
      expect(rec.units.filter((u) => u.team === "blue")).toHaveLength(5);
      expect(rec.units.filter((u) => u.team === "red")).toHaveLength(5);
      expect(rec.waves.map((w) => w.lane)).toEqual(["top", "mid", "bot"]);
      expect(rec.wards.length).toBeGreaterThanOrEqual(3);

      expect(rec.arrows.every((a) => a.mode === "recommended")).toBe(true);
      expect(hold.arrows.every((a) => a.mode === "risk")).toBe(true);

      for (const u of rec.units) {
        expect(u.position.x).toBeGreaterThanOrEqual(0);
        expect(u.position.x).toBeLessThanOrEqual(1000);
        expect(u.position.y).toBeGreaterThanOrEqual(0);
        expect(u.position.y).toBeLessThanOrEqual(1000);
      }
    },
  );
});

describe("Deterministic replay verification & exports", () => {
  it.each(SCENARIO_ORDER)(
    "%s passes deterministic replay verification with 0 bps drift",
    (scenarioId) => {
      const res = verifyDeterministicReplay(scenarioId, true, DEFAULT_SIMULATION_SEED);
      expect(res.valid).toBe(true);
      expect(res.ticksChecked).toBe(76);
      expect(res.maxInvariantDriftBps).toBe(0);
      expect(res.digestHex).toMatch(/^[0-9a-f]{8}$/);
    },
  );

  it("different seeds produce different replay digests while preserving invariants", () => {
    const r1 = verifyDeterministicReplay("baron-setup", true, 1001);
    const r2 = verifyDeterministicReplay("baron-setup", true, 2002);
    expect(r1.valid).toBe(true);
    expect(r2.valid).toBe(true);
    expect(r1.digestHex).not.toBe(r2.digestHex);
  });

  it.each(SCENARIO_ORDER)(
    "%s builds a complete CoachingDigest with turning point and takeaways",
    (scenarioId: ScenarioId) => {
      const digest = buildCoachingDigest(scenarioId, 60, true);
      expect(digest.scenarioId).toBe(scenarioId);
      expect(digest.netCounterfactualUpliftBps).toBeGreaterThan(0);
      expect(digest.keyTakeaways).toHaveLength(3);
      expect(digest.topCallouts).toHaveLength(3);
      expect(digest.turningPointTick).toBeGreaterThan(10);
      expect(digest.topDriver.deltaBps).toBeGreaterThan(0);
      expect(digest.weakestHoldDriver.deltaBps).toBeLessThan(0);
    },
  );

  it("exports valid JSON briefing matching macropulse.briefing.v1 schema", () => {
    const raw = exportBriefingJson("baron-setup", 45, true);
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed.schemaVersion).toBe("macropulse.briefing.v1");
    expect(parsed.scenarioId).toBe("baron-setup");
    expect(parsed.counterfactualMode).toBe("execute_recommended");
    expect(Array.isArray(parsed.timeline)).toBe(true);
    expect((parsed.timeline as unknown[]).length).toBeGreaterThan(10);
  });

  it("exports valid Markdown briefing with key sections", () => {
    const md = exportBriefingMarkdown("soul-point", 45, false);
    expect(md).toContain("# MacroPulse Coach Briefing — Soul Point 28:15");
    expect(md).toContain("Hold Current Posture");
    expect(md).toContain("## Top Tactical Takeaways");
    expect(md).toContain("## Priority Callouts");
    expect(md).toContain("PASS");
  });
});

describe("Extended replay & telemetry edge cases", () => {
  it.each(SCENARIO_ORDER)(
    "%s maintains valid winProbabilityPct bounds [5.0, 95.0] across all ticks",
    (scenarioId) => {
      for (const mode of [true, false]) {
        const sim = simulatePhase(scenarioId, mode, DEFAULT_SIMULATION_SEED);
        for (const snap of sim.snapshots) {
          expect(snap.winProbabilityPct).toBeGreaterThanOrEqual(5);
          expect(snap.winProbabilityPct).toBeLessThanOrEqual(95);
          expect(snap.tickHashHex).toMatch(/^[0-9a-f]{8}$/);
        }
      }
    },
  );

  it.each(SCENARIO_ORDER)(
    "%s produces distinct calloutLogEntry text for Execute vs Hold modes",
    (scenarioId) => {
      const rec = evaluateTick(scenarioId, 45, true);
      const hold = evaluateTick(scenarioId, 45, false);
      expect(rec.calloutLogEntry).not.toBe(hold.calloutLogEntry);
      expect(hold.calloutLogEntry).toContain("HOLD POSTURE");
    },
  );

  it.each(SCENARIO_ORDER)(
    "%s verifies replay integrity in Hold Current Posture mode as well",
    (scenarioId) => {
      const res = verifyDeterministicReplay(scenarioId, false, DEFAULT_SIMULATION_SEED);
      expect(res.valid).toBe(true);
      expect(res.maxInvariantDriftBps).toBe(0);
    },
  );

  it("lane wave pressure shifts positively when Execute Recommended Call is active at objective spawn", () => {
    for (const scenarioId of SCENARIO_ORDER) {
      const rec = evaluateTick(scenarioId, 60, true);
      const hold = evaluateTick(scenarioId, 60, false);
      const recAvg = rec.waves.reduce((sum, w) => sum + w.pressure, 0) / 3;
      const holdAvg = hold.waves.reduce((sum, w) => sum + w.pressure, 0) / 3;
      expect(recAvg).toBeGreaterThan(holdAvg);
    }
  });

  it("wards stay within normalized 0..1000 minimap coordinates", () => {
    for (const scenarioId of SCENARIO_ORDER) {
      const snap = evaluateTick(scenarioId, 45, true);
      for (const ward of snap.wards) {
        expect(ward.position.x).toBeGreaterThanOrEqual(0);
        expect(ward.position.x).toBeLessThanOrEqual(1000);
        expect(ward.position.y).toBeGreaterThanOrEqual(0);
        expect(ward.position.y).toBeLessThanOrEqual(1000);
        expect(ward.radius).toBeGreaterThan(0);
      }
    }
  });

  it("exportBriefingJson timeline includes all 5 attribution factor keys at each sampled tick", () => {
    const raw = exportBriefingJson("elder-defense", 50, true);
    const parsed = JSON.parse(raw) as {
      timeline: Array<{ attributionBps: Record<string, number> }>;
    };
    for (const row of parsed.timeline) {
      expect(Object.keys(row.attributionBps).sort()).toEqual([
        "cooldownReadiness",
        "goldDiff",
        "objectiveTempo",
        "visionControl",
        "wavePriority",
      ]);
    }
  });

  it("buildCoachingDigest clamps out-of-range ticks without throwing", () => {
    const dLow = buildCoachingDigest("baron-setup", -10, true);
    const dHigh = buildCoachingDigest("baron-setup", 500, true);
    expect(dLow.currentTick).toBe(0);
    expect(dHigh.currentTick).toBe(75);
  });

  it("objectiveCountdownLabel reaches LIVE exactly when matchClockSec equals objectiveClockSec", () => {
    for (const scenarioId of SCENARIO_ORDER) {
      const preset = SCENARIO_PRESETS[scenarioId];
      const spawnTick = preset.objectiveClockSec - preset.startClockSec;
      const snap = evaluateTick(scenarioId, spawnTick, true);
      expect(snap.secondsToObjective).toBe(0);
      expect(snap.objectiveCountdownLabel).toBe("LIVE");
    }
  });
});
