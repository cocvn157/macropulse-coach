import { Radio, Volume2, VolumeX } from "lucide-react";
import { formatPctDelta } from "@shared/coachEngine";
import type { CalloutRecommendation, TickSnapshot } from "@shared/types";

interface CalloutPanelProps {
  snapshot: TickSnapshot;
  calloutHistory: string[];
  voiceEnabled: boolean;
  isSpeaking: boolean;
  onToggleVoice: () => void;
  selectedCalloutId: string | null;
  onSelectCallout: (callout: CalloutRecommendation) => void;
}

export function CalloutPanel({
  snapshot,
  calloutHistory,
  voiceEnabled,
  isSpeaking,
  onToggleVoice,
  selectedCalloutId,
  onSelectCallout,
}: CalloutPanelProps) {
  const activeId = selectedCalloutId ?? snapshot.primaryCallout.id;

  return (
    <div className="surface-card flex flex-col p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-medium text-[#EEF2F8]">
            Live callout & rotation recommender
          </h2>
          <p className="text-[12px] text-[#6E7B94]">
            Ranked tactical decisions with counterfactual win-rate uplift
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleVoice}
          aria-pressed={voiceEnabled}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors duration-150 ${
            voiceEnabled
              ? "border-[#38BDF8]/50 bg-[#38BDF8]/12 text-[#38BDF8]"
              : "border-[rgba(238,242,248,0.1)] bg-[#1A2233] text-[#9FAAC0] hover:text-[#EEF2F8]"
          }`}
        >
          {voiceEnabled ? (
            <Volume2 className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <VolumeX className="h-4 w-4" strokeWidth={1.5} />
          )}
          <span>{voiceEnabled ? "Voice on" : "Voice off"}</span>
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {snapshot.callouts.map((callout) => {
          const isSelected = callout.id === activeId;
          const isTop = callout.priority === "P1";

          return (
            <button
              key={callout.id}
              type="button"
              onClick={() => onSelectCallout(callout)}
              className={`w-full rounded-lg border p-3 text-left transition-colors duration-150 ${
                isSelected
                  ? "border-[#38BDF8]/45 bg-[#1A2233]"
                  : "border-[rgba(238,242,248,0.08)] bg-[#131A26] hover:bg-[#171F2E]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      isTop
                        ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                        : "bg-[#0D131E] text-[#9FAAC0]"
                    }`}
                  >
                    {callout.priority}
                  </span>
                  <span className="text-[13px] font-medium text-[#EEF2F8]">
                    {callout.title}
                  </span>
                </div>

                <div className="font-mono-tabular flex items-center gap-2 text-[12px]">
                  <span className="text-[#4CC38A]">
                    {formatPctDelta(callout.upliftBps)}
                  </span>
                  <span className="text-[#6E7B94]">vs</span>
                  <span className="text-[#E5484D]">
                    {formatPctDelta(callout.blindRiskBps)}
                  </span>
                </div>
              </div>

              <p className="mt-1.5 text-[12px] leading-relaxed text-[#9FAAC0]">
                {callout.rationale}
              </p>

              <div className="font-mono-tabular mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E7B94]">
                <span>Window {callout.windowLabel}</span>
                <span>
                  {callout.rolesInvolved.join(" · ")} · Conf{" "}
                  {callout.confidencePct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Voice / Text Callout Log */}
      <div className="mt-4 rounded-lg border border-[rgba(238,242,248,0.08)] bg-[#0D131E] p-3">
        <div className="flex items-center justify-between text-[11px] text-[#6E7B94]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#9FAAC0]">
            <Radio className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={1.5} />
            Live callout log
          </span>
          <span className="font-mono-tabular">
            {isSpeaking ? "Audio cue active" : voiceEnabled ? "Audio armed" : "Text mode"}
          </span>
        </div>

        <ul className="font-mono-tabular mt-2 space-y-1 text-[11px] text-[#9FAAC0]">
          {calloutHistory.slice(0, 4).map((line, idx) => (
            <li
              key={`${idx}-${line}`}
              className={`truncate ${idx === 0 ? "text-[#EEF2F8]" : "text-[#6E7B94]"}`}
            >
              {line}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
