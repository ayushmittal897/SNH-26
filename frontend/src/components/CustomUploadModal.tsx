import React, { useState } from "react";
import { Upload, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (formData: FormData) => Promise<void>;
}

export const CustomUploadModal: React.FC<Props> = ({ open, onClose, onSubmit }) => {
  const [file, setFile] = useState<File | null>(null);
  const [detectedCols, setDetectedCols] = useState<string[]>([]);
  const [name, setName] = useState("Custom Telemetry System");
  const [targetVar, setTargetVar] = useState("");
  const [threshold, setThreshold] = useState("100");
  const [direction, setDirection] = useState<"below" | "above">("below");
  const [nonActionable, setNonActionable] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = (selected: File | null) => {
    setFile(selected);
    setError(null);
    if (!selected) {
      setDetectedCols([]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const firstLine = text.split(/\r?\n/)[0] ?? "";
      const cols = firstLine
        .split(",")
        .map((c) => c.trim().replace(/^"|"$/g, ""))
        .filter((c) => c.length > 0 && !["timestamp", "date", "time", "datetime"].includes(c.toLowerCase()));
      setDetectedCols(cols);
      if (cols.length > 0 && !cols.includes(targetVar)) {
        setTargetVar(cols[cols.length - 1]);
      }
    };
    reader.readAsText(selected.slice(0, 4096));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a CSV file (at least 30 rows and 3 numeric columns).");
      return;
    }
    if (!targetVar.trim()) {
      setError("Please enter or select the target column name from your CSV.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", name.trim() || "Custom Telemetry System");
      fd.append("target_variable", targetVar.trim());
      fd.append("target_threshold", threshold);
      fd.append("target_direction", direction);
      fd.append("non_actionable", nonActionable);
      await onSubmit(fd);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Upload className="h-4 w-4 text-slate-600" />
            Upload Multivariate CSV
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-700">CSV File (at least 30 rows, 3 numeric columns)</label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              className="w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-slate-700">Dataset Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-sky-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Target Column</label>
              {detectedCols.length > 0 ? (
                <select
                  value={targetVar}
                  onChange={(e) => setTargetVar(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-sky-600"
                >
                  {detectedCols.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="e.g. latency_ms"
                  value={targetVar}
                  onChange={(e) => setTargetVar(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-sky-600"
                />
              )}
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Target Threshold</label>
              <input
                type="number"
                step="any"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-sky-600"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700">Target Goal</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as "below" | "above")}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-sky-600"
              >
                <option value="below">Keep Below (&lt;=)</option>
                <option value="above">Keep Above (&gt;=)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700">Non-Actionable Columns</label>
              <input
                type="text"
                placeholder="comma-separated"
                value={nonActionable}
                onChange={(e) => setNonActionable(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-sky-600"
              />
            </div>
          </div>

          {error && <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-800">{error}</div>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-1.5 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "Processing..." : "Run Analysis"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
