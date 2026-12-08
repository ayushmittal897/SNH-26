import React from "react";
import { AlertCircle, CheckCircle2, RotateCcw, Scissors, Sliders, Wand2 } from "lucide-react";
import type {
  DatasetBundle,
  InterventionSpec,
  OptimizationResult,
  RecommendedIntervention,
  SimulationResult,
} from "../types";

interface Props {
  bundle: DatasetBundle;
  interventions: InterventionSpec[];
  baselineValues: Record<string, number>;
  simulation: SimulationResult | null;
  optimization: OptimizationResult | null;
  optimizing: boolean;
  onChangeIntervention: (variable: string, value: number | null) => void;
  onResetInterventions: () => void;
  onRunOptimizer: () => void;
  onApplyRecommendation: (rec: RecommendedIntervention) => void;
}

export const InterventionLab: React.FC<Props> = ({
  bundle,
  interventions,
  baselineValues,
  simulation,
  optimization,
  optimizing,
  onChangeIntervention,
  onResetInterventions,
  onRunOptimizer,
  onApplyRecommendation,
}) => {
  const actionableVars = bundle.variables.filter((v) => v.actionable);
  const activeMap = Object.fromEntries(interventions.map((iv) => [iv.variable, iv.value]));

  return (
    <div className="space-y-4">
      {/* Manual What-If Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sliders className="h-4 w-4 text-slate-600" />
              Intervention Controls
            </h2>
            <p className="text-xs text-slate-500">
              Select an actionable variable and adjust its value to perform do(X = x) graph surgery.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetInterventions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Baseline
            </button>
            <button
              type="button"
              onClick={onRunOptimizer}
              disabled={optimizing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5" />
              {optimizing ? "Solving..." : "Find Minimal Intervention"}
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {actionableVars.map((spec) => {
            const isActive = spec.name in activeMap;
            const baseline = baselineValues[spec.name] ?? (spec.min_val + spec.max_val) / 2;
            const val = isActive ? activeMap[spec.name] : baseline;
            const step = spec.is_event ? 1 : Number(((spec.max_val - spec.min_val) / 50).toFixed(3));

            return (
              <div
                key={spec.name}
                className={`rounded-lg border p-3 transition ${
                  isActive ? "border-sky-300 bg-sky-50/50" : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      {isActive && <Scissors className="h-3.5 w-3.5 text-sky-600" />}
                      {spec.label}
                      <span className="font-mono text-[11px] font-normal text-slate-500">({spec.name})</span>
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      Cost weight: {spec.intervention_cost.toFixed(1)} · Baseline: {baseline.toFixed(2)}{" "}
                      {spec.unit}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeIntervention(spec.name, isActive ? null : baseline)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      isActive
                        ? "bg-sky-600 text-white hover:bg-sky-700"
                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {isActive ? "Active" : "Enable"}
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={spec.min_val}
                    max={spec.max_val}
                    step={step}
                    value={val}
                    onChange={(e) => onChangeIntervention(spec.name, Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-sky-600"
                  />
                  <span className="w-24 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {val.toFixed(spec.is_event ? 0 : 1)} {spec.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Graph Surgery & Causal Path Summary */}
        {simulation && interventions.length > 0 && (
          <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 md:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="font-semibold text-slate-800">
                Graph Surgery: Severed Incoming Edges ({simulation.severed_incoming_edges.length})
              </div>
              {simulation.severed_incoming_edges.length === 0 ? (
                <p className="mt-1 text-slate-500">
                  Intervened variable(s) have no incoming edges in the discovered graph.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-slate-700">
                  {simulation.severed_incoming_edges.map((e, i) => (
                    <li key={i}>
                      {e.source} -&gt; {e.target} (lag={e.lag}, w={e.weight.toFixed(2)})
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="font-semibold text-slate-800">
                Active Causal Pathways ({simulation.causal_paths.length})
              </div>
              {simulation.causal_paths.length === 0 ? (
                <p className="mt-1 text-slate-500">No directed causal pathway to {simulation.target_variable}.</p>
              ) : (
                <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-slate-700">
                  {simulation.causal_paths.slice(0, 3).map((p, i) => (
                    <li key={i}>{p.explanation}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Minimal Effective Intervention Recommendations */}
      {optimization && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Minimal Effective Intervention Recommendations
              </h3>
              <p className="text-xs text-slate-500">
                Ranked by target satisfaction and minimum cost-weighted effort · Solved in{" "}
                {optimization.runtime_ms.toFixed(0)} ms
              </p>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs tabular-nums text-slate-700">
              Baseline: {optimization.baseline_predicted_target.toFixed(2)} · Target {optimization.target_direction}{" "}
              {optimization.target_threshold}
            </span>
          </div>

          {optimization.recommendations.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              No actionable causal ancestors discovered for this target under current graph thresholds.
            </div>
          ) : (
            <div className="space-y-2.5">
              {optimization.recommendations.map((rec) => (
                <div
                  key={`${rec.rank}-${rec.strategy_type}`}
                  className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                    rec.rank === 1 ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        #{rec.rank}
                      </span>
                      <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                        {rec.strategy_type === "single_lever" ? "Single-Lever" : "Multi-Lever"}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
                          rec.target_satisfied ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {rec.target_satisfied ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5" />
                        )}
                        Simulated: {rec.predicted_target.toFixed(2)} [80% CI: {rec.lower_bound.toFixed(1)}–
                        {rec.upper_bound.toFixed(1)}]
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        Cost: {rec.total_normalized_cost.toFixed(3)} · Feasibility est.:{" "}
                        {(rec.confidence_probability * 100).toFixed(0)}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{rec.explanation}</p>
                    {rec.causal_paths[0] && (
                      <p className="font-mono text-[11px] text-slate-500">
                        Path: {rec.causal_paths[0].explanation}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onApplyRecommendation(rec)}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-50"
                  >
                    Apply Intervention
                  </button>
                </div>
              ))}
            </div>
          )}

          {optimization.rejected_spurious_levers.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="font-semibold">Excluded Correlated Variables (Non-Causal or Non-Actionable):</div>
              <ul className="mt-1 space-y-0.5">
                {optimization.rejected_spurious_levers.map((rej) => (
                  <li key={rej.variable}>
                    • <span className="font-mono font-semibold">{rej.variable}</span> (r=
                    {rej.correlation_with_target.toFixed(2)}): {rej.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
