import { SCENARIO_ORDER, SCENARIO_PRESETS } from "./presets";
import type {
  AttributionFactor,
  AttributionFactorId,
  CalloutCode,
  CalloutPriority,
  CalloutRecommendation,
  CoachingBriefingExport,
  CoachingDigest,
  LaneWaveState,
  MapPoint,
  PhaseSimulation,
  ReplayVerificationResult,
  RotationArrow,
  ScenarioId,
  ScenarioPreset,
  TickSnapshot,
  UnitState,
  WardNode,
} from "./types";

export const DEFAULT_SIMULATION_SEED = 202609;

/**
 * Deterministic 32-bit FNV-1a hash.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG seeded from a 32-bit unsigned integer.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatMatchClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatObjectiveCountdown(secondsToObjective: number): string {
  if (secondsToObjective > 0) {
    return `T-${String(secondsToObjective).padStart(2, "0")}s`;
  }
  if (secondsToObjective === 0) {
    return "LIVE";
  }
  return `+${String(Math.abs(secondsToObjective)).padStart(2, "0")}s`;
}

export function formatBpsDelta(bps: number): string {
  const sign = bps >= 0 ? "+" : "-";
  return `${sign}${Math.abs(Math.round(bps))} bps`;
}

export function formatPctDelta(bps: number): string {
  const pct = bps / 100;
  const sign = pct >= 0 ? "+" : "-";
  return `${sign}${Math.abs(pct).toFixed(1)}%`;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function lerpPoint(a: MapPoint, b: MapPoint, t: number): MapPoint {
  return {
    x: Math.round(lerp(a.x, b.x, t)),
    y: Math.round(lerp(a.y, b.y, t)),
  };
}

function getScenarioNoise(
  scenarioId: ScenarioId,
  tick: number,
  seed: number,
  salt: string,
): number {
  const rng = mulberry32(fnv1a32(`${scenarioId}|${tick}|${seed >>> 0}|${salt}`));
  return rng();
}

interface RawTickEval {
  attribution: AttributionFactor[];
  rawDeltaBps: number;
  winProbabilityBps: number;
  visionSharePct: number;
  goldDiff: number;
  waveMid: number;
  waveTop: number;
  waveBot: number;
  tempoScore: number;
  cooldownScore: number;
}

function computeModeEval(
  preset: ScenarioPreset,
  tick: number,
  counterfactualActive: boolean,
  seed: number,
): RawTickEval {
  const progress = clamp(tick / preset.totalTicks, 0, 1);
  const n1 = (getScenarioNoise(preset.id, tick, seed, "v") - 0.5) * 2;
  const n2 = (getScenarioNoise(preset.id, tick, seed, "t") - 0.5) * 2;
  const n3 = (getScenarioNoise(preset.id, tick, seed, "w") - 0.5) * 2;

  // Scenario curvature: pre-objective build-up (0..0.6) -> spawn contest (0.6..1.0)
  const contestRamp = clamp((progress - 0.2) / 0.8, 0, 1);

  let visionDeltaBps: number;
  let tempoDeltaBps: number;
  let goldDeltaBps: number;
  let waveDeltaBps: number;
  let cooldownDeltaBps: number;

  if (counterfactualActive) {
    // Execute Recommended Call: disciplined reset -> deep choke vision -> synchronized lane shove
    const scenarioVisionBoost =
      preset.id === "baron-setup" ? 155 : preset.id === "soul-point" ? 135 : 145;
    const scenarioTempoBoost =
      preset.id === "baron-setup" ? 130 : preset.id === "soul-point" ? 145 : 120;
    const scenarioWaveBoost =
      preset.id === "elder-defense" ? 150 : preset.id === "soul-point" ? 125 : 115;

    visionDeltaBps = Math.round(
      -25 + contestRamp * scenarioVisionBoost + n1 * 9,
    );
    tempoDeltaBps = Math.round(
      10 + Math.sin(progress * Math.PI * 0.9) * scenarioTempoBoost + n2 * 8,
    );
    goldDeltaBps = Math.round(
      preset.baseGoldDiff / 22 + contestRamp * (preset.id === "soul-point" ? 75 : 55),
    );
    waveDeltaBps = Math.round(
      -10 + contestRamp * scenarioWaveBoost + n3 * 8,
    );
    cooldownDeltaBps = Math.round(
      25 + clamp((progress - 0.35) / 0.65, 0, 1) * 85 + n1 * 5,
    );
  } else {
    // Hold Current Posture: late recall, blind facecheck risk, conceded choke vision & side waves
    const blindPenalty =
      preset.id === "baron-setup" ? -145 : preset.id === "soul-point" ? -125 : -165;
    const tempoPenalty =
      preset.id === "baron-setup" ? -115 : preset.id === "soul-point" ? -95 : -130;

    visionDeltaBps = Math.round(
      -25 + contestRamp * blindPenalty + n1 * 9,
    );
    tempoDeltaBps = Math.round(
      -15 + contestRamp * tempoPenalty + n2 * 8,
    );
    goldDeltaBps = Math.round(
      preset.baseGoldDiff / 22 - contestRamp * 35,
    );
    waveDeltaBps = Math.round(
      -18 + contestRamp * (preset.id === "elder-defense" ? -105 : -75) + n3 * 8,
    );
    cooldownDeltaBps = Math.round(
      15 - contestRamp * 65 + n1 * 5,
    );
  }

  const visionSharePct = Math.round(
    clamp(50 + visionDeltaBps * 0.16, 22, 84),
  );
  const tempoScore = Math.round(clamp(52 + tempoDeltaBps * 0.2, 18, 92));
  const waveScore = Math.round(clamp(50 + waveDeltaBps * 0.21, 16, 90));
  const cooldownScore = Math.round(clamp(68 + cooldownDeltaBps * 0.18, 30, 98));
  const effectiveGoldDiff = Math.round(
    preset.baseGoldDiff + (counterfactualActive ? contestRamp * 1150 : -contestRamp * 650),
  );

  const attribution: AttributionFactor[] = [
    {
      id: "visionControl",
      label: "Vision Control",
      deltaBps: visionDeltaBps,
      metricDisplay: `${visionSharePct}% pit & choke`,
      metricPct: visionSharePct,
    },
    {
      id: "objectiveTempo",
      label: "Objective Tempo",
      deltaBps: tempoDeltaBps,
      metricDisplay: counterfactualActive ? "+6s early setup" : "-8s late rotation",
      metricPct: tempoScore,
    },
    {
      id: "goldDiff",
      label: "Gold Differential",
      deltaBps: goldDeltaBps,
      metricDisplay: `${effectiveGoldDiff >= 0 ? "+" : "-"}$${Math.abs(effectiveGoldDiff)}g`,
      metricPct: Math.round(clamp(50 + effectiveGoldDiff / 120, 15, 88)),
    },
    {
      id: "wavePriority",
      label: "Wave Priority",
      deltaBps: waveDeltaBps,
      metricDisplay: counterfactualActive
        ? preset.id === "elder-defense"
          ? "1-3-1 stabilized"
          : "Mid + side prio"
        : "Side waves pushed in",
      metricPct: waveScore,
    },
    {
      id: "cooldownReadiness",
      label: "Cooldown Readiness",
      deltaBps: cooldownDeltaBps,
      metricDisplay: counterfactualActive ? "5/5 R + 2 TP synced" : "3/5 R staggered",
      metricPct: cooldownScore,
    },
  ];

  // Exact invariant: sum of attribution bps === rawDeltaBps
  const rawDeltaBps = attribution.reduce((acc, f) => acc + f.deltaBps, 0);
  const winProbabilityBps = clamp(
    preset.baselineWinProbBps + rawDeltaBps,
    500,
    9500,
  );

  const waveMid = Math.round(
    clamp((counterfactualActive ? 35 : -35) * contestRamp + (preset.id === "soul-point" ? 15 : 0), -90, 90),
  );
  const waveTop = Math.round(
    clamp(
      preset.id === "soul-point"
        ? (counterfactualActive ? 68 : -40) * contestRamp
        : (counterfactualActive ? 42 : -48) * contestRamp,
      -90,
      90,
    ),
  );
  const waveBot = Math.round(
    clamp(
      preset.id === "baron-setup"
        ? (counterfactualActive ? 70 : -45) * contestRamp
        : (counterfactualActive ? 38 : -62) * contestRamp,
      -90,
      90,
    ),
  );

  return {
    attribution,
    rawDeltaBps,
    winProbabilityBps,
    visionSharePct,
    goldDiff: effectiveGoldDiff,
    waveMid,
    waveTop,
    waveBot,
    tempoScore,
    cooldownScore,
  };
}

function buildCallouts(
  preset: ScenarioPreset,
  tick: number,
  secondsToObj: number,
  counterfactualDeltaBps: number,
): CalloutRecommendation[] {
  const upliftBase = Math.max(180, Math.round(counterfactualDeltaBps));

  const templates: Array<{
    code: CalloutCode;
    title: string;
    rationale: string;
    windowLabel: string;
    upliftShare: number;
    blindRiskBps: number;
    confidencePct: number;
    rolesInvolved: CalloutRecommendation["rolesInvolved"];
    peakWindow: [number, number];
  }> =
    preset.id === "baron-setup"
      ? [
          {
            code: "RESET_45S_PRE_OBJECTIVE",
            title: "Reset 45s Pre-Objective",
            rationale:
              "Synchronize full 5-man spend and double control-ward refill before Baron river contest.",
            windowLabel: "23:15 - 23:32",
            upliftShare: 1.0,
            blindRiskBps: -210,
            confidencePct: 92,
            rolesInvolved: ["TOP", "JGL", "MID", "BOT", "SUP"],
            peakWindow: [0, 22],
          },
          {
            code: "DEEP_WARD_CHOKE_SWEEP",
            title: "Deep Ward Choke Sweep",
            rationale:
              "Rell + Viego sweep topside pixel brush and establish tri-bush vision line to block flanks.",
            windowLabel: "23:32 - 23:55",
            upliftShare: 0.88,
            blindRiskBps: -245,
            confidencePct: 89,
            rolesInvolved: ["JGL", "SUP", "MID"],
            peakWindow: [23, 48],
          },
          {
            code: "CROSS_MAP_TOWER_TRADE",
            title: "Cross-Map Tower Trade",
            rationale:
              "If Red commits 5 early to pit, K'Sante pushes Bot Tier-2 with TP advantage ready.",
            windowLabel: "23:55 - 24:15",
            upliftShare: 0.74,
            blindRiskBps: -165,
            confidencePct: 84,
            rolesInvolved: ["TOP", "MID"],
            peakWindow: [49, 64],
          },
          {
            code: "ANCHOR_RIVER_PRIO",
            title: "Anchor Mid Wave & Turn",
            rationale:
              "Orianna holds mid push priority so C9 controls first-hit on Baron or clean disengage.",
            windowLabel: "24:05 - 24:30",
            upliftShare: 0.68,
            blindRiskBps: -140,
            confidencePct: 81,
            rolesInvolved: ["MID", "BOT", "SUP"],
            peakWindow: [65, 75],
          },
        ]
      : preset.id === "soul-point"
        ? [
            {
              code: "DEEP_WARD_CHOKE_SWEEP",
              title: "Deep Ward Choke Sweep",
              rationale:
                "Claim blue-side bot jungle entrances and Dragon pit wall 35s prior to Infernal spawn.",
              windowLabel: "27:30 - 27:52",
              upliftShare: 0.96,
              blindRiskBps: -195,
              confidencePct: 91,
              rolesInvolved: ["JGL", "SUP"],
              peakWindow: [0, 25],
            },
            {
              code: "CROSS_MAP_TOWER_TRADE",
              title: "Cross-Map Tower Trade",
              rationale:
                "Jax pressures Top Tier-2 forcing Red wave response before Infernal Soul point starts.",
              windowLabel: "27:48 - 28:12",
              upliftShare: 0.84,
              blindRiskBps: -155,
              confidencePct: 87,
              rolesInvolved: ["TOP", "MID"],
              peakWindow: [26, 48],
            },
            {
              code: "RESET_45S_PRE_OBJECTIVE",
              title: "Reset 45s Pre-Objective",
              rationale:
                "Complete Varus/Taliyah item spikes and arrive at river with full sweepers.",
              windowLabel: "27:30 - 27:45",
              upliftShare: 0.72,
              blindRiskBps: -175,
              confidencePct: 85,
              rolesInvolved: ["MID", "BOT", "SUP"],
              peakWindow: [49, 62],
          },
            {
              code: "DENY_PIT_VISION",
              title: "Deny Pit Vision & Zone",
              rationale:
                "Taliyah Weaver's Wall + Maokai saplings deny Red entry until Soul secures.",
              windowLabel: "28:10 - 28:45",
              upliftShare: 0.66,
              blindRiskBps: -180,
              confidencePct: 83,
              rolesInvolved: ["JGL", "MID", "SUP"],
              peakWindow: [63, 75],
            },
          ]
        : [
            {
              code: "SPLIT_131_PRESSURE",
              title: "Split 1-3-1 Pressure",
              rationale:
                "Fix super-minion mid wave while Aatrox/Zeri pull side waves out past Tier-2 ruins.",
              windowLabel: "35:55 - 36:18",
              upliftShare: 1.0,
              blindRiskBps: -255,
              confidencePct: 90,
              rolesInvolved: ["TOP", "MID", "BOT"],
              peakWindow: [0, 25],
            },
            {
              code: "RESET_45S_PRE_OBJECTIVE",
              title: "Reset 45s Pre-Objective",
              rationale:
                "Stagger base clear and reset with double Stopwatch + Lulu cooldowns before Elder.",
              windowLabel: "36:12 - 36:32",
              upliftShare: 0.86,
              blindRiskBps: -215,
              confidencePct: 88,
              rolesInvolved: ["JGL", "BOT", "SUP"],
              peakWindow: [26, 46],
            },
            {
              code: "DEEP_WARD_CHOKE_SWEEP",
              title: "Deep Ward Choke Sweep",
              rationale:
                "Establish safe defensive blue-buff line; never facecheck Elder river without Lee Sin Q check.",
              windowLabel: "36:30 - 36:52",
              upliftShare: 0.79,
              blindRiskBps: -280,
              confidencePct: 86,
              rolesInvolved: ["JGL", "SUP"],
              peakWindow: [47, 64],
            },
            {
              code: "CROSS_MAP_TOWER_TRADE",
              title: "Cross-Map Baron Bait",
              rationale:
                "Threaten Baron rush if Red commits all five onto Elder pit at -2400g deficit.",
              windowLabel: "36:45 - 37:10",
              upliftShare: 0.69,
              blindRiskBps: -190,
              confidencePct: 80,
              rolesInvolved: ["TOP", "JGL"],
              peakWindow: [65, 75],
            },
          ];

  const scored = templates.map((tpl) => {
    const activeAtTick = tick >= tpl.peakWindow[0] && tick <= tpl.peakWindow[1];
    const proximityBonus = activeAtTick ? 1000 : -Math.abs(tick - (tpl.peakWindow[0] + tpl.peakWindow[1]) / 2);
    const upliftBps = Math.round(upliftBase * tpl.upliftShare + (secondsToObj <= 15 ? 25 : 0));
    return {
      tpl,
      activeAtTick,
      score: proximityBonus * 100 + upliftBps,
      upliftBps,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.upliftBps - a.upliftBps;
  });

  const priorities: CalloutPriority[] = ["P1", "P2", "P3", "P4"];
  return scored.map((item, idx) => ({
    id: `${preset.id}-${item.tpl.code.toLowerCase()}`,
    code: item.tpl.code,
    priority: priorities[idx],
    title: item.tpl.title,
    rationale: item.tpl.rationale,
    windowLabel: item.tpl.windowLabel,
    upliftBps: item.upliftBps,
    blindRiskBps: item.tpl.blindRiskBps,
    confidencePct: item.tpl.confidencePct,
    rolesInvolved: item.tpl.rolesInvolved,
    activeAtTick: item.activeAtTick,
  }));
}

function buildMapEntities(
  preset: ScenarioPreset,
  tick: number,
  counterfactualActive: boolean,
  waveMid: number,
  waveTop: number,
  waveBot: number,
): {
  units: UnitState[];
  wards: WardNode[];
  waves: LaneWaveState[];
  arrows: RotationArrow[];
} {
  const t = clamp(tick / preset.totalTicks, 0, 1);
  const obj = preset.objectiveAnchor;
  const isBaron = preset.id === "baron-setup";

  // Blue starting base & formation positions
  const blueStart: MapPoint[] = [
    { x: 145, y: 215 }, // TOP
    { x: 325, y: 425 }, // JGL
    { x: 475, y: 555 }, // MID
    { x: 565, y: 685 }, // BOT
    { x: 395, y: 635 }, // SUP
  ];

  const blueRecommendedEnd: MapPoint[] = isBaron
    ? [
        { x: 755, y: 825 }, // TOP split bot TP ready
        { x: 340, y: 315 }, // JGL Baron river
        { x: 440, y: 420 }, // MID anchor river
        { x: 355, y: 385 }, // BOT pit DPS
        { x: 398, y: 292 }, // SUP choke ward
      ]
    : preset.id === "soul-point"
      ? [
          { x: 245, y: 185 }, // TOP Tier-2 trade
          { x: 645, y: 685 }, // JGL Dragon pit
          { x: 555, y: 595 }, // MID river wall
          { x: 605, y: 675 }, // BOT pit edge
          { x: 680, y: 605 }, // SUP choke control
        ]
      : [
          { x: 235, y: 215 }, // TOP 1-3-1 push
          { x: 620, y: 675 }, // JGL defensive line
          { x: 490, y: 515 }, // MID wave stabilize
          { x: 760, y: 815 }, // BOT wave push
          { x: 580, y: 625 }, // SUP peel line
        ];

  const blueHoldEnd: MapPoint[] = isBaron
    ? [
        { x: 255, y: 245 }, // Late facecheck
        { x: 410, y: 460 }, // Staggered behind
        { x: 485, y: 525 },
        { x: 435, y: 565 },
        { x: 385, y: 495 },
      ]
    : preset.id === "soul-point"
      ? [
          { x: 380, y: 420 },
          { x: 545, y: 615 },
          { x: 510, y: 565 },
          { x: 575, y: 695 },
          { x: 535, y: 660 },
        ]
      : [
          { x: 375, y: 465 },
          { x: 535, y: 650 },
          { x: 360, y: 630 },
          { x: 430, y: 695 },
          { x: 490, y: 660 },
        ];

  const redStart: MapPoint[] = [
    { x: 745, y: 210 },
    { x: 605, y: 385 },
    { x: 545, y: 455 },
    { x: 695, y: 545 },
    { x: 625, y: 470 },
  ];

  const redEnd: MapPoint[] = isBaron
    ? [
        { x: 445, y: 225 },
        { x: 355, y: 245 },
        { x: 465, y: 355 },
        { x: 415, y: 270 },
        { x: 470, y: 295 },
      ]
    : [
        { x: 735, y: 590 },
        { x: 715, y: 695 },
        { x: 655, y: 635 },
        { x: 745, y: 745 },
        { x: 710, y: 665 },
      ];

  const blueTargets = counterfactualActive ? blueRecommendedEnd : blueHoldEnd;

  const units: UnitState[] = [
    ...preset.rosterBlue.map((member, idx) => ({
      id: `blue-${member.role.toLowerCase()}`,
      team: "blue" as const,
      role: member.role,
      champion: member.champion,
      position: lerpPoint(blueStart[idx], blueTargets[idx], t),
      targetPosition: blueTargets[idx],
      healthPct: counterfactualActive ? 96 - idx * 2 : 84 - idx * 4,
      ultimateReady: counterfactualActive ? true : idx !== 2,
      tpReady: member.role === "TOP" || member.role === "MID",
    })),
    ...preset.rosterRed.map((member, idx) => ({
      id: `red-${member.role.toLowerCase()}`,
      team: "red" as const,
      role: member.role,
      champion: member.champion,
      position: lerpPoint(redStart[idx], redEnd[idx], t),
      targetPosition: redEnd[idx],
      healthPct: 92 - idx * 3,
      ultimateReady: true,
      tpReady: member.role === "TOP",
    })),
  ];

  const wards: WardNode[] = isBaron
    ? [
        {
          id: "w-baron-pit",
          team: counterfactualActive ? "blue" : "red",
          kind: "control",
          position: { x: 342, y: 296 },
          radius: 78,
          active: true,
          contested: !counterfactualActive,
        },
        {
          id: "w-pixel-top",
          team: "blue",
          kind: "stealth",
          position: { x: 412, y: 378 },
          radius: 68,
          active: counterfactualActive || t < 0.45,
          contested: false,
        },
        {
          id: "w-choke-red",
          team: counterfactualActive ? "blue" : "red",
          kind: "stealth",
          position: { x: 462, y: 262 },
          radius: 72,
          active: true,
          contested: true,
        },
      ]
    : [
        {
          id: "w-dragon-pit",
          team: counterfactualActive ? "blue" : "red",
          kind: "control",
          position: { x: 660, y: 695 },
          radius: 78,
          active: true,
          contested: !counterfactualActive,
        },
        {
          id: "w-river-mid",
          team: "blue",
          kind: "stealth",
          position: { x: 585, y: 605 },
          radius: 70,
          active: counterfactualActive || t < 0.4,
          contested: false,
        },
        {
          id: "w-tri-bot",
          team: counterfactualActive ? "blue" : "red",
          kind: "stealth",
          position: { x: 755, y: 645 },
          radius: 70,
          active: true,
          contested: true,
        },
      ];

  const waves: LaneWaveState[] = [
    {
      lane: "top",
      pressure: waveTop,
      priorityTeam: waveTop > 10 ? "blue" : waveTop < -10 ? "red" : "even",
      clashPoint: {
        x: Math.round(lerp(135, 720, (waveTop + 100) / 200)),
        y: Math.round(lerp(660, 145, (waveTop + 100) / 200)),
      },
    },
    {
      lane: "mid",
      pressure: waveMid,
      priorityTeam: waveMid > 10 ? "blue" : waveMid < -10 ? "red" : "even",
      clashPoint: {
        x: Math.round(lerp(280, 720, (waveMid + 100) / 200)),
        y: Math.round(lerp(720, 280, (waveMid + 100) / 200)),
      },
    },
    {
      lane: "bot",
      pressure: waveBot,
      priorityTeam: waveBot > 10 ? "blue" : waveBot < -10 ? "red" : "even",
      clashPoint: {
        x: Math.round(lerp(280, 855, (waveBot + 100) / 200)),
        y: Math.round(lerp(860, 340, (waveBot + 100) / 200)),
      },
    },
  ];

  const arrows: RotationArrow[] = counterfactualActive
    ? [
        {
          id: "rot-core",
          label: `Anchor ${preset.objectiveName}`,
          from: blueStart[1],
          to: { x: obj.x + 48, y: obj.y + 42 },
          mode: "recommended",
          role: "TEAM",
        },
        {
          id: "rot-trade",
          label: preset.id === "elder-defense" ? "1-3-1 Stabilize" : "Cross-Map Pressure",
          from: blueStart[0],
          to: preset.tradeAnchor,
          mode: "recommended",
          role: "TOP",
        },
      ]
    : [
        {
          id: "risk-facecheck",
          label: "Blind Choke Risk",
          from: { x: 455, y: 525 },
          to: { x: obj.x + 65, y: obj.y + 35 },
          mode: "risk",
          role: "TEAM",
        },
      ];

  return { units, wards, waves, arrows };
}

/**
 * Evaluate a single deterministic tick of a coaching scenario.
 */
