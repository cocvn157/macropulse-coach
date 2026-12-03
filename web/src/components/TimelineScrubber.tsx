import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import type { ScenarioPreset, TickSnapshot } from "@shared/types";

interface TimelineScrubberProps {
  preset: ScenarioPreset;
  snapshots: TickSnapshot[];
  currentTick: number;
  isPlaying: boolean;
  playbackSpeed: 1 | 2;
  counterfactualActive: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onTickChange: (tick: number) => void;
  onSpeedToggle: () => void;
}

export function TimelineScrubber({
  preset,
  snapshots,
  currentTick,
  isPlaying,
  playbackSpeed,
  counterfactualActive,
  onTogglePlay,
  onReset,
  onTickChange,
  onSpeedToggle,
}: TimelineScrubberProps) {
  const maxTick = preset.totalTicks;
  const spawnTick = preset.objectiveClockSec - preset.startClockSec;
  const spawnPct = (spawnTick / maxTick) * 100;
  const currentSnap = snapshots[currentTick] ?? snapshots[0];

  // Build SVG polyline points for Recommended vs Hold Win Probability curves
  const width = 600;
  const height = 56;
  const toCoords = (bps: number, idx: number) => {
    const x = (idx / maxTick) * width;
    // Scale 35%..70% (3500..7000 bps) neatly inside chart
    const clamped = Math.max(3500, Math.min(7000, bps));
    const y = height - ((clamped - 3500) / 3500) * (height - 10) - 5;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const recPoints = snapshots
    .map((s, i) => toCoords(s.recommendedWinProbBps, i))
    .join(" ");
  const holdPoints = snapshots
    .map((s, i) => toCoords(s.holdWinProbBps, i))
    .join(" ");
  const cursorX = ((currentTick / maxTick) * width).toFixed(1);
  const spawnX = ((spawnTick / maxTick) * width).toFixed(1);

  return (
    <div className="surface-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause simulation" : "Play simulation"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#EEF2F8] px-3 text-[13px] font-medium text-[#0B0F17] transition-colors duration-150 hover:bg-[#DCE4F0]"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Play className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>

          <button
            type="button"
            onClick={() => onTickChange(Math.max(0, currentTick - 5))}
            aria-label="Step back 5 seconds"
            className="surface-raised inline-flex h-8 w-8 items-center justify-center text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            <SkipBack className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => onTickChange(Math.min(maxTick, currentTick + 5))}
            aria-label="Step forward 5 seconds"
            className="surface-raised inline-flex h-8 w-8 items-center justify-center text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            <SkipForward className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset phase timeline"
            className="surface-raised inline-flex h-8 items-center gap-1.5 px-2.5 text-[12px] text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onSpeedToggle}
            className="surface-raised font-mono-tabular inline-flex h-8 items-center px-2.5 text-[12px] text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            {playbackSpeed}x
          </button>
        </div>

        <div className="font-mono-tabular flex items-center gap-3 text-[12px]">
          <span className="text-[#9FAAC0]">
            Clock{" "}
            <strong className="font-medium text-[#EEF2F8]">
              {currentSnap.matchClockLabel}
            </strong>
          </span>
          <span className="rounded bg-[#1A2233] px-2 py-0.5 text-[#F59E0B]">
            {preset.objectiveName} {currentSnap.objectiveCountdownLabel}
          </span>
          <span className="text-[#6E7B94]">
            Tick {String(currentTick).padStart(2, "0")}/{maxTick}
          </span>
        </div>
      </div>

      {/* Counterfactual Win-Probability Trajectory Preview */}
      <div className="mt-3 rounded-lg border border-[rgba(238,242,248,0.06)] bg-[#0D131E] px-3 py-2">
        <div className="mb-1 flex items-center justify-between text-[11px] text-[#6E7B94]">
          <span>Counterfactual win-probability trajectory</span>
          <div className="font-mono-tabular flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-[#38BDF8]">
              <span className="h-1.5 w-3 rounded-sm bg-[#38BDF8]" />
              Recommended
            </span>
            <span className="inline-flex items-center gap-1 text-[#F59E0B]">
              <span className="h-1.5 w-3 rounded-sm bg-[#F59E0B]" />
              Hold posture
            </span>
          </div>
        </div>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-14 w-full overflow-visible"
          role="img"
          aria-label="Counterfactual win probability curve"
        >
          <line
            x1="0"
            y1={height / 2}
            x2={width}
            y2={height / 2}
            stroke="rgba(238,242,248,0.08)"
            strokeDasharray="3 3"
          />
          <line
            x1={spawnX}
            y1="0"
            x2={spawnX}
            y2={height}
            stroke="rgba(245,158,11,0.45)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <polyline
            fill="none"
            stroke="#F59E0B"
            strokeWidth={counterfactualActive ? "1.5" : "2.25"}
            strokeOpacity={counterfactualActive ? "0.55" : "1"}
            points={holdPoints}
          />
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth={counterfactualActive ? "2.25" : "1.5"}
            strokeOpacity={counterfactualActive ? "1" : "0.55"}
            points={recPoints}
          />
          <line
            x1={cursorX}
            y1="0"
            x2={cursorX}
            y2={height}
            stroke="#EEF2F8"
            strokeWidth="1.25"
          />
        </svg>
      </div>

      {/* Scrubbing range control */}
      <div className="relative mt-3">
        <input
          type="range"
          min={0}
          max={maxTick}
          value={currentTick}
          onChange={(e) => onTickChange(Number(e.target.value))}
          aria-label="Timeline tick scrubber"
          className="tactical-slider w-full"
        />
        <div className="font-mono-tabular relative mt-1 flex items-center justify-between text-[11px] text-[#6E7B94]">
          <span>{snapshots[0]?.matchClockLabel}</span>
          <span
            style={{ left: `${spawnPct}%` }}
            className="absolute -translate-x-1/2 text-[#F59E0B]"
          >
            Spawn {preset.matchTimestampLabel}
          </span>
          <span>{snapshots[maxTick]?.matchClockLabel}</span>
        </div>
      </div>
    </div>
  );
}
