import { useEffect, useRef, useState } from "react";
import type { ScenarioPreset, TickSnapshot, UnitState } from "@shared/types";

interface MinimapCanvasProps {
  preset: ScenarioPreset;
  snapshot: TickSnapshot;
}

export function MinimapCanvas({ preset, snapshot }: MinimapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<UnitState | null>(null);

  // Sync selectedUnit telemetry with current tick
  const activeUnit =
    selectedUnit != null
      ? snapshot.units.find((u) => u.id === selectedUnit.id) ?? null
      : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(260, Math.round(rect.width));
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const s = size / 1000;

    // 1. Tactical dark map backdrop
    ctx.fillStyle = "#0D131E";
    ctx.fillRect(0, 0, size, size);

    // Subtle coordinate grid (100u spacing)
    ctx.strokeStyle = "rgba(238, 242, 248, 0.04)";
    ctx.lineWidth = 1;
    for (let g = 100; g < 1000; g += 100) {
      ctx.beginPath();
      ctx.moveTo(g * s, 0);
      ctx.lineTo(g * s, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, g * s);
      ctx.lineTo(size, g * s);
      ctx.stroke();
    }

    // 2. Jungle quadrants (subtle elevated terrain blocks)
    ctx.fillStyle = "#121A29";
    const terrainBlocks: Array<[number, number, number, number]> = [
      [185, 215, 220, 175], // Top-left jungle
      [595, 215, 220, 175], // Top-right jungle
      [185, 610, 220, 175], // Bot-left jungle
      [595, 610, 220, 175], // Bot-right jungle
    ];
    for (const [bx, by, bw, bh] of terrainBlocks) {
      ctx.beginPath();
      ctx.roundRect(bx * s, by * s, bw * s, bh * s, 14 * s);
      ctx.fill();
    }

    // 3. Diagonal River band
    ctx.strokeStyle = "rgba(56, 189, 248, 0.12)";
    ctx.lineWidth = 68 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(185 * s, 185 * s);
    ctx.lineTo(815 * s, 815 * s);
    ctx.stroke();

    // 4. Lanes (Top, Mid, Bot)
    ctx.strokeStyle = "rgba(159, 170, 192, 0.16)";
    ctx.lineWidth = 24 * s;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Top lane
    ctx.beginPath();
    ctx.moveTo(115 * s, 790 * s);
    ctx.lineTo(115 * s, 115 * s);
    ctx.lineTo(790 * s, 115 * s);
    ctx.stroke();

    // Mid lane
    ctx.beginPath();
    ctx.moveTo(165 * s, 835 * s);
    ctx.lineTo(835 * s, 165 * s);
    ctx.stroke();

    // Bot lane
    ctx.beginPath();
    ctx.moveTo(210 * s, 885 * s);
    ctx.lineTo(885 * s, 885 * s);
    ctx.lineTo(885 * s, 210 * s);
    ctx.stroke();

    // Base corner anchors (Blue bottom-left, Red top-right)
    ctx.fillStyle = "rgba(56, 189, 248, 0.15)";
    ctx.beginPath();
    ctx.arc(105 * s, 895 * s, 72 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "rgba(229, 72, 77, 0.15)";
    ctx.beginPath();
    ctx.arc(895 * s, 105 * s, 72 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(229, 72, 77, 0.45)";
    ctx.stroke();

    // 5. Baron & Dragon Pits
    const pits = [
      {
        name: "BARON",
        pos: { x: 318, y: 274 },
        isTarget: preset.id === "baron-setup",
      },
      {
        name: preset.id === "elder-defense" ? "ELDER" : "DRAGON",
        pos: { x: 682, y: 726 },
        isTarget: preset.id !== "baron-setup",
      },
    ];

    for (const pit of pits) {
      const px = pit.pos.x * s;
      const py = pit.pos.y * s;
      ctx.fillStyle = pit.isTarget
        ? "rgba(245, 158, 11, 0.14)"
        : "rgba(159, 170, 192, 0.08)";
      ctx.beginPath();
      ctx.arc(px, py, 34 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pit.isTarget
        ? "#F59E0B"
        : "rgba(159, 170, 192, 0.35)";
      ctx.lineWidth = pit.isTarget ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = pit.isTarget ? "#F59E0B" : "#6E7B94";
      ctx.font = `500 ${Math.max(9, Math.round(18 * s))}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.fillText(pit.name, px, py - 42 * s);
    }

    // 6. Vision Wards
    for (const ward of snapshot.wards) {
      if (!ward.active) continue;
      const wx = ward.position.x * s;
      const wy = ward.position.y * s;
      const wr = ward.radius * s;

      ctx.fillStyle =
        ward.team === "blue"
          ? "rgba(56, 189, 248, 0.09)"
          : "rgba(229, 72, 77, 0.09)";
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();

      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = ward.contested
        ? "#F59E0B"
        : ward.team === "blue"
          ? "rgba(56, 189, 248, 0.55)"
          : "rgba(229, 72, 77, 0.55)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.setLineDash([]);

      // Ward pin
      ctx.fillStyle = ward.team === "blue" ? "#38BDF8" : "#E5484D";
      ctx.beginPath();
      ctx.arc(wx, wy, 5 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Lane Wave Clash Indicators
    for (const wave of snapshot.waves) {
      const cx = wave.clashPoint.x * s;
      const cy = wave.clashPoint.y * s;
      ctx.fillStyle =
        wave.priorityTeam === "blue"
          ? "#38BDF8"
          : wave.priorityTeam === "red"
            ? "#E5484D"
            : "#9FAAC0";
      ctx.fillRect(cx - 8 * s, cy - 8 * s, 16 * s, 16 * s);
      ctx.strokeStyle = "#0B0F17";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 8 * s, cy - 8 * s, 16 * s, 16 * s);
    }

    // 8. Rotation / Risk Arrows
    for (const arrow of snapshot.arrows) {
      const fx = arrow.from.x * s;
      const fy = arrow.from.y * s;
      const tx = arrow.to.x * s;
      const ty = arrow.to.y * s;
      const color = arrow.mode === "recommended" ? "#38BDF8" : "#E5484D";

      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash(arrow.mode === "recommended" ? [7, 5] : [4, 4]);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead
      const angle = Math.atan2(ty - fy, tx - fx);
      const headLen = 11;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(
        tx - headLen * Math.cos(angle - Math.PI / 6),
        ty - headLen * Math.sin(angle - Math.PI / 6),
      );
      ctx.lineTo(
        tx - headLen * Math.cos(angle + Math.PI / 6),
        ty - headLen * Math.sin(angle + Math.PI / 6),
      );
      ctx.closePath();
      ctx.fill();
    }

    // 9. Champion Unit Tokens (Red first, then Blue on top)
    const orderedUnits = [
      ...snapshot.units.filter((u) => u.team === "red"),
      ...snapshot.units.filter((u) => u.team === "blue"),
    ];

    for (const unit of orderedUnits) {
      const ux = unit.position.x * s;
      const uy = unit.position.y * s;
      const isBlue = unit.team === "blue";
      const isSelected = activeUnit?.id === unit.id;

      ctx.beginPath();
      ctx.arc(ux, uy, 17 * s, 0, Math.PI * 2);
      ctx.fillStyle = isBlue ? "#13293D" : "#2D151B";
      ctx.fill();

      ctx.lineWidth = isSelected ? 2.5 : 1.75;
      ctx.strokeStyle = isSelected
        ? "#EEF2F8"
        : isBlue
          ? "#38BDF8"
          : "#E5484D";
      ctx.stroke();

      ctx.fillStyle = "#EEF2F8";
      ctx.font = `600 ${Math.max(8, Math.round(14 * s))}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(unit.role.slice(0, 3), ux, uy + 0.5);
    }

    ctx.restore();
  }, [preset, snapshot, activeUnit]);

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = ((event.clientX - rect.left) / rect.width) * 1000;
    const normY = ((event.clientY - rect.top) / rect.height) * 1000;

    let nearest: UnitState | null = null;
    let bestDist = 52;
    for (const unit of snapshot.units) {
      const dist = Math.hypot(unit.position.x - normX, unit.position.y - normY);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = unit;
      }
    }
    setSelectedUnit(nearest);
  };

  return (
    <div className="surface-card flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(238,242,248,0.08)] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-medium text-[#EEF2F8]">
            Tactical minimap
          </span>
          <span className="font-mono-tabular rounded bg-[#1A2233] px-2 py-0.5 text-[12px] text-[#9FAAC0]">
            {preset.objectiveName} {snapshot.objectiveCountdownLabel}
          </span>
        </div>

        <div className="font-mono-tabular flex items-center gap-4 text-[12px] text-[#9FAAC0]">
          <span>
            Vision{" "}
            <strong className="font-medium text-[#38BDF8]">
              {snapshot.visionSharePct}%
            </strong>
          </span>
          <span>
            Gold{" "}
            <strong
              className={`font-medium ${
                snapshot.goldDiff >= 0 ? "text-[#4CC38A]" : "text-[#E5484D]"
              }`}
            >
              {snapshot.goldDiff >= 0 ? "+" : "-"}$
              {Math.abs(snapshot.goldDiff)}g
            </strong>
          </span>
        </div>
      </div>

      <div className="relative flex flex-col items-center bg-[#0D131E] p-3">
        <div className="w-full max-w-[372px]">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            aria-label="Interactive tactical esports minimap"
            className="aspect-square w-full cursor-crosshair rounded-lg border border-[rgba(238,242,248,0.08)]"
          />
        </div>

        <div className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#9FAAC0]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
              {preset.blueTeamName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#E5484D]" />
              {preset.redTeamName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
              Contested pit / ward
            </span>
          </div>

          <div className="font-mono-tabular text-[12px] text-[#6E7B94]">
            {activeUnit ? (
              <span className="text-[#EEF2F8]">
                {activeUnit.team === "blue" ? "C9" : "RED"} {activeUnit.role}{" "}
                {activeUnit.champion} · HP {activeUnit.healthPct}% · R{" "}
                {activeUnit.ultimateReady ? "RDY" : "CD"}
              </span>
            ) : (
              <span>Click any unit token to inspect cooldowns</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