export function evaluateTick(
  scenarioId: ScenarioId,
  tickInput: number,
  counterfactualActive = true,
  seed = DEFAULT_SIMULATION_SEED,
): TickSnapshot {
  const preset = SCENARIO_PRESETS[scenarioId];
  const tick = clamp(Math.round(tickInput), 0, preset.totalTicks);
  const matchClockSec = preset.startClockSec + tick;
  const secondsToObjective = preset.objectiveClockSec - matchClockSec;

  const recEval = computeModeEval(preset, tick, true, seed);
  const holdEval = computeModeEval(preset, tick, false, seed);
  const activeEval = counterfactualActive ? recEval : holdEval;

  const counterfactualDeltaBps = recEval.winProbabilityBps - holdEval.winProbabilityBps;
  const callouts = buildCallouts(
    preset,
    tick,
    secondsToObjective,
    counterfactualDeltaBps,
  );
  const primaryCallout = callouts[0];

  const { units, wards, waves, arrows } = buildMapEntities(
    preset,
    tick,
    counterfactualActive,
    activeEval.waveMid,
    activeEval.waveTop,
    activeEval.waveBot,
  );

  const matchClockLabel = formatMatchClock(matchClockSec);
  const objectiveCountdownLabel = formatObjectiveCountdown(secondsToObjective);

  const calloutLogEntry = counterfactualActive
    ? `[${matchClockLabel}] ${primaryCallout.priority} ${primaryCallout.title} (${formatPctDelta(counterfactualDeltaBps)} vs hold)`
    : `[${matchClockLabel}] HOLD POSTURE: ${primaryCallout.title} skipped (${formatPctDelta(holdEval.rawDeltaBps)} net)`;

  const digestPayload = [
    scenarioId,
    tick,
    counterfactualActive ? 1 : 0,
    seed >>> 0,
    activeEval.winProbabilityBps,
    activeEval.rawDeltaBps,
    primaryCallout.code,
  ].join("|");

  const tickHashHex = fnv1a32(digestPayload).toString(16).padStart(8, "0");

  return {
    scenarioId,
    tick,
    matchClockSec,
    matchClockLabel,
    secondsToObjective,
    objectiveCountdownLabel,
    counterfactualActive,
    baselineWinProbBps: preset.baselineWinProbBps,
    rawDeltaBps: activeEval.rawDeltaBps,
    winProbabilityBps: activeEval.winProbabilityBps,
    winProbabilityPct: Number((activeEval.winProbabilityBps / 100).toFixed(1)),
    recommendedWinProbBps: recEval.winProbabilityBps,
    holdWinProbBps: holdEval.winProbabilityBps,
    counterfactualDeltaBps,
    counterfactualDeltaPct: Number((counterfactualDeltaBps / 100).toFixed(1)),
    visionSharePct: activeEval.visionSharePct,
    goldDiff: activeEval.goldDiff,
    attribution: activeEval.attribution,
    callouts,
    primaryCallout,
    units,
    wards,
    waves,
    arrows,
    calloutLogEntry,
    tickHashHex,
  };
}

