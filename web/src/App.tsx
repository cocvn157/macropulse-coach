import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, GitCompare } from "lucide-react";
import {
  DEFAULT_SIMULATION_SEED,
  evaluateTick,
  formatBpsDelta,
  formatPctDelta,
  getAllScenarios,
  simulatePhase,
} from "@shared/coachEngine";
import { SCENARIO_PRESETS } from "@shared/presets";
import type { CalloutRecommendation, ScenarioId } from "@shared/types";
import { AttributionPanel } from "./components/AttributionPanel";
import { CalloutPanel } from "./components/CalloutPanel";
import { DigestSection } from "./components/DigestSection";
import { MinimapCanvas } from "./components/MinimapCanvas";
import { TimelineScrubber } from "./components/TimelineScrubber";

export function App() {
  const scenarios = useMemo(() => getAllScenarios(), []);
  const [scenarioId, setScenarioId] = useState<ScenarioId>("baron-setup");
  const [currentTick, setCurrentTick] = useState<number>(30);
  const [counterfactualActive, setCounterfactualActive] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2>(1);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [selectedCalloutId, setSelectedCalloutId] = useState<string | null>(null);
  const lastSpokenCalloutRef = useRef<string>("");

  const preset = SCENARIO_PRESETS[scenarioId];

  const phaseSim = useMemo(
    () =>
      simulatePhase(scenarioId, counterfactualActive, DEFAULT_SIMULATION_SEED),
    [scenarioId, counterfactualActive],
  );

  const snapshot = useMemo(
    () =>
      evaluateTick(
        scenarioId,
        currentTick,
        counterfactualActive,
        DEFAULT_SIMULATION_SEED,
      ),
    [scenarioId, currentTick, counterfactualActive],
  );

  const calloutHistory = useMemo(() => {
    const start = Math.max(0, currentTick - 3);
    const items: string[] = [];
    for (let t = currentTick; t >= start; t -= 1) {
      const snap = phaseSim.snapshots[t];
      if (snap) items.push(snap.calloutLogEntry);
    }
    return items;
  }, [phaseSim, currentTick]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = playbackSpeed === 2 ? 420 : 850;
    const timer = window.setInterval(() => {
      setCurrentTick((prev) => {
        if (prev >= preset.totalTicks) {
          setIsPlaying(false);
          return preset.totalTicks;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, preset.totalTicks]);

  // Browser-safe Web Speech API cue when voice mode is enabled
  useEffect(() => {
    if (!voiceEnabled) {
      setIsSpeaking(false);
      return;
    }
    const calloutKey = `${scenarioId}:${snapshot.primaryCallout.code}:${counterfactualActive}`;
    if (lastSpokenCalloutRef.current === calloutKey) return;
    lastSpokenCalloutRef.current = calloutKey;

    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const phrase = counterfactualActive
        ? `${snapshot.primaryCallout.priority}. ${snapshot.primaryCallout.title}.`
        : `Hold posture warning. Blind contest drops win probability.`;
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.rate = 1.05;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  }, [voiceEnabled, scenarioId, snapshot.primaryCallout, counterfactualActive]);

  const handleSelectScenario = useCallback((id: ScenarioId) => {
    setScenarioId(id);
    setCurrentTick(30);
    setIsPlaying(false);
    setSelectedCalloutId(null);
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentTick(0);
    setSelectedCalloutId(null);
  }, []);

  // Keyboard shortcuts: Space (play/pause), 1/2/3 (preset), C (counterfactual), R (reset)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (event.key === "1") {
        handleSelectScenario("baron-setup");
      } else if (event.key === "2") {
        handleSelectScenario("soul-point");
      } else if (event.key === "3") {
        handleSelectScenario("elder-defense");
      } else if (event.key.toLowerCase() === "c") {
        setCounterfactualActive((prev) => !prev);
      } else if (event.key.toLowerCase() === "r") {
        handleReset();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleReset, handleSelectScenario]);

  const handleSelectCallout = (callout: CalloutRecommendation) => {
    setSelectedCalloutId(callout.id);
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#EEF2F8]">
      {/* Quiet Broadcast Top Bar */}
      <header className="border-b border-[rgba(238,242,248,0.08)] bg-[#0B0F17]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,242,248,0.12)] bg-[#131A26]"
            >
              <Activity className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[16px] font-semibold tracking-tight text-[#EEF2F8]">
                  MacroPulse Coach
                </h1>
                <span className="font-mono-tabular rounded bg-[#131A26] px-1.5 py-0.5 text-[11px] text-[#9FAAC0]">
                  {preset.matchTimestampLabel}
                </span>
              </div>
              <p className="text-[12px] text-[#6E7B94]">
                {preset.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3 Scenario Presets */}
            <nav
              aria-label="Scenario presets"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[rgba(238,242,248,0.08)] bg-[#131A26] p-1"
            >
              {scenarios.map((item, idx) => {
                const active = item.id === scenarioId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectScenario(item.id)}
                    aria-pressed={active}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-[#1A2233] text-[#EEF2F8] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "text-[#9FAAC0] hover:text-[#EEF2F8]"
                    }`}
                  >
                    <span className="keycap">{idx + 1}</span>
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </nav>

            {/* Counterfactual Toggle */}
            <button
              type="button"
              onClick={() => setCounterfactualActive((prev) => !prev)}
              aria-pressed={counterfactualActive}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[12px] font-medium transition-colors duration-150 ${
                counterfactualActive
                  ? "border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#EEF2F8]"
                  : "border-[#F59E0B]/50 bg-[#F59E0B]/12 text-[#F59E0B]"
              }`}
            >
              <GitCompare className="h-4 w-4" strokeWidth={1.5} />
              <span>
                {counterfactualActive
                  ? "Execute Recommended Call"
                  : "Hold Current Posture"}
              </span>
              <span className="keycap">C</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Tactical Workbench */}
      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Stage: Tactical Minimap + Synchronized Objective Timeline */}
          <div className="space-y-4 lg:col-span-7">
            <MinimapCanvas preset={preset} snapshot={snapshot} />
            <TimelineScrubber
              preset={preset}
              snapshots={phaseSim.snapshots}
              currentTick={currentTick}
              isPlaying={isPlaying}
              playbackSpeed={playbackSpeed}
              counterfactualActive={counterfactualActive}
              onTogglePlay={() => setIsPlaying((prev) => !prev)}
              onReset={handleReset}
              onTickChange={(t) => {
                setIsPlaying(false);
                setCurrentTick(t);
              }}
              onSpeedToggle={() =>
                setPlaybackSpeed((prev) => (prev === 1 ? 2 : 1))
              }
            />
          </div>

          {/* Right Telemetry Column: Win Prob + Attribution + Callouts */}
          <div className="space-y-4 lg:col-span-5">
            {/* Win Probability & Counterfactual Uplift Strip */}
            <div className="surface-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] text-[#6E7B94]">
                    {counterfactualActive
                      ? "Win probability (Recommended call)"
                      : "Win probability (Hold current posture)"}
                  </div>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-mono-tabular text-[32px] font-medium leading-none text-[#EEF2F8]">
                      {snapshot.winProbabilityPct.toFixed(1)}%
                    </span>
                    <span
                      className={`font-mono-tabular text-[13px] font-medium ${
                        counterfactualActive
                          ? "text-[#4CC38A]"
                          : "text-[#F59E0B]"
                      }`}
                    >
                      {counterfactualActive
                        ? `${formatPctDelta(snapshot.counterfactualDeltaBps)} vs hold`
                        : `${formatPctDelta(-snapshot.counterfactualDeltaBps)} vs call`}
                    </span>
                  </div>
                </div>

                <div className="surface-raised font-mono-tabular px-3 py-2 text-right">
                  <div className="text-[11px] text-[#6E7B94]">
                    Counterfactual spread
                  </div>
                  <div className="mt-0.5 text-[14px] font-medium text-[#38BDF8]">
                    {formatBpsDelta(snapshot.counterfactualDeltaBps)}
                  </div>
                </div>
              </div>
            </div>

            <AttributionPanel snapshot={snapshot} />

            <CalloutPanel
              snapshot={snapshot}
              calloutHistory={calloutHistory}
              voiceEnabled={voiceEnabled}
              isSpeaking={isSpeaking}
              onToggleVoice={() => setVoiceEnabled((prev) => !prev)}
              selectedCalloutId={selectedCalloutId}
              onSelectCallout={handleSelectCallout}
            />
          </div>
        </div>

        {/* Post-Phase Coaching Digest & Replay Verification */}
        <DigestSection
          scenarioId={scenarioId}
          currentTick={currentTick}
          counterfactualActive={counterfactualActive}
        />

        {/* Quiet Shortcut Legend Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(238,242,248,0.08)] pt-3 text-[12px] text-[#6E7B94]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="keycap">Space</span>
              <span>Play / pause</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="keycap">1</span>
              <span className="keycap">2</span>
              <span className="keycap">3</span>
              <span>Scenario</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="keycap">C</span>
              <span>Toggle counterfactual</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="keycap">R</span>
              <span>Reset</span>
            </span>
          </div>
          <span className="font-mono-tabular">
            Hash {snapshot.tickHashHex} · Zero external API keys · Deterministic simulation
          </span>
        </footer>
      </main>
    </div>
  );
}
