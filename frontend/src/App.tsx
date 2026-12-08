import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  GitBranch,
  LayoutDashboard,
  Sliders,
  Upload,
  X,
} from "lucide-react";
import { api } from "./api/client";
import { BenchmarkSuitePanel } from "./components/BenchmarkSuitePanel";
import { CausalGraphCanvas } from "./components/CausalGraphCanvas";
import { CorrelationTrapPanel } from "./components/CorrelationTrapPanel";
import { CustomUploadModal } from "./components/CustomUploadModal";
import { InterventionLab } from "./components/InterventionLab";
import { NodeInspectorCard } from "./components/NodeInspectorCard";
import { TimeSeriesTwinChart } from "./components/TimeSeriesTwinChart";
import type {
  InterventionSpec,
  LogEntry,
  OptimizationResult,
  RecommendedIntervention,
  ScenarioDetailResponse,
  ScenarioSummary,
  SimulationResult,
} from "./types";
import { formatDirectionLabel, formatOriginLabel } from "./utils/format";

type TabId = "overview" | "causal" | "simulation" | "benchmarks";

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview / Digital Twin", icon: LayoutDashboard },
  { id: "causal", label: "Causal Analysis", icon: GitBranch },
  { id: "simulation", label: "What-if Simulation", icon: Sliders },
  { id: "benchmarks", label: "Benchmark & Evaluation", icon: BarChart3 },
];

