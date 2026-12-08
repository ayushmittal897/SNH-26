# CausalTwin

**Temporal Causal Discovery, Counterfactual Simulation, and Minimal Intervention Engine**

CausalTwin is an operational analytics and decision-support application for multivariate time-series systems. It discovers directed temporal causal graphs, distinguishes true causal drivers from confounded correlations, simulates `do(X = x)` interventions via Pearl's graph surgery, and solves for minimal-effort interventions that satisfy target operational thresholds.

---

## Problem Statement

Conventional predictive models and correlation-based monitoring systems identify *what* is correlated with a system failure, but fail when operators ask *why* an incident occurred or *what* will happen if a control parameter is changed. Acting on confounded or downstream symptoms (such as cache eviction rates during a traffic surge) wastes operational effort without resolving the root cause.

## Proposed Solution

CausalTwin replaces correlation-based heuristics with a structural causal workflow:

1. **Temporal Causal Discovery:** Combines lagged VAR residualization, DirectLiNGAM non-Gaussian orientation, LassoCV + OLS pruning, and block-bootstrap stability scoring to recover a directed acyclic graph (DAG) with lag structure.
2. **Confounder & Root-Cause Attribution:** Ranks variables by counterfactual causal path contribution and explicitly flags high-correlation, zero-causal-effect pairs.
3. **Structural Causal Model (SCM):** Fits per-node structural equations (`LinearRidge` vs. `HistGradientBoosting` selected via a chronological 75/25 validation split) and preserves abducted residuals.
4. **Counterfactual `do`-Calculus Simulator:** Applies graph surgery (severing incoming edges to intervened variables) and rolls forward multi-step trajectories with 80% Monte Carlo residual intervals.
5. **Minimal Effective Intervention Solver:** Uses cost-weighted L1 constrained optimization over actionable causal ancestors to recommend single-lever and sparse multi-lever interventions.

---

## Key Features

- **Overview / Digital Twin:** Summary KPIs (dataset origin, discovered causal edges, target status, recommended intervention), causal graph overview, baseline vs. counterfactual trajectory, and interactive node inspector.
- **Causal Analysis:** Interactive causal graph and Pearson correlation matrix toggle, root-cause attribution vs. correlation ranking, confounded association alerts, and per-node held-out SCM validation metrics.
- **What-if Simulation:** Manual `do(X = x)` intervention sliders, severed-edge graph surgery report, active causal pathways, 80% uncertainty intervals, and ranked minimal-effort recommendations.
- **Benchmark & Evaluation:** Reproducible comparison against ablations (no bootstrap), Granger-only, correlation-only, and observational ML baselines, plus collapsible backend execution logs.
- **Custom CSV Ingestion:** Upload multivariate time-series CSVs (`/api/upload-csv`) with automatic column detection, target threshold configuration, and actionability masks.

---

## Architecture

```
Multivariate Time-Series + Events
   │
   ▼
[1] VAR Residualization + DirectLiNGAM + Block Bootstrap ──► Causal DAG & Confounded Pairs
   │
   ▼
[2] Per-Node SCM (LinearRidge vs. HistGradientBoosting)  ──► Abducted Residuals & Val R²/MAE
   │
   ├──► [3] Pearl do-Calculus Graph Surgery Simulator (80% Monte Carlo CI)
   ├──► [4] Cost-Weighted Minimal Intervention Optimizer
   └──► [5] Root-Cause Path Attribution vs. Observational Correlation
```

---

## Technology Stack

- **Backend & AI Engine:** Python 3.12, FastAPI, Uvicorn, Pydantic, NumPy, SciPy, Pandas, Scikit-learn, NetworkX, Statsmodels
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Deployment:** Docker (`Dockerfile`), Render (`render.yaml`), local runners (`start_local.ps1`, `start_local.sh`)

---

## Installation

### Prerequisites

- Python 3.11+
- Node.js 18+ and npm

### Setup

```bash
git clone https://github.com/ayushmittal897/SNH-26.git
cd SNH-26

python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
```

Build the frontend production bundle:

```bash
cd frontend
npm install
npm run build
cd ..
```

---

## Environment Configuration

Copy `.env.example` to `.env` if you need to customize server binding or CORS origins:

```bash
cp .env.example .env
```

