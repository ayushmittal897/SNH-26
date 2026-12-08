import React, { useMemo, useState } from "react";
import { AlertTriangle, GitBranch, Grid3X3 } from "lucide-react";
import type { CausalEdge, CausalGraphResult, DatasetBundle, InterventionSpec } from "../types";

interface Props {
  bundle: DatasetBundle;
  graph: CausalGraphResult;
  interventions: InterventionSpec[];
  selectedNode: string | null;
  onSelectNode: (node: string) => void;
}

function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) {
    if (ch === "W" || ch === "M") {
      units += 0.95;
    } else if ((ch >= "A" && ch <= "Z") || ch === "m" || ch === "w" || ch === "@" || ch === "%") {
      units += 0.68;
    } else if ("iljtfrI1.,:;!".includes(ch)) {
      units += 0.36;
    } else if (ch === "_" || ch === "-" || ch === " ") {
      units += 0.48;
    } else {
      units += 0.57;
    }
  }
  return units * fontSize * 1.08;
}

function wrapNodeLabel(name: string, maxInnerWidth = 132): { lines: string[]; fontSize: number } {
  if (estimateTextWidth(name, 10) <= maxInnerWidth) {
    return { lines: [name], fontSize: 10 };
  }
  const mid = name.length / 2;
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 2; i <= name.length - 3; i++) {
    const ch = name[i];
    if (ch === "_" || ch === "-" || ch === " ") {
      const d = Math.abs(i - mid);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }
  if (bestIdx !== -1) {
    const sep = name[bestIdx];
    const line1 = sep === " " ? name.slice(0, bestIdx) : name.slice(0, bestIdx + 1);
    const line2 = name.slice(bestIdx + 1);
    if (line1.length > 0 && line2.length > 0) {
      return { lines: [line1, line2], fontSize: 9.5 };
    }
  }
  const splitAt = Math.ceil(name.length / 2);
  return { lines: [name.slice(0, splitAt), name.slice(splitAt)], fontSize: 9.5 };
}

