export type ScenarioId = "baron-setup" | "soul-point" | "elder-defense";

export type RoleTag = "TOP" | "JGL" | "MID" | "BOT" | "SUP";

export type TeamSide = "blue" | "red";

export type AttributionFactorId =
  | "visionControl"
  | "objectiveTempo"
  | "goldDiff"
  | "wavePriority"
  | "cooldownReadiness";

export type CalloutPriority = "P1" | "P2" | "P3" | "P4";

export type CalloutCode =
  | "RESET_45S_PRE_OBJECTIVE"
  | "DEEP_WARD_CHOKE_SWEEP"
  | "CROSS_MAP_TOWER_TRADE"
  | "SPLIT_131_PRESSURE"
  | "ANCHOR_RIVER_PRIO"
  | "DENY_PIT_VISION";

export interface MapPoint {
  /** Normalized minimap coordinate 0..1000 (x: left->right, y: top->bottom) */
  x: number;
  y: number;
}

export interface UnitState {
  id: string;
  team: TeamSide;
  role: RoleTag;
  champion: string;
  position: MapPoint;
  targetPosition: MapPoint;
  healthPct: number;
  ultimateReady: boolean;
  tpReady: boolean;
}

export interface WardNode {
  id: string;
  team: TeamSide;
  kind: "stealth" | "control";
  position: MapPoint;
  radius: number;
  active: boolean;
  contested: boolean;
}

export interface LaneWaveState {
  lane: "top" | "mid" | "bot";
  /** -100 (pushed deep to Blue) .. +100 (pushed deep to Red) */
  pressure: number;
  priorityTeam: TeamSide | "even";
  clashPoint: MapPoint;
}

export interface RotationArrow {
  id: string;
  label: string;
  from: MapPoint;
  to: MapPoint;
  mode: "recommended" | "risk";
  role: RoleTag | "TEAM";
}

export interface AttributionFactor {
  id: AttributionFactorId;
  label: string;
  /** Exact basis points contributed to win probability */
  deltaBps: number;
  /** Human-readable telemetry reading (e.g., "68% river share") */
  metricDisplay: string;
  /** Normalized metric 0..100 for display bars */
  metricPct: number;
}

export interface CalloutRecommendation {
  id: string;
  code: CalloutCode;
  priority: CalloutPriority;
  title: string;
  rationale: string;
  /** Recommended execution window in seconds relative to objective spawn */
  windowLabel: string;
  /** Counterfactual win-rate uplift in basis points when executed vs blind hold */
  upliftBps: number;
  /** Blind/unadapted posture delta in basis points */
  blindRiskBps: number;
  confidencePct: number;
  rolesInvolved: RoleTag[];
  activeAtTick: boolean;
}

export interface ScenarioPreset {
  id: ScenarioId;
  code: string;
  name: string;
  objectiveName: string;
  matchTimestampLabel: string;
  subtitle: string;
  blueTeamName: string;
  redTeamName: string;
  /** Start match clock in seconds */
  startClockSec: number;
  /** Objective spawn/contest clock in seconds */
  objectiveClockSec: number;
  /** Total ticks in phase (1 tick = 1 second) */
  totalTicks: number;
  /** Baseline win probability in basis points (e.g. 5000 = 50.0%) */
  baselineWinProbBps: number;
  /** Base gold difference in gold (positive = Blue ahead) */
  baseGoldDiff: number;
  objectiveAnchor: MapPoint;
  tradeAnchor: MapPoint;
  rosterBlue: ReadonlyArray<{ role: RoleTag; champion: string }>;
  rosterRed: ReadonlyArray<{ role: RoleTag; champion: string }>;
}

export interface TickSnapshot {
  scenarioId: ScenarioId;
  tick: number;
  matchClockSec: number;
  matchClockLabel: string;
  secondsToObjective: number;
  objectiveCountdownLabel: string;
  counterfactualActive: boolean;
  baselineWinProbBps: number;
  rawDeltaBps: number;
  winProbabilityBps: number;
  winProbabilityPct: number;
  recommendedWinProbBps: number;
  holdWinProbBps: number;
  counterfactualDeltaBps: number;
  counterfactualDeltaPct: number;
  visionSharePct: number;
  goldDiff: number;
  attribution: AttributionFactor[];
  callouts: CalloutRecommendation[];
  primaryCallout: CalloutRecommendation;
  units: UnitState[];
  wards: WardNode[];
  waves: LaneWaveState[];
  arrows: RotationArrow[];
  calloutLogEntry: string;
  tickHashHex: string;
}

export interface PhaseSimulation {
  scenarioId: ScenarioId;
  seed: number;
  counterfactualActive: boolean;
  snapshots: TickSnapshot[];
  replayHash: string;
}

export interface CoachingDigest {
  scenarioId: ScenarioId;
  scenarioName: string;
  seed: number;
  currentTick: number;
  counterfactualActive: boolean;
  startWinProbPct: number;
  endWinProbPct: number;
  recommendedFinalPct: number;
  holdFinalPct: number;
  netCounterfactualUpliftPct: number;
  netCounterfactualUpliftBps: number;
  turningPointTick: number;
  turningPointClock: string;
  topDriver: AttributionFactor;
  weakestHoldDriver: AttributionFactor;
  keyTakeaways: string[];
  topCallouts: CalloutRecommendation[];
}

export interface ReplayVerificationResult {
  valid: boolean;
  scenarioId: ScenarioId;
  seed: number;
  ticksChecked: number;
  digestHex: string;
  maxInvariantDriftBps: number;
}

export interface CoachingBriefingExport {
  schemaVersion: "macropulse.briefing.v1";
  scenarioId: ScenarioId;
  scenarioName: string;
  seed: number;
  counterfactualMode: "execute_recommended" | "hold_posture";
  replayVerification: ReplayVerificationResult;
  summary: CoachingDigest;
  timeline: Array<{
    tick: number;
    clock: string;
    winProbabilityBps: number;
    counterfactualDeltaBps: number;
    primaryCalloutCode: CalloutCode;
    attributionBps: Record<AttributionFactorId, number>;
    tickHashHex: string;
  }>;
}