Available variables:
- `HOST` (default: `127.0.0.1`)
- `PORT` (default: `8000`)
- `CORS_ALLOW_ORIGINS` (comma-separated allowed origins, default: `http://127.0.0.1:8000,http://localhost:8000,http://localhost:5173`)

---

## How to Run Locally

```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Or use the convenience scripts:
- Windows PowerShell: `.\start_local.ps1`
- Linux/macOS: `./start_local.sh`

Open `http://127.0.0.1:8000` in your browser.

---

## Dataset Information

| Scenario ID | Origin | Size | Target |
|---|---|---|---|
| `cloud_cascade` | Controlled Synthetic Benchmark | 240 steps × 8 vars | `p99_latency <= 140 ms` |
| `smart_manufacturing` | Controlled Synthetic Benchmark | 240 steps × 9 vars | `failure_risk <= 0.25` |
| `uci_building_energy` | Real Public Dataset ([UCI ID 374](https://archive.ics.uci.edu/dataset/374/appliances+energy+prediction), Candanedo et al., 2017) | 960 steps × 8 vars | `Appliances <= 110 Wh` |

To re-fetch the raw UCI dataset from source:

```bash
python scripts/download_real_dataset.py
```

---

## Usage Instructions

1. **Select a Dataset:** Use the header dropdown to switch between the synthetic benchmarks, the real UCI Building Energy dataset, or upload your own CSV via **Upload CSV**.
2. **Inspect Causal Structure:** Review the discovered causal graph and click any node to inspect its SCM fit, parents, and outgoing effects.
3. **Analyze Root Causes:** Open **Causal Analysis** to compare causal attribution against observational correlation and inspect confounded pairs.
4. **Simulate Interventions:** Open **What-if Simulation** to toggle actionable levers, adjust values, or run **Find Minimal Intervention**.
5. **Evaluate Benchmarks:** Open **Benchmark & Evaluation** to run and inspect baseline comparisons and execution logs.

---

## Screenshots

- `screenshots/01_overview.png` — Overview / Digital Twin dashboard
- `screenshots/02_causal_analysis.png` — Causal Analysis, Root-Cause Attribution & SCM Validation
- `screenshots/03_what_if_simulation.png` — What-if Simulation & Minimal Intervention Recommendations
- `screenshots/04_benchmark_evaluation.png` — Benchmark & Evaluation suite

---

## Testing and Evaluation

Run the automated test suite:

```bash
python -m pytest -v
```

Run the reproducible benchmark suite:

```bash
python scripts/run_benchmarks.py
```

| Benchmark | Method | F1 Score | SHD (Lower Better) | Intervention MAE vs. Obs. ML |
|---|---|---:|---:|---|
| **Cloud Cascade** | **CausalTwin** | **0.900** | **2** | **14.40 ms** vs. 73.03 ms |
| Cloud Cascade | Ablation (No Bootstrap) | 0.640 | 9 | — |
| Cloud Cascade | Granger-Only Baseline | 0.316 | 26 | — |
| Cloud Cascade | Correlation-Only Baseline | 0.133 | 26 | — |
| **Smart Manufacturing** | **CausalTwin** | **0.769** | **6** | **0.105** vs. 0.215 |
| Smart Manufacturing | Ablation (No Bootstrap) | 0.643 | 10 | — |
| Smart Manufacturing | Granger-Only Baseline | 0.367 | 31 | — |
| Smart Manufacturing | Correlation-Only Baseline | 0.211 | 30 | — |

---

## Limitations

- **Single-Lever Saturation:** Under extreme simultaneous shocks (e.g., `cloud_cascade` at `350.11 ms` baseline), a single lever may not reach strict thresholds alone; multi-lever interventions are required.
- **Tree-Model Extrapolation:** When `HistGradientBoosting` is selected for nonlinear mechanisms, predictions cannot extrapolate linearly beyond the observed training range.
- **Unobserved Confounding in Real Data:** In real-world observational datasets such as `uci_building_energy`, unmeasured factors (e.g., occupancy schedules) contribute to residual variance.

## Future Improvements

- Support for time-varying / regime-switching causal graphs.
- Persistent storage for uploaded datasets and simulation runs.
- Additional real-world benchmark datasets across industrial and energy domains.

---

## License

MIT License — see [LICENSE](file:///c:/DRIVE%20D/PROJECTS/SNH/LICENSE).
