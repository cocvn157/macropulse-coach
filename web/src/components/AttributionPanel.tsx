import { formatBpsDelta } from "@shared/coachEngine";
import type { TickSnapshot } from "@shared/types";

interface AttributionPanelProps {
  snapshot: TickSnapshot;
}

export function AttributionPanel({ snapshot }: AttributionPanelProps) {
  const maxAbsBps = 220;

  return (
    <div className="surface-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-medium text-[#EEF2F8]">
            Win-probability delta attribution
          </h2>
          <p className="text-[12px] text-[#6E7B94]">
            Exact basis-point decomposition from {(snapshot.baselineWinProbBps / 100).toFixed(1)}% base
          </p>
        </div>
        <span
          className={`font-mono-tabular text-[13px] font-medium ${
            snapshot.rawDeltaBps >= 0 ? "text-[#4CC38A]" : "text-[#E5484D]"
          }`}
        >
          {formatBpsDelta(snapshot.rawDeltaBps)} net
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {snapshot.attribution.map((factor) => {
          const isPositive = factor.deltaBps >= 0;
          const pctWidth = Math.min(
            50,
            Math.round((Math.abs(factor.deltaBps) / maxAbsBps) * 50),
          );

          return (
            <div key={factor.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-[#EEF2F8]">
                  {factor.label}
                </span>
                <div className="font-mono-tabular flex items-center gap-3">
                  <span className="text-[#6E7B94]">{factor.metricDisplay}</span>
                  <span
                    className={`w-[72px] text-right font-medium ${
                      isPositive ? "text-[#4CC38A]" : "text-[#E5484D]"
                    }`}
                  >
                    {formatBpsDelta(factor.deltaBps)}
                  </span>
                </div>
              </div>

              {/* Diverging bar centered at 0 bps */}
              <div className="relative h-2 w-full overflow-hidden rounded bg-[#0D131E] ring-1 ring-[rgba(238,242,248,0.06)]">
                <div className="absolute left-1/2 top-0 h-full w-px bg-[rgba(238,242,248,0.16)]" />
                {isPositive ? (
                  <div
                    className="absolute top-0 h-full rounded-r bg-[#4CC38A] transition-[width] duration-150"
                    style={{ left: "50%", width: `${pctWidth}%` }}
                  />
                ) : (
                  <div
                    className="absolute top-0 h-full rounded-l bg-[#E5484D] transition-[left,width] duration-150"
                    style={{
                      left: `${50 - pctWidth}%`,
                      width: `${pctWidth}%`,
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
