import React from "react";
import { ArrowRight, Sliders } from "lucide-react";
import type { CausalGraphResult, DatasetBundle } from "../types";
import { formatWithUnit } from "../utils/format";

interface Props {
  bundle: DatasetBundle;
  graph: CausalGraphResult;
  selectedNode: string | null;
  baselineValues: Record<string, number>;
  onJumpToSimulate: (variable: string) => void;
}

export const NodeInspectorCard: React.FC<Props> = ({
  bundle,
  graph,
  selectedNode,
  baselineValues,
  onJumpToSimulate,
}) => {
  const nodeName = selectedNode && graph.nodes.includes(selectedNode) ? selectedNode : bundle.target_variable;
  const spec = bundle.variables.find((v) => v.name === nodeName);
  const scmInfo = graph.model_selection_summary[nodeName];
  const incoming = graph.edges.filter((e) => e.target === nodeName);
  const outgoing = graph.edges.filter((e) => e.source === nodeName);
  const anchorVal = baselineValues[nodeName];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{spec?.label || nodeName}</h3>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">{nodeName}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                nodeName === bundle.target_variable
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : spec?.actionable
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-600 border border-slate-200"
              }`}
            >
              {nodeName === bundle.target_variable
                ? "Target Variable"
                : spec?.actionable
                ? "Actionable Lever"
                : "Observed / Non-Actionable"}
            </span>
          </div>
          {spec?.description && <p className="mt-1 text-xs text-slate-600">{spec.description}</p>}
        </div>

        {spec?.actionable && (
          <button
            type="button"
            onClick={() => onJumpToSimulate(nodeName)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Sliders className="h-3.5 w-3.5 text-sky-600" />
            Simulate Intervention
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-xs text-slate-500">Anchor Value</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
            {formatWithUnit(anchorVal, spec?.unit)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-xs text-slate-500">Observed Range</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
            {spec ? `${spec.min_val.toFixed(1)} – ${spec.max_val.toFixed(1)}` : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-xs text-slate-500">SCM Equation</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
            {scmInfo ? scmInfo.model_type : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="text-xs text-slate-500">Held-Out Fit (R² / MAE)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
            {scmInfo ? `${scmInfo.val_r2.toFixed(2)} / ${scmInfo.val_mae.toFixed(2)}` : "—"}
          </div>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
        <div className="rounded-lg border border-slate-200 p-2.5">
          <div className="font-medium text-slate-700">Incoming Causal Parents ({incoming.length})</div>
          {incoming.length === 0 ? (
            <p className="mt-1 text-slate-500">Exogenous root node (no incoming causal edges).</p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {incoming.map((e, i) => (
                <li key={i} className="flex items-center justify-between font-mono text-[11px] text-slate-700">
                  <span className="flex items-center gap-1">
                    {e.source} <ArrowRight className="h-3 w-3 text-slate-400" /> {e.target} (lag {e.lag})
                  </span>
                  <span className="tabular-nums text-slate-500">
                    w={e.weight >= 0 ? "+" : ""}
                    {e.weight.toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 p-2.5">
          <div className="font-medium text-slate-700">Outgoing Causal Effects ({outgoing.length})</div>
          {outgoing.length === 0 ? (
            <p className="mt-1 text-slate-500">Terminal node (no outgoing causal edges).</p>
          ) : (
            <ul className="mt-1.5 space-y-1">
              {outgoing.map((e, i) => (
                <li key={i} className="flex items-center justify-between font-mono text-[11px] text-slate-700">
                  <span className="flex items-center gap-1">
                    {e.source} <ArrowRight className="h-3 w-3 text-slate-400" /> {e.target} (lag {e.lag})
                  </span>
                  <span className="tabular-nums text-slate-500">
                    w={e.weight >= 0 ? "+" : ""}
                    {e.weight.toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
