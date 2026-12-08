import type { DatasetBundle } from "../types";

export function formatOriginLabel(origin: DatasetBundle["origin"] | string): string {
  switch (origin) {
    case "synthetic_ground_truth":
      return "Synthetic Benchmark";
    case "real_public_dataset":
      return "Real Public Dataset (UCI)";
    case "custom_upload":
      return "Custom CSV Upload";
    default:
      return origin;
  }
}

export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  if (Math.abs(val) >= 100 && decimals > 1) return val.toFixed(1);
  return val.toFixed(decimals);
}

export function formatWithUnit(val: number | null | undefined, unit = "", decimals = 2): string {
  const num = formatNumber(val, decimals);
  if (num === "—") return num;
  return unit ? `${num} ${unit}` : num;
}

export function formatDirectionLabel(direction: "below" | "above"): string {
  return direction === "below" ? "≤" : "≥";
}
