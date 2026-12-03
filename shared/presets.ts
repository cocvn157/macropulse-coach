import type { ScenarioId, ScenarioPreset } from "./types";

export const SCENARIO_PRESETS: Record<ScenarioId, ScenarioPreset> = {
  "baron-setup": {
    id: "baron-setup",
    code: "01",
    name: "Baron Setup 24:00",
    objectiveName: "Baron Nashor",
    matchTimestampLabel: "24:00",
    subtitle: "45s pre-spawn reset window, mid priority anchor, top-side river choke control",
    blueTeamName: "C9 Blue",
    redTeamName: "Red Squad",
    startClockSec: 23 * 60 + 15, // 23:15
    objectiveClockSec: 24 * 60, // 24:00
    totalTicks: 75,
    baselineWinProbBps: 4920,
    baseGoldDiff: -650,
    objectiveAnchor: { x: 318, y: 274 }, // Baron Pit
    tradeAnchor: { x: 825, y: 845 }, // Bot Tier-2 Trade
    rosterBlue: [
      { role: "TOP", champion: "K'Sante" },
      { role: "JGL", champion: "Viego" },
      { role: "MID", champion: "Orianna" },
      { role: "BOT", champion: "Kai'Sa" },
      { role: "SUP", champion: "Rell" },
    ],
    rosterRed: [
      { role: "TOP", champion: "Gnar" },
      { role: "JGL", champion: "Sejuani" },
      { role: "MID", champion: "Azir" },
      { role: "BOT", champion: "Xayah" },
      { role: "SUP", champion: "Rakan" },
    ],
  },
  "soul-point": {
    id: "soul-point",
    code: "02",
    name: "Soul Point 28:15",
    objectiveName: "Infernal Soul",
    matchTimestampLabel: "28:15",
    subtitle: "3rd-vs-2nd dragon stack contested at bot river, cross-map Tier-2 top trade option",
    blueTeamName: "C9 Blue",
    redTeamName: "Red Squad",
    startClockSec: 27 * 60 + 30, // 27:30
    objectiveClockSec: 28 * 60 + 15, // 28:15
    totalTicks: 75,
    baselineWinProbBps: 5150,
    baseGoldDiff: 900,
    objectiveAnchor: { x: 682, y: 726 }, // Dragon Pit
    tradeAnchor: { x: 215, y: 155 }, // Top Tier-2 Trade
    rosterBlue: [
      { role: "TOP", champion: "Jax" },
      { role: "JGL", champion: "Maokai" },
      { role: "MID", champion: "Taliyah" },
      { role: "BOT", champion: "Varus" },
      { role: "SUP", champion: "Nautilus" },
    ],
    rosterRed: [
      { role: "TOP", champion: "Renekton" },
      { role: "JGL", champion: "Vi" },
      { role: "MID", champion: "Ahri" },
      { role: "BOT", champion: "Jinx" },
      { role: "SUP", champion: "Thresh" },
    ],
  },
  "elder-defense": {
    id: "elder-defense",
    code: "03",
    name: "Elder Base Defense 36:40",
    objectiveName: "Elder Dragon",
    matchTimestampLabel: "36:40",
    subtitle: "Exposed mid inhibitor, 1-3-1 wave stabilization vs blind facecheck into Elder river",
    blueTeamName: "C9 Blue",
    redTeamName: "Red Squad",
    startClockSec: 35 * 60 + 55, // 35:55
    objectiveClockSec: 36 * 60 + 40, // 36:40
    totalTicks: 75,
    baselineWinProbBps: 4480,
    baseGoldDiff: -2400,
    objectiveAnchor: { x: 682, y: 726 }, // Elder Pit
    tradeAnchor: { x: 318, y: 274 }, // Baron Bait / Top Push
    rosterBlue: [
      { role: "TOP", champion: "Aatrox" },
      { role: "JGL", champion: "Lee Sin" },
      { role: "MID", champion: "Syndra" },
      { role: "BOT", champion: "Zeri" },
      { role: "SUP", champion: "Lulu" },
    ],
    rosterRed: [
      { role: "TOP", champion: "Rumble" },
      { role: "JGL", champion: "Skarner" },
      { role: "MID", champion: "Corki" },
      { role: "BOT", champion: "Ezreal" },
      { role: "SUP", champion: "Braum" },
    ],
  },
};

export const SCENARIO_ORDER: ScenarioId[] = [
  "baron-setup",
  "soul-point",
  "elder-defense",
];
