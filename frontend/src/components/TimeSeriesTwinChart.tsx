import React, { useMemo } from "react";
import { Activity, AlertCircle, CheckCircle2 } from "lucide-react";
import type { DatasetBundle, SimulationResult } from "../types";

interface Props {
  bundle: DatasetBundle;
  simulation: SimulationResult | null;
  loading: boolean;
}

export const TimeSeriesTwinChart: React.FC<Props> = ({ bundle, simulation, loading }) => {
  const targetSpec = useMemo(
    () => bundle.variables.find((v) => v.name === bundle.target_variable),
    [bundle]
  );
  const unit = targetSpec?.unit ? ` ${targetSpec.unit}` : "";

  const chart = useMemo(() => {
    if (!simulation || simulation.trajectory.length === 0) return null;
    const pts = simulation.trajectory;
    const target = simulation.target_variable;

    const allVals: number[] = [simulation.target_threshold];
    for (const p of pts) {
      allVals.push(
        p.observed_baseline[target] ?? 0,
        p.counterfactual[target] ?? 0,
        p.lower_bound[target] ?? 0,
        p.upper_bound[target] ?? 0
      );
    }
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const pad = Math.max(0.05, (rawMax - rawMin) * 0.12);
    const yMin = rawMin - pad;
    const yMax = rawMax + pad;

    const rawThresh = simulation.target_threshold;
    const threshStr = String(rawThresh);
    const decPart = threshStr.includes(".") ? threshStr.split(".")[1] : "";
    const compactThreshold =
      decPart.length > 4 && !threshStr.includes("e")
        ? String(Number(rawThresh.toFixed(4)))
        : threshStr;
    const pillText = `Target ${simulation.target_direction} ${compactThreshold}`;
    const pillH = 18;
    const pillW = Math.max(114, Math.min(180, Math.ceil(pillText.length * 6.2 + 18)));
    const gutterGap = 10;
    const rightPad = 8;

    const width = 760;
    const height = 270;
    const pl = 56;
    const pr = pillW + gutterGap + rightPad;
    const pt = 20;
    const pb = 34;
    const iw = width - pl - pr;
    const ih = height - pt - pb;
    const plotRight = width - pr;

    const xAt = (i: number) => pl + (i / Math.max(1, pts.length - 1)) * iw;
    const yAt = (v: number) => pt + ih - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * ih;

    const baseLine = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(p.observed_baseline[target] ?? 0).toFixed(1)}`)
      .join(" ");
    const cfLine = pts
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(p.counterfactual[target] ?? 0).toFixed(1)}`)
      .join(" ");

    const upperPts = pts.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.upper_bound[target] ?? 0).toFixed(1)}`);
    const lowerPts = [...pts]
      .reverse()
      .map((p, i) => `${xAt(pts.length - 1 - i).toFixed(1)},${yAt(p.lower_bound[target] ?? 0).toFixed(1)}`);
    const bandPolygon = [...upperPts, ...lowerPts].join(" ");

    const threshY = yAt(simulation.target_threshold);
    const pillX = plotRight + gutterGap;
    const pillY = Math.max(4, Math.min(pt + ih - pillH, threshY - pillH / 2));

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const val = yMin + f * (yMax - yMin);
      return { val, y: yAt(val) };
    });

    return {
      width,
      height,
      pl,
      plotRight,
      pillText,
      pillX,
      pillY,
      pillW,
      pillH,
      pts,
      xAt,
      baseLine,
      cfLine,
      bandPolygon,
      threshY,
      yTicks,
    };
  }, [simulation]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Activity className="h-4 w-4 text-slate-600" />
            Baseline vs. Counterfactual Trajectory
          </h2>
          <p className="text-xs text-slate-500">
            Simulated {bundle.target_variable} trajectory with 80% Monte Carlo residual interval
          </p>
        </div>

        {simulation && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              simulation.target_satisfied
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {simulation.target_satisfied ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            {simulation.target_satisfied ? "Target Met" : "Threshold Exceeded"}
          </span>
        )}
      </div>

      {loading && !simulation ? (
        <div className="flex h-[260px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
          Running counterfactual simulation...
        </div>
      ) : chart && simulation ? (
        <>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2">
            <svg data-testid="timeseries-chart-svg" viewBox={`0 0 ${chart.width} ${chart.height}`} className="h-[250px] w-full">
              {chart.yTicks.map((tk, i) => (
                <g key={i}>
                  <line
                    x1={chart.pl}
                    x2={chart.plotRight}
                    y1={tk.y}
                    y2={tk.y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={chart.pl - 8}
                    y={tk.y + 3}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[10px]"
                  >
                    {tk.val >= 100 ? tk.val.toFixed(0) : tk.val.toFixed(2)}
                  </text>
                </g>
              ))}

              <line
                x1={chart.pl}
                x2={chart.pillX}
                y1={chart.threshY}
                y2={chart.threshY}
                stroke="#d97706"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />

              <polygon data-testid="trajectory-ci-band" points={chart.bandPolygon} fill="rgba(2, 132, 199, 0.14)" />

              <path
                data-testid="trajectory-baseline"
                d={chart.baseLine}
                fill="none"
                stroke="#64748b"
                strokeWidth={2}
                strokeDasharray="5 3"
              />

              <path data-testid="trajectory-counterfactual" d={chart.cfLine} fill="none" stroke="#0284c7" strokeWidth={2.5} />

              <g data-testid="target-threshold-pill">
                <rect
                  x={chart.pillX}
                  y={chart.pillY}
                  width={chart.pillW}
                  height={chart.pillH}
                  rx={4}
                  fill="#fffbeb"
                  stroke="#f59e0b"
                />
                <text
                  x={chart.pillX + chart.pillW / 2}
                  y={chart.pillY + 12.5}
                  textAnchor="middle"
                  className="fill-amber-800 font-mono text-[10px] font-semibold"
                >
                  {chart.pillText}
                </text>
              </g>

              {chart.pts
                .filter((_, idx) => idx % 3 === 0 || idx === chart.pts.length - 1)
                .map((p) => {
                  const origIdx = chart.pts.indexOf(p);
                  return (
                    <text
                      key={p.step}
                      x={chart.xAt(origIdx)}
                      y={chart.height - 10}
                      textAnchor="middle"
                      className="fill-slate-500 font-mono text-[10px]"
                    >
                      t={p.step}
                    </text>
                  );
                })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-500" /> Observed Baseline (
                <strong className="font-mono tabular-nums text-slate-900">
                  {simulation.baseline_terminal_target.toFixed(2)}{unit}
                </strong>)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-sky-600" /> Simulated Counterfactual (
                <strong className="font-mono tabular-nums text-sky-700">
                  {simulation.counterfactual_terminal_target.toFixed(2)}{unit}
                </strong>)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-xs bg-sky-600/20" /> 80% Interval
              </span>
            </div>
            <span className="font-mono tabular-nums text-slate-500">
              Delta:{" "}
              <strong className={simulation.delta_target <= 0 ? "text-emerald-700" : "text-amber-700"}>
                {simulation.delta_target >= 0 ? "+" : ""}
                {simulation.delta_target.toFixed(2)}{unit}
              </strong>{" "}
              · {simulation.runtime_ms.toFixed(1)} ms
            </span>
          </div>

          <p className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
            {simulation.narrative_summary}
          </p>
        </>
      ) : (
        <div className="flex h-[240px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
          Configure an intervention or run the optimizer to view counterfactual trajectories.
        </div>
      )}
    </div>
  );
};