/**
 * Simulate an entire phase deterministically (ticks 0..totalTicks).
 */
export function simulatePhase(
  scenarioId: ScenarioId,
  counterfactualActive = true,
  seed = DEFAULT_SIMULATION_SEED,
): PhaseSimulation {
  const preset = SCENARIO_PRESETS[scenarioId];
  const snapshots: TickSnapshot[] = [];
  for (let tick = 0; tick <= preset.totalTicks; tick += 1) {
    snapshots.push(evaluateTick(scenarioId, tick, counterfactualActive, seed));
  }
  const replayHash = fnv1a32(
    snapshots.map((s) => s.tickHashHex).join(":"),
  )
    .toString(16)
    .padStart(8, "0");

  return {
    scenarioId,
    seed,
    counterfactualActive,
    snapshots,
    replayHash,
  };
}

/**
 * Build a post-phase coaching digest summarizing turning points, attribution drivers, and actions.
 */
export function buildCoachingDigest(
  scenarioId: ScenarioId,
  currentTick: number,
  counterfactualActive = true,
  seed = DEFAULT_SIMULATION_SEED,
): CoachingDigest {
  const preset = SCENARIO_PRESETS[scenarioId];
  const simActive = simulatePhase(scenarioId, counterfactualActive, seed);
  const simRec = simulatePhase(scenarioId, true, seed);
  const simHold = simulatePhase(scenarioId, false, seed);

  const clampedTick = clamp(Math.round(currentTick), 0, preset.totalTicks);
  const first = simActive.snapshots[0];
  const focus = simActive.snapshots[clampedTick];
  const finalRec = simRec.snapshots[clampedTick];
  const finalHold = simHold.snapshots[clampedTick];

  // Turning point = tick with largest counterfactual win-probability divergence
  let turningTick = 0;
  let maxGap = -Infinity;
  for (let i = 0; i <= preset.totalTicks; i += 1) {
    const gap =
      simRec.snapshots[i].winProbabilityBps - simHold.snapshots[i].winProbabilityBps;
    if (gap > maxGap) {
      maxGap = gap;
      turningTick = i;
    }
  }

  const sortedPositive = [...finalRec.attribution].sort(
    (a, b) => b.deltaBps - a.deltaBps,
  );
  const sortedNegative = [...finalHold.attribution].sort(
    (a, b) => a.deltaBps - b.deltaBps,
  );

  const netUpliftBps = finalRec.winProbabilityBps - finalHold.winProbabilityBps;

  return {
    scenarioId,
    scenarioName: preset.name,
    seed,
    currentTick: clampedTick,
    counterfactualActive,
    startWinProbPct: first.winProbabilityPct,
    endWinProbPct: focus.winProbabilityPct,
    recommendedFinalPct: finalRec.winProbabilityPct,
    holdFinalPct: finalHold.winProbabilityPct,
    netCounterfactualUpliftPct: Number((netUpliftBps / 100).toFixed(1)),
    netCounterfactualUpliftBps: netUpliftBps,
    turningPointTick: turningTick,
    turningPointClock: simRec.snapshots[turningTick].matchClockLabel,
    topDriver: sortedPositive[0],
    weakestHoldDriver: sortedNegative[0],
    keyTakeaways: [
      `${sortedPositive[0].label} contributes ${formatBpsDelta(sortedPositive[0].deltaBps)} when executed cleanly.`,
      `Holding posture loses ${formatBpsDelta(Math.abs(sortedNegative[0].deltaBps))} in ${sortedNegative[0].label.toLowerCase()}.`,
      `Peak counterfactual divergence hits at ${simRec.snapshots[turningTick].matchClockLabel} (${formatPctDelta(maxGap)} swing).`,
    ],
    topCallouts: focus.callouts.slice(0, 3),
  };
}