export const CausalGraphCanvas: React.FC<Props> = ({
  bundle,
  graph,
  interventions,
  selectedNode,
  onSelectNode,
}) => {
  const [viewMode, setViewMode] = useState<"causal" | "correlation">("causal");
  const [hoveredEdge, setHoveredEdge] = useState<CausalEdge | null>(null);

  const intervenedSet = useMemo(
    () => new Set(interventions.map((iv) => iv.variable)),
    [interventions]
  );

  const varMap = useMemo(
    () => Object.fromEntries(bundle.variables.map((v) => [v.name, v])),
    [bundle.variables]
  );

  const layout = useMemo(() => {
    const nodes = graph.nodes;
    const adj: Record<string, string[]> = Object.fromEntries(nodes.map((n) => [n, []]));
    for (const e of graph.edges) {
      if (e.source !== e.target && !adj[e.source].includes(e.target)) {
        adj[e.source].push(e.target);
      }
    }
    const depth: Record<string, number> = Object.fromEntries(nodes.map((n) => [n, 0]));
    for (let iter = 0; iter < nodes.length; iter++) {
      for (const e of graph.edges) {
        if (e.source !== e.target && e.lag === 0) {
          depth[e.target] = Math.max(depth[e.target], depth[e.source] + 1);
        }
      }
    }
    const maxDepth = Math.max(1, ...Object.values(depth));
    depth[bundle.target_variable] = maxDepth;

    const layers: Record<number, string[]> = {};
    for (const n of nodes) {
      const d = depth[n] ?? 0;
      if (!layers[d]) layers[d] = [];
      layers[d].push(n);
    }

    type NodeBox = {
      lines: string[];
      fontSize: number;
      roleLabel: string;
      pillW: number;
      pillH: number;
    };
    const nodeBoxes: Record<string, NodeBox> = {};
    for (const n of nodes) {
      const spec = varMap[n];
      const isTarget = n === bundle.target_variable;
      const isIntervened = intervenedSet.has(n);
      const isActionable = spec?.actionable;
      const roleLabel = isTarget ? "Target" : isIntervened ? "Intervened" : isActionable ? "Actionable" : "Observed";
      const { lines, fontSize } = wrapNodeLabel(n, 132);
      const textW = Math.max(
        ...lines.map((l) => estimateTextWidth(l, fontSize)),
        estimateTextWidth(roleLabel, 8.5)
      );
      const pillW = Math.max(116, Math.ceil(textW + 28));
      const pillH = lines.length > 1 ? 48 : 40;
      nodeBoxes[n] = { lines, fontSize, roleLabel, pillW, pillH };
    }

    const layerKeys = Object.keys(layers)
      .map(Number)
      .sort((a, b) => a - b);

    const visCols: Array<{ layerKey: number; nodes: string[] }> = [];
    for (const lk of layerKeys) {
      const colNodes = layers[lk];
      if (colNodes.length <= 4) {
        visCols.push({ layerKey: lk, nodes: colNodes });
      } else {
        const half = Math.ceil(colNodes.length / 2);
        visCols.push({ layerKey: lk, nodes: colNodes.slice(0, half) });
        visCols.push({ layerKey: lk, nodes: colNodes.slice(half) });
      }
    }

    const colWidths = visCols.map((c) => Math.max(...c.nodes.map((n) => nodeBoxes[n].pillW)));
    const gaps: number[] = [];
    const interLayerGapIndices: number[] = [];
    for (let i = 0; i < visCols.length - 1; i++) {
      const sameLayer = visCols[i].layerKey === visCols[i + 1].layerKey;
      gaps.push(sameLayer ? 24 : 44);
      if (!sameLayer) interLayerGapIndices.push(i);
    }

    const padX = 24;
    const sumColWidths = colWidths.reduce((a, b) => a + b, 0);
    const sumGaps = gaps.reduce((a, b) => a + b, 0);
    const minWidth = visCols.length === 0 ? 760 : 2 * padX + sumColWidths + sumGaps;
    const width = Math.max(760, minWidth);
    const extra = width - minWidth;

    if (extra > 0 && gaps.length > 0) {
      if (interLayerGapIndices.length > 0) {
        const add = extra / interLayerGapIndices.length;
        for (const idx of interLayerGapIndices) {
          gaps[idx] += add;
        }
      } else {
        const add = extra / gaps.length;
        for (let i = 0; i < gaps.length; i++) {
          gaps[i] += add;
        }
      }
    }

    const height = Math.max(
      400,
      ...visCols.map((c) => {
        const maxH = Math.max(...c.nodes.map((n) => nodeBoxes[n].pillH));
        return (c.nodes.length + 1) * (maxH + 18);
      })
    );

    const coords: Record<string, { x: number; y: number }> = {};
    let curX = visCols.length === 1 ? width / 2 : padX + (colWidths[0] ?? 0) / 2;
    visCols.forEach((col, colIdx) => {
      col.nodes.forEach((n, rowIdx) => {
        const y = ((rowIdx + 1) * height) / (col.nodes.length + 1);
        coords[n] = { x: curX, y };
      });
      if (colIdx < visCols.length - 1) {
        curX += colWidths[colIdx] / 2 + gaps[colIdx] + colWidths[colIdx + 1] / 2;
      }
    });

    return { coords, nodeBoxes, width, height };
  }, [graph, bundle.target_variable, intervenedSet, varMap]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <GitBranch className="h-4 w-4 text-slate-600" />
            Discovered Causal Graph
          </h2>
          <p className="text-xs text-slate-500">
            {viewMode === "causal"
              ? `${graph.edges.length} directed causal ${graph.edges.length === 1 ? "edge" : "edges"} (${graph.discovery_runtime_ms.toFixed(0)} ms) · Click a node to inspect`
              : "Pairwise Pearson correlation matrix (includes confounded associations)"}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("causal")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
              viewMode === "causal"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Causal Graph
          </button>
          <button
            type="button"
            onClick={() => setViewMode("correlation")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
              viewMode === "correlation"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Correlation Matrix
          </button>
        </div>
      </div>

      {viewMode === "causal" ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          <svg
            data-testid="causal-graph-svg"
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="h-[340px] w-full select-none"
          >
            <defs>
              <marker id="arrow-pos" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
              </marker>
              <marker id="arrow-neg" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48" />
              </marker>
              <marker id="arrow-severed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
              </marker>
            </defs>

            {graph.edges.map((edge, idx) => {
              if (edge.source === edge.target) return null;
              const p1 = layout.coords[edge.source];
              const p2 = layout.coords[edge.target];
              const b1 = layout.nodeBoxes[edge.source];
              const b2 = layout.nodeBoxes[edge.target];
              if (!p1 || !p2 || !b1 || !b2) return null;

              const isSevered = intervenedSet.has(edge.target);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 1) return null;

              const ux = dx / dist;
              const uy = dy / dist;
              const tBorder = (hw: number, hh: number) =>
                Math.min(
                  Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity,
                  Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity
                );
              const t1 = tBorder(b1.pillW / 2, b1.pillH / 2);
              const t2 = tBorder(b2.pillW / 2 + 4, b2.pillH / 2 + 4);
              if (t1 + t2 >= dist) return null;

              const sx = p1.x + ux * t1;
              const sy = p1.y + uy * t1;
              const ex = p2.x - ux * t2;
              const ey = p2.y - uy * t2;

              const curveOffset = edge.lag > 0 ? -24 : 10;
              const mx = (sx + ex) / 2 - uy * curveOffset;
              const my = (sy + ey) / 2 + ux * curveOffset;

              const stroke = isSevered ? "#94a3b8" : edge.weight >= 0 ? "#0284c7" : "#e11d48";
              const marker = isSevered
                ? "url(#arrow-severed)"
                : edge.weight >= 0
                ? "url(#arrow-pos)"
                : "url(#arrow-neg)";

              return (
                <g
                  key={`${edge.source}-${edge.target}-${edge.lag}-${idx}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredEdge(edge)}
                  onMouseLeave={() => setHoveredEdge(null)}
                >
                  <path
                    d={`M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={Math.min(3.6, Math.max(1.4, edge.abs_weight * 3.4))}
                    strokeDasharray={isSevered ? "4 4" : edge.lag > 0 ? "6 3" : undefined}
                    opacity={isSevered ? 0.45 : 0.85}
                    markerEnd={marker}
                  />
                  {edge.lag > 0 && (
                    <text x={mx} y={my - 4} textAnchor="middle" className="fill-slate-500 font-mono text-[9px]">
                      t-{edge.lag}
                    </text>
                  )}
                </g>
              );
            })}

            {graph.nodes.map((node) => {
              const pos = layout.coords[node];
              const box = layout.nodeBoxes[node];
              if (!pos || !box) return null;
              const spec = varMap[node];
              const isTarget = node === bundle.target_variable;
              const isIntervened = intervenedSet.has(node);
              const isSelected = selectedNode === node;
              const isActionable = spec?.actionable;

              const fill = isTarget
                ? "#fef2f2"
                : isIntervened
                ? "#f0f9ff"
                : isActionable
                ? "#ffffff"
                : "#f8fafc";
              const stroke = isTarget
                ? "#dc2626"
                : isIntervened
                ? "#0284c7"
                : isSelected
                ? "#0f172a"
                : isActionable
                ? "#059669"
                : "#cbd5e1";

              return (
                <g
                  key={node}
                  data-testid="causal-node"
                  data-node-id={node}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => onSelectNode(node)}
                  className="cursor-pointer"
                >
                  <rect
                    x={-box.pillW / 2}
                    y={-box.pillH / 2}
                    width={box.pillW}
                    height={box.pillH}
                    rx={8}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected || isIntervened || isTarget ? 2 : 1.25}
                  />
                  {box.lines.length === 1 ? (
                    <text y={-2} textAnchor="middle" className="fill-slate-900 text-[10px] font-semibold">
                      {box.lines[0]}
                    </text>
                  ) : (
                    <>
                      <text y={-8} textAnchor="middle" fontSize={box.fontSize} className="fill-slate-900 font-semibold">
                        {box.lines[0]}
                      </text>
                      <text y={4} textAnchor="middle" fontSize={box.fontSize} className="fill-slate-900 font-semibold">
                        {box.lines[1]}
                      </text>
                    </>
                  )}
                  <text y={box.lines.length > 1 ? 16 : 12} textAnchor="middle" className="fill-slate-500 text-[8.5px]">
                    {box.roleLabel}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-emerald-600 bg-white" /> Actionable
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-red-600 bg-red-50" /> Target
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-sky-600" /> Positive effect
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-rose-600" /> Negative effect
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t border-dashed border-slate-400" /> Severed by intervention
              </span>
            </div>
            <div className="font-mono text-[11px] text-slate-700">
              {hoveredEdge
                ? `${hoveredEdge.source} -> ${hoveredEdge.target} (lag=${hoveredEdge.lag}, w=${hoveredEdge.weight > 0 ? "+" : ""}${hoveredEdge.weight.toFixed(2)}, conf=${(hoveredEdge.confidence * 100).toFixed(0)}%, r=${hoveredEdge.pearson_corr.toFixed(2)})`
                : "Hover an edge to inspect weight and bootstrap confidence"}
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-3">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="p-2 text-left font-medium text-slate-500">Variable</th>
                {graph.nodes.map((col) => (
                  <th key={col} className="p-2 text-center font-mono text-[11px] font-medium text-slate-600" title={col}>
                    {col.slice(0, 8)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {graph.nodes.map((row) => (
                <tr key={row} className="border-t border-slate-100">
                  <td className="p-2 font-mono text-[11px] font-medium text-slate-800">{row}</td>
                  {graph.nodes.map((col) => {
                    const r = graph.correlation_matrix[row]?.[col] ?? 0;
                    const absR = Math.abs(r);
                    const bg =
                      row === col
                        ? "bg-slate-100 text-slate-500"
                        : r > 0.35
                        ? "bg-sky-50 text-sky-900 font-medium"
                        : r < -0.35
                        ? "bg-rose-50 text-rose-900 font-medium"
                        : "text-slate-400";
                    return (
                      <td key={col} className={`p-2 text-center font-mono text-[11px] tabular-nums ${bg}`}>
                        {absR > 0.001 ? r.toFixed(2) : "0.00"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {graph.spurious_pairs.length > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <span className="font-semibold">Confounded Association:</span>{" "}
                {graph.spurious_pairs[0].explanation}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
