import React from "react";
import { AlertTriangle, ArrowRight, ShieldAlert } from "lucide-react";
import type { CausalGraphResult, RootCauseResult } from "../types";

interface Props {
  graph: CausalGraphResult;
  rootCauses: RootCauseResult | null;
}

export const CorrelationTrapPanel: React.FC<Props> = ({ graph, rootCauses }) => {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Root Cause Attribution Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-slate-600" />
            Root-Cause Attribution vs. Correlation Rank
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {rootCauses?.summary ?? "Computing causal contribution across discovered DAG pathways..."}
          </p>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Variable</th>
                  <th className="py-2 px-2 font-medium">Causal Rank</th>
                  <th className="py-2 px-2 font-medium">Corr Rank</th>
                  <th className="py-2 pl-2 font-medium">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rootCauses?.root_causes ?? []).map((item) => (
                  <tr key={item.variable} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3">
                      <div className="font-mono font-semibold text-slate-900">{item.variable}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{item.explanation}</div>
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-sky-700">
                      #{item.rank_causal} ({item.causal_contribution.toFixed(2)})
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-slate-600">
                      #{item.rank_correlation} (|r|={item.correlation_score.toFixed(2)})
                    </td>
                    <td className="py-2.5 pl-2">
                      {item.is_spurious_symptom ? (
                        <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                          Confounded
                        </span>
                      ) : item.shortest_path.length > 0 ? (
                        <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                          Causal Driver
                        </span>
                      ) : (
                        <span className="inline-block rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          Inactive
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Confounded / Spurious Pairs */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Detected Confounded Associations ({graph.spurious_pairs.length})
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Variable pairs with strong observational correlation but zero directed causal path.
          </p>

          {graph.spurious_pairs.length === 0 ? (
            <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              No high-correlation confounded pairs detected without a directed causal path.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {graph.spurious_pairs.map((sp, i) => (
                <div key={i} className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono font-semibold text-slate-900">
                    <span>{sp.var_a}</span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    <span>{sp.var_b}</span>
                    <span className="ml-auto rounded border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-medium text-amber-800 tabular-nums">
                      r = {sp.pearson_corr.toFixed(2)} · causal = 0.00
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700">{sp.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Structural Causal Equation Validation Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Structural Causal Equation Validation (Held-Out 25% Chronological Split)
          </h3>
          <p className="text-xs text-slate-500">
            Per-node model selection between LinearRidge and HistGradientBoosting on the final 25% of time steps.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Node</th>
                <th className="py-2 px-3 font-medium">Selected Model</th>
                <th className="py-2 px-3 text-right font-medium">Parents</th>
                <th className="py-2 px-3 text-right font-medium">Val R²</th>
                <th className="py-2 px-3 text-right font-medium">Val MAE</th>
                <th className="py-2 pl-3 text-right font-medium">Residual Std</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.entries(graph.model_selection_summary).map(([node, m]) => (
                <tr key={node} className="hover:bg-slate-50">
                  <td className="py-2 pr-3 font-mono font-medium text-slate-900">{node}</td>
                  <td className="py-2 px-3 font-mono text-sky-700">{m.model_type}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">{m.n_parents}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">{m.val_r2.toFixed(3)}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">{m.val_mae.toFixed(3)}</td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-600">{m.residual_std.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