/**
 * Verify deterministic replay integrity and exact basis-point attribution invariants.
 */
export function verifyDeterministicReplay(
  scenarioId: ScenarioId,
  counterfactualActive = true,
  seed = DEFAULT_SIMULATION_SEED,
): ReplayVerificationResult {
  const runA = simulatePhase(scenarioId, counterfactualActive, seed);
  const runB = simulatePhase(scenarioId, counterfactualActive, seed);

  let maxDrift = 0;
  let valid = runA.replayHash === runB.replayHash;

  for (let i = 0; i < runA.snapshots.length; i += 1) {
    const a = runA.snapshots[i];
    const b = runB.snapshots[i];
    if (a.tickHashHex !== b.tickHashHex || a.winProbabilityBps !== b.winProbabilityBps) {
      valid = false;
    }
    const attrSum = a.attribution.reduce((acc, f) => acc + f.deltaBps, 0);
    const drift = Math.abs(attrSum - a.rawDeltaBps);
    if (drift > maxDrift) {
      maxDrift = drift;
    }
    if (drift !== 0) {
      valid = false;
    }
    const expectedWin = clamp(a.baselineWinProbBps + a.rawDeltaBps, 500, 9500);
    if (a.winProbabilityBps !== expectedWin) {
      valid = false;
    }
  }

  return {
    valid,
    scenarioId,
    seed,
    ticksChecked: runA.snapshots.length,
    digestHex: runA.replayHash,
    maxInvariantDriftBps: maxDrift,
  };
}