export default function App() {
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string>("cloud_cascade");
  const [detail, setDetail] = useState<ScenarioDetailResponse | null>(null);
  const [interventions, setInterventions] = useState<InterventionSpec[]>([]);
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [loadingScenario, setLoadingScenario] = useState<boolean>(true);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [optimizing, setOptimizing] = useState<boolean>(false);
  const [benchmarks, setBenchmarks] = useState<Record<string, any> | null>(null);
  const [loadingBench, setLoadingBench] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState<boolean>(false);

  const refreshLogs = useCallback(async () => {
    try {
      const res = await api.getLogs();
      setLogs(res.logs);
    } catch {
      // ignore non-critical log fetch error
    }
  }, []);

  const loadScenario = useCallback(
    async (sid: string) => {
      setLoadingScenario(true);
      setError(null);
      setInterventions([]);
      setOptimization(null);
      try {
        const res = await api.getScenarioDetail(sid);
        setDetail(res);
        setSelectedNode(res.bundle.target_variable);

        const [simRes, optRes] = await Promise.all([
          api.simulate({
            scenario_id: sid,
            interventions: [],
            horizon: 18,
            anchor_step: res.default_anchor_step,
          }),
          api.optimize({
            scenario_id: sid,
            horizon: 18,
            anchor_step: res.default_anchor_step,
          }),
        ]);
        setSimulation(simRes);
        setOptimization(optRes);
        await refreshLogs();
      } catch (err: any) {
        setError(err?.message || "Failed to load scenario");
      } finally {
        setLoadingScenario(false);
      }
    },
    [refreshLogs]
  );

  useEffect(() => {
    api
      .listScenarios()
      .then((res) => setScenarios(res.scenarios))
      .catch((err) => setError(err?.message || "Backend unreachable"));
    loadScenario("cloud_cascade");
  }, [loadScenario]);

  const runSimulation = useCallback(
    async (nextInterventions: InterventionSpec[]) => {
      if (!detail) return;
      setSimulating(true);
      try {
        const simRes = await api.simulate({
          scenario_id: detail.bundle.scenario_id,
          interventions: nextInterventions,
          horizon: 18,
          anchor_step: detail.default_anchor_step,
        });
        setSimulation(simRes);
        await refreshLogs();
      } catch (err: any) {
        setError(err?.message || "Simulation failed");
      } finally {
        setSimulating(false);
      }
    },
    [detail, refreshLogs]
  );

  const handleInterventionChange = (variable: string, value: number | null) => {
    const next = interventions.filter((iv) => iv.variable !== variable);
    if (value !== null) {
      next.push({ variable, value, start_step: 0 });
    }
    setInterventions(next);
    runSimulation(next);
  };

  const handleReset = () => {
    setInterventions([]);
    runSimulation([]);
  };

  const handleRunOptimizer = async () => {
    if (!detail) return;
    setOptimizing(true);
    try {
      const optRes = await api.optimize({
        scenario_id: detail.bundle.scenario_id,
        horizon: 18,
        anchor_step: detail.default_anchor_step,
      });
      setOptimization(optRes);
      if (optRes.recommendations[0]) {
        const ivs = optRes.recommendations[0].interventions;
        setInterventions(ivs);
        await runSimulation(ivs);
      }
      await refreshLogs();
    } catch (err: any) {
      setError(err?.message || "Optimization failed");
    } finally {
      setOptimizing(false);
    }
  };

  const handleApplyRecommendation = (rec: RecommendedIntervention) => {
    setInterventions(rec.interventions);
    runSimulation(rec.interventions);
  };

  const handleLoadBenchmarks = useCallback(
    async (refresh = false) => {
      setLoadingBench(true);
      try {
        const data = await api.getBenchmarks(refresh);
        setBenchmarks(data);
        await refreshLogs();
      } catch (err: any) {
        setError(err?.message || "Failed to run benchmarks");
      } finally {
        setLoadingBench(false);
      }
    },
    [refreshLogs]
  );

  useEffect(() => {
    if (activeTab === "benchmarks" && !benchmarks && !loadingBench) {
      handleLoadBenchmarks(false);
    }
  }, [activeTab, benchmarks, loadingBench, handleLoadBenchmarks]);

  const handleUploadCsv = async (formData: FormData) => {
    const res = await api.uploadCsv(formData);
    const listRes = await api.listScenarios();
    setScenarios(listRes.scenarios);
    setActiveScenarioId(res.scenario_id);
    setDetail(res);
    setSelectedNode(res.bundle.target_variable);
    setInterventions([]);
    const [simRes, optRes] = await Promise.all([
      api.simulate({
        scenario_id: res.scenario_id,
        interventions: [],
        horizon: 18,
        anchor_step: res.default_anchor_step,
      }),
      api.optimize({
        scenario_id: res.scenario_id,
        horizon: 18,
        anchor_step: res.default_anchor_step,
      }),
    ]);
    setSimulation(simRes);
    setOptimization(optRes);
    await refreshLogs();
  };

  const baselineValues = useMemo(() => {
    if (!detail) return {};
    const anchor = detail.default_anchor_step;
    return detail.bundle.records[Math.min(anchor, detail.bundle.records.length - 1)] ?? {};
  }, [detail]);

  const targetUnit = useMemo(() => {
    if (!detail) return "";
    return detail.bundle.variables.find((v) => v.name === detail.bundle.target_variable)?.unit || "";
  }, [detail]);

  const handleJumpToSimulate = (variable: string) => {
    const baseline = baselineValues[variable];
    if (baseline !== undefined && !interventions.some((iv) => iv.variable === variable)) {
      const next = [...interventions, { variable, value: baseline, start_step: 0 }];
      setInterventions(next);
      runSimulation(next);
    }
    setActiveTab("simulation");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-900 text-white">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">CausalTwin</h1>
              <p className="text-xs text-slate-500">
                Temporal causal discovery and counterfactual simulation
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select dataset scenario"
              value={activeScenarioId}
              onChange={(e) => {
                setActiveScenarioId(e.target.value);
                loadScenario(e.target.value);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-sky-600"
            >
              {scenarios.map((s) => (
                <option key={s.scenario_id} value={s.scenario_id}>
                  {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5 text-slate-600" />
              Upload CSV
            </button>
          </div>
        </div>

        {/* Main Navigation */}
        <div className="mx-auto flex max-w-7xl overflow-x-auto border-t border-slate-100 px-4 sm:px-6">
          <nav className="flex gap-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-medium transition ${
                    isActive
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            <div>
              <strong className="font-semibold">Error:</strong> {error}
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="rounded p-1 text-red-600 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {loadingScenario ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
            Loading dataset and discovering temporal causal structure...
          </div>
        ) : detail ? (
          <>
            {activeTab === "overview" && (
              <div className="space-y-4">
                {/* 4 Meaningful KPIs */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Dataset</span>
                      <Database className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-slate-900">{detail.bundle.domain}</div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {formatOriginLabel(detail.bundle.origin)} · {detail.bundle.records.length} steps ×{" "}
                      {detail.bundle.variables.length} vars
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Causal Relationships</span>
                      <GitBranch className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                    <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {detail.graph.edges.length} directed {detail.graph.edges.length === 1 ? "edge" : "edges"}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {detail.graph.spurious_pairs.length} confounded{" "}
                      {detail.graph.spurious_pairs.length === 1 ? "pair" : "pairs"} flagged
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Target System Status</span>
                      <Activity className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                    <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {simulation ? simulation.counterfactual_terminal_target.toFixed(2) : "—"}
                      {targetUnit ? ` ${targetUnit}` : ""}
                      <span className="ml-1.5 text-xs font-normal text-slate-500">
                        (goal {formatDirectionLabel(detail.bundle.target_direction)}{" "}
                        {detail.bundle.target_threshold})
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Observed baseline:{" "}
                      {simulation ? simulation.baseline_terminal_target.toFixed(2) : "—"}
                      {targetUnit ? ` ${targetUnit}` : ""}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Recommended Intervention</span>
                      <Sliders className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                    <div className="mt-1.5 truncate font-mono text-sm font-semibold text-slate-900">
                      {optimization?.recommendations[0]
                        ? optimization.recommendations[0].interventions
                            .map((iv) => `${iv.variable}=${iv.value.toFixed(1)}`)
                            .join(", ")
                        : "No change required"}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {optimization?.recommendations[0]
                        ? `Cost ${optimization.recommendations[0].total_normalized_cost.toFixed(3)} · Feasibility est. ${(
                            optimization.recommendations[0].confidence_probability * 100
                          ).toFixed(0)}%`
                        : "Baseline meets target threshold"}
                    </div>
                  </div>
                </div>

                {/* Dataset Context Banner */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{detail.bundle.name}</h2>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {formatOriginLabel(detail.bundle.origin)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{detail.bundle.description}</p>
                  <p className="mt-1 text-[11px] text-slate-400">Source: {detail.bundle.source_citation}</p>
                </div>

                {/* Graph & Trajectory Snapshot */}
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <CausalGraphCanvas
                      bundle={detail.bundle}
                      graph={detail.graph}
                      interventions={interventions}
                      selectedNode={selectedNode}
                      onSelectNode={setSelectedNode}
                    />
                  </div>
                  <div className="lg:col-span-6">
                    <TimeSeriesTwinChart
                      bundle={detail.bundle}
                      simulation={simulation}
                      loading={simulating}
                    />
                  </div>
                </div>

                {/* Selected Node Inspector */}
                <NodeInspectorCard
                  bundle={detail.bundle}
                  graph={detail.graph}
                  selectedNode={selectedNode}
                  baselineValues={baselineValues}
                  onJumpToSimulate={handleJumpToSimulate}
                />
              </div>
            )}

            {activeTab === "causal" && (
              <div className="space-y-4">
                <CausalGraphCanvas
                  bundle={detail.bundle}
                  graph={detail.graph}
                  interventions={interventions}
                  selectedNode={selectedNode}
                  onSelectNode={setSelectedNode}
                />
                <NodeInspectorCard
                  bundle={detail.bundle}
                  graph={detail.graph}
                  selectedNode={selectedNode}
                  baselineValues={baselineValues}
                  onJumpToSimulate={handleJumpToSimulate}
                />
                <CorrelationTrapPanel graph={detail.graph} rootCauses={detail.root_causes} />
              </div>
            )}

            {activeTab === "simulation" && (
              <div className="space-y-4">
                <TimeSeriesTwinChart
                  bundle={detail.bundle}
                  simulation={simulation}
                  loading={simulating}
                />
                <InterventionLab
                  bundle={detail.bundle}
                  interventions={interventions}
                  baselineValues={baselineValues}
                  simulation={simulation}
                  optimization={optimization}
                  optimizing={optimizing}
                  onChangeIntervention={handleInterventionChange}
                  onResetInterventions={handleReset}
                  onRunOptimizer={handleRunOptimizer}
                  onApplyRecommendation={handleApplyRecommendation}
                />
              </div>
            )}

            {activeTab === "benchmarks" && (
              <BenchmarkSuitePanel
                benchmarks={benchmarks}
                loading={loadingBench}
                logs={logs}
                onRefreshBenchmarks={() => handleLoadBenchmarks(true)}
              />
            )}
          </>
        ) : null}
      </main>

      <CustomUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSubmit={handleUploadCsv}
      />
    </div>
  );
}
