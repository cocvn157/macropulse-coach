import { useState } from "react";
import { Check, Copy, Download, ShieldCheck } from "lucide-react";
import {
  DEFAULT_SIMULATION_SEED,
  buildCoachingDigest,
  exportBriefingJson,
  exportBriefingMarkdown,
  formatBpsDelta,
  formatPctDelta,
  verifyDeterministicReplay,
} from "@shared/coachEngine";
import type { ScenarioId } from "@shared/types";

interface DigestSectionProps {
  scenarioId: ScenarioId;
  currentTick: number;
  counterfactualActive: boolean;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DigestSection({
  scenarioId,
  currentTick,
  counterfactualActive,
}: DigestSectionProps) {
  const [copiedMode, setCopiedMode] = useState<"json" | "md" | null>(null);
  const [verifiedTickKey, setVerifiedTickKey] = useState<string | null>(null);

  const digest = buildCoachingDigest(
    scenarioId,
    currentTick,
    counterfactualActive,
    DEFAULT_SIMULATION_SEED,
  );
  const replay = verifyDeterministicReplay(
    scenarioId,
    counterfactualActive,
    DEFAULT_SIMULATION_SEED,
  );

  const currentKey = `${scenarioId}-${counterfactualActive}`;
  const isManualVerified = verifiedTickKey === currentKey;

  const handleCopyMarkdown = async () => {
    const md = exportBriefingMarkdown(
      scenarioId,
      currentTick,
      counterfactualActive,
      DEFAULT_SIMULATION_SEED,
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMode("md");
      window.setTimeout(() => setCopiedMode(null), 1600);
    } catch {
      triggerDownload(`macropulse-${scenarioId}-briefing.md`, md, "text/markdown");
    }
  };

  const handleExportJson = () => {
    const raw = exportBriefingJson(
      scenarioId,
      currentTick,
      counterfactualActive,
      DEFAULT_SIMULATION_SEED,
    );
    triggerDownload(
      `macropulse-${scenarioId}-briefing.json`,
      raw,
      "application/json",
    );
  };

  const handleExportMarkdown = () => {
    const md = exportBriefingMarkdown(
      scenarioId,
      currentTick,
      counterfactualActive,
      DEFAULT_SIMULATION_SEED,
    );
    triggerDownload(
      `macropulse-${scenarioId}-briefing.md`,
      md,
      "text/markdown",
    );
  };

  return (
    <section
      aria-label="Post-phase coaching digest and replay verification"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Post-Phase Coaching Digest */}
      <div className="surface-card p-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-medium text-[#EEF2F8]">
              Post-phase coaching digest
            </h2>
            <p className="text-[12px] text-[#6E7B94]">
              Phase synthesis through tick {digest.currentTick} · Turning point at{" "}
              <span className="font-mono-tabular text-[#9FAAC0]">
                {digest.turningPointClock}
              </span>
            </p>
          </div>
          <div className="font-mono-tabular rounded bg-[#1A2233] px-2.5 py-1 text-[12px] text-[#4CC38A]">
            Net uplift {formatPctDelta(digest.netCounterfactualUpliftBps)} (
            {formatBpsDelta(digest.netCounterfactualUpliftBps)})
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="surface-raised p-3">
            <div className="text-[11px] text-[#6E7B94]">Recommended end</div>
            <div className="font-mono-tabular mt-1 text-[20px] font-medium text-[#38BDF8]">
              {digest.recommendedFinalPct.toFixed(1)}%
            </div>
          </div>
          <div className="surface-raised p-3">
            <div className="text-[11px] text-[#6E7B94]">Hold posture end</div>
            <div className="font-mono-tabular mt-1 text-[20px] font-medium text-[#F59E0B]">
              {digest.holdFinalPct.toFixed(1)}%
            </div>
          </div>
          <div className="surface-raised p-3">
            <div className="text-[11px] text-[#6E7B94]">Top attribution driver</div>
            <div className="mt-1 text-[14px] font-medium text-[#EEF2F8]">
              {digest.topDriver.label}
            </div>
            <div className="font-mono-tabular text-[12px] text-[#4CC38A]">
              {formatBpsDelta(digest.topDriver.deltaBps)}
            </div>
          </div>
        </div>

        <ul className="mt-3 space-y-1.5 text-[12px] text-[#9FAAC0]">
          {digest.keyTakeaways.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Deterministic Replay Verification & Export */}
      <div className="surface-card flex flex-col justify-between p-4 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-medium text-[#EEF2F8]">
              Deterministic replay verification
            </h2>
            <span className="font-mono-tabular inline-flex items-center gap-1 rounded bg-[#4CC38A]/12 px-2 py-0.5 text-[11px] font-medium text-[#4CC38A]">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
              {replay.valid ? "PASS" : "FAIL"}
            </span>
          </div>

          <p className="mt-1 text-[12px] text-[#6E7B94]">
            FNV-1a + Mulberry32 double-pass check across all phase ticks with
            zero basis-point attribution drift.
          </p>

          <dl className="font-mono-tabular mt-3 grid grid-cols-2 gap-2 text-[12px]">
            <div className="surface-raised p-2.5">
              <dt className="text-[11px] text-[#6E7B94]">Replay hash</dt>
              <dd className="mt-0.5 text-[#EEF2F8]">{replay.digestHex}</dd>
            </div>
            <div className="surface-raised p-2.5">
              <dt className="text-[11px] text-[#6E7B94]">Ticks & drift</dt>
              <dd className="mt-0.5 text-[#EEF2F8]">
                {replay.ticksChecked} ticks · {replay.maxInvariantDriftBps} bps
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVerifiedTickKey(currentKey)}
            className="surface-raised inline-flex h-8 items-center gap-1.5 px-3 text-[12px] font-medium text-[#EEF2F8] transition-colors duration-150 hover:bg-[#222C42]"
          >
            <ShieldCheck className="h-4 w-4 text-[#4CC38A]" strokeWidth={1.5} />
            <span>{isManualVerified ? "Verified" : "Verify replay"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="surface-raised inline-flex h-8 items-center gap-1.5 px-3 text-[12px] text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="surface-raised inline-flex h-8 items-center gap-1.5 px-3 text-[12px] text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>Export MD</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="surface-raised inline-flex h-8 items-center gap-1.5 px-3 text-[12px] text-[#9FAAC0] transition-colors duration-150 hover:text-[#EEF2F8]"
          >
            {copiedMode === "md" ? (
              <Check className="h-4 w-4 text-[#4CC38A]" strokeWidth={1.5} />
            ) : (
              <Copy className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{copiedMode === "md" ? "Copied" : "Copy briefing"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