/**
 * Export structured JSON coaching briefing matching .junie/guidelines.md schema.
 */
export function exportBriefingJson(
  scenarioId: ScenarioId,
  currentTick: number,
  counterfactualActive = true,
  seed = DEFAULT_SIMULATION_SEED,
): string {
  const preset = SCENARIO_PRESETS[scenarioId];
  const sim = simulatePhase(scenarioId, counterfactualActive, seed);
  const verification = verifyDeterministicReplay(scenarioId, counterfactualActive, seed);
  const summary = buildCoachingDigest(scenarioId, currentTick, counterfactualActive, seed);

  const payload: CoachingBriefingExport = {
    schemaVersion: "macropulse.briefing.v1",
    scenarioId,
    scenarioName: preset.name,
    seed,
    counterfactualMode: counterfactualActive ? "execute_recommended" : "hold_posture",
    replayVerification: verification,
    summary,
    timeline: sim.snapshots
      .filter((_, idx) => idx % 5 === 0 || idx === sim.snapshots.length - 1)
      .map((snap) => {
        const attributionBps = snap.attribution.reduce(
          (acc, factor) => {
            acc[factor.id] = factor.deltaBps;
            return acc;
          },
          {} as Record<AttributionFactorId, number>,
        );
        return {
          tick: snap.tick,
          clock: snap.matchClockLabel,
          winProbabilityBps: snap.winProbabilityBps,
          counterfactualDeltaBps: snap.counterfactualDeltaBps,
          primaryCalloutCode: snap.primaryCallout.code,
          attributionBps,
          tickHashHex: snap.tickHashHex,
        };
      }),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Export concise Markdown post-phase coaching briefing.
 */
export function exportBriefingMarkdown(
  scenarioId: ScenarioId,
  currentTick: number,
  counterfactualActive = true,
  seed = DEFAULT_SIMULATION_SEED,
): string {
  const digest = buildCoachingDigest(scenarioId, currentTick, counterfactualActive, seed);
  const verification = verifyDeterministicReplay(scenarioId, counterfactualActive, seed);
  const modeLabel = counterfactualActive ? "Execute Recommended Call" : "Hold Current Posture";

  const lines = [
    `# MacroPulse Coach Briefing — ${digest.scenarioName}`,
    "",
    `- **Scenario ID:** \`${digest.scenarioId}\``,
    `- **Mode:** ${modeLabel}`,
    `- **Tick / Clock:** ${digest.currentTick} (${evaluateTick(scenarioId, digest.currentTick, counterfactualActive, seed).matchClockLabel})`,
    `- **Win Probability (Recommended vs Hold):** ${digest.recommendedFinalPct.toFixed(1)}% vs ${digest.holdFinalPct.toFixed(1)}% (${formatPctDelta(digest.netCounterfactualUpliftBps)} / ${formatBpsDelta(digest.netCounterfactualUpliftBps)})`,
    `- **Replay Verification:** ${verification.valid ? "PASS" : "FAIL"} (\`${verification.digestHex}\`, ${verification.ticksChecked} ticks, drift ${verification.maxInvariantDriftBps} bps)`,
    "",
    "## Top Tactical Takeaways",
    ...digest.keyTakeaways.map((t) => `- ${t}`),
    "",
    "## Priority Callouts",
    ...digest.topCallouts.map(
      (c) =>
        `- **${c.priority} — ${c.title}** (${c.windowLabel}): ${c.rationale} [Uplift ${formatPctDelta(c.upliftBps)}, Blind Risk ${formatPctDelta(c.blindRiskBps)}]`,
    ),
    "",
  ];

  return lines.join("\n");
}

export function getAllScenarios(): ScenarioPreset[] {
  return SCENARIO_ORDER.map((id) => SCENARIO_PRESETS[id]);
}
