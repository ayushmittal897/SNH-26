import React from "react";
import { BarChart3, ChevronDown, RefreshCw } from "lucide-react";
import type { LogEntry } from "../types";
import { formatOriginLabel } from "../utils/format";

interface Props {
  benchmarks: Record<string, any> | null;
  loading: boolean;
  logs: LogEntry[];
  onRefreshBenchmarks: () => void;
}

export const BenchmarkSuitePanel: React.FC<Props> = ({
  benchmarks,
  loading,
  logs,
  onRefreshBenchmarks,
}) => {
  const scenarios: any[] = benchmarks?.scenarios ?? [];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <BarChart3 className="h-4 w-4 text-slate-600" />
              Benchmark &amp; Model Evaluation
            </h2>
            <p className="text-xs text-slate-500">
              Measured comparison across CausalTwin, ablations, Granger-only, correlation-only, and observational ML.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshBenchmarks}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Running Benchmarks..." : "Re-run Suite"}
          </button>
        </div>

        {loading && scenarios.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
            Running causal discovery, ablation, and interventional validation benchmarks...
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {scenarios.map((sc) => (
              <div key={sc.scenario_id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                <div className="mb-2.5 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{sc.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {sc.n_steps} steps · {sc.n_variables} vars · {sc.discovered_edge_count}{" "}
                      {sc.discovered_edge_count === 1 ? "edge" : "edges"} · {sc.end_to_end_ms.toFixed(0)} ms
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {formatOriginLabel(sc.origin)}
                  </span>
                </div>

                {sc.graph_recovery && (
                  <div className="mt-2 overflow-x-auto rounded-md border border-slate-200 bg-white">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="py-1.5 px-2 font-medium">Method</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">F1</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">Prec</th>
                          <th className="py-1.5 px-1.5 text-right font-medium">Rec</th>
                          <th className="py-1.5 px-2 text-right font-medium">SHD</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Object.entries(sc.graph_recovery).map(([method, m]: [string, any]) => {
                          const isCt = method.startsWith("CausalTwin");
                          return (
                            <tr key={method} className={isCt ? "bg-sky-50/60 font-semibold text-slate-900" : "text-slate-600"}>
                              <td className="py-1.5 px-2">{method}</td>
                              <td className="py-1.5 px-1.5 text-right font-mono tabular-nums">{m.f1.toFixed(3)}</td>
                              <td className="py-1.5 px-1.5 text-right font-mono tabular-nums">{m.precision.toFixed(3)}</td>
                              <td className="py-1.5 px-1.5 text-right font-mono tabular-nums">{m.recall.toFixed(3)}</td>
                              <td className="py-1.5 px-2 text-right font-mono tabular-nums">{m.shd}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {sc.interventional_validation && (
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-md border border-slate-200 bg-white p-2.5 text-[11px]">
                    <div>
                      <div className="text-slate-500">CausalTwin MAE</div>
                      <div className="font-mono font-semibold tabular-nums text-emerald-700">
                        {sc.interventional_validation.causaltwin_intervention_mae}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Obs. ML MAE</div>
                      <div className="font-mono font-semibold tabular-nums text-red-700">
                        {sc.interventional_validation.observational_ml_baseline_mae}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">80% CI Coverage</div>
                      <div className="font-mono font-semibold tabular-nums text-slate-900">
                        {(sc.interventional_validation.empirical_80pct_coverage * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>
                )}

                {sc.real_dataset_validation && (
                  <div className="mt-2.5 space-y-2">
                    <div className="grid grid-cols-3 gap-2 rounded-md border border-slate-200 bg-white p-2.5 text-[11px]">
                      <div>
                        <div className="text-slate-500">SCM Model</div>
                        <div className="font-mono font-semibold text-slate-900">
                          {sc.real_dataset_validation.target_model_type}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Val R² / MAE</div>
                        <div className="font-mono font-semibold tabular-nums text-slate-900">
                          {sc.real_dataset_validation.target_val_r2} / {sc.real_dataset_validation.target_val_mae}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Target Shift</div>
                        <div className="font-mono font-semibold tabular-nums text-emerald-700">
                          {sc.real_dataset_validation.baseline_terminal_target} -&gt;{" "}
                          {sc.real_dataset_validation.recommended_terminal_target ?? "—"}
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Real-world observational dataset: ground-truth DAG and counterfactuals are unobserved; evaluated via chronological 25% holdout.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Validation Methodology */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900">Validation Methodology</h3>
        <ol className="mt-2.5 grid gap-2 text-xs text-slate-600 md:grid-cols-5">
          <li className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="font-semibold text-slate-900">1. Ingestion</div>
            <p className="mt-1">Aligns multivariate telemetry streams and discrete system events into lagged windows.</p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="font-semibold text-slate-900">2. Causal Discovery</div>
            <p className="mt-1">VAR residualization, DirectLiNGAM orientation, Lasso/OLS pruning, and block bootstrap.</p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="font-semibold text-slate-900">3. Structural Twin</div>
            <p className="mt-1">Per-node Ridge vs. HistGradientBoosting selection on a chronological 75/25 split.</p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="font-semibold text-slate-900">4. Graph Surgery</div>
            <p className="mt-1">Severs incoming edges for intervened nodes and rolls out 80% Monte Carlo residual bands.</p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="font-semibold text-slate-900">5. Minimal Fix</div>
            <p className="mt-1">Cost-weighted L1 optimization over actionable causal ancestors only.</p>
          </li>
        </ol>
      </div>

      {/* Collapsible Execution Logs */}
      <details className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50">
          <span>Execution Logs ({logs.length})</span>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </summary>
        <div className="border-t border-slate-200 p-4">
          {logs.length === 0 ? (
            <div className="text-xs text-slate-500">No execution events recorded yet.</div>
          ) : (
            <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="py-1.5 px-2.5 font-medium">Time (UTC)</th>
                    <th className="py-1.5 px-2.5 font-medium">Scenario</th>
                    <th className="py-1.5 px-2.5 font-medium">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {logs.map((entry, idx) => (
                    <tr key={idx}>
                      <td className="whitespace-nowrap py-1.5 px-2.5 text-slate-500">{entry.timestamp}</td>
                      <td className="whitespace-nowrap py-1.5 px-2.5 text-slate-700">{entry.scenario_id}</td>
                      <td className="py-1.5 px-2.5 text-slate-800">{entry.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </details>
    </div>
  );
};
