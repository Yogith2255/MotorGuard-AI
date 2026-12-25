import React, { useEffect, useState } from "react";
import { Activity, AlertTriangle, Cpu, Database, TrendingUp } from "lucide-react";
import { apiClient } from "../services/apiClient";
import type { DashboardSummary } from "../types/api";
import { StatusBadge } from "../components/StatusBadge";

export const DashboardPage: React.FC = () => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getDashboardSummary()
      .then(setSummary)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded text-red-800 text-sm">
        Failed to load dashboard summary: {error}
      </div>
    );
  }

  if (!summary) {
    return <div className="text-sm text-slate-500">Loading platform summary...</div>;
  }

  const deg = summary.degradation_overview as Record<string, unknown> | null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Operational Overview</h2>
        <p className="text-sm text-slate-600">
          Verified equipment status, ingested industrial datasets, and ML inference activity.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Monitored Assets</span>
            <Cpu className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{summary.total_equipment}</div>
          <div className="mt-1 text-xs text-slate-500">Mapped to verified datasets</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Ingested Datasets</span>
            <Database className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{summary.datasets.length}</div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.datasets.reduce((acc, d) => acc + d.recording_count, 0)} total recordings/snapshots
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Open Maintenance Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{summary.unacknowledged_alerts}</div>
          <div className="mt-1 text-xs text-slate-500">Generated from ML inference</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Recorded Predictions</span>
            <Activity className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{summary.total_predictions}</div>
          <div className="mt-1 text-xs text-slate-500">Persisted in SQLite history</div>
        </div>
      </div>

      {/* Equipment & Datasets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-md p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Equipment Condition Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">Asset</th>
                  <th className="py-2 pr-3">Fs (Hz)</th>
                  <th className="py-2 pr-3">Latest Output</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.equipment.map((eq) => (
                  <tr key={eq.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{eq.name}</div>
                      <div className="text-xs text-slate-500">{eq.id}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{eq.sampling_rate_hz.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-700">
                      {eq.latest_rdi !== null && <div>RDI: {eq.latest_rdi}</div>}
                      {eq.latest_anomaly_score !== null && <div>Anomaly: {eq.latest_anomaly_score}</div>}
                      {eq.latest_fault_class && <div>Fault: {eq.latest_fault_class}</div>}
                      {eq.latest_rdi === null && eq.latest_anomaly_score === null && !eq.latest_fault_class && (
                        <span className="text-slate-400">No inference run yet</span>
                      )}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge status={eq.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Dataset Processing Status</h3>
          <div className="space-y-3">
            {summary.datasets.map((ds) => (
              <div key={ds.id} className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm text-slate-900">{ds.name}</span>
                  <StatusBadge status={ds.status} />
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  Recordings/Snapshots: <strong>{ds.recording_count}</strong> | Sampling Rate:{" "}
                  <strong>{ds.sampling_rate_hz.toLocaleString()} Hz</strong>
                </div>
              </div>
            ))}
          </div>

          {deg && (
            <div className="mt-4 p-3 bg-sky-50 border border-sky-200 rounded">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-900 uppercase">
                <TrendingUp className="w-4 h-4" />
                <span>IMS Run-to-Failure Degradation Overview</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-slate-700">
                <div>
                  Baseline RDI: <strong>{String(deg.baseline_mean_rdi ?? "-")}</strong>
                </div>
                <div>
                  Final RDI: <strong>{String(deg.final_rdi ?? "-")}</strong>
                </div>
                <div>
                  RMS Growth: <strong>{String(deg.rms_growth_ratio ?? "-")}x</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Predictions */}
      <div className="bg-white border border-slate-200 rounded-md p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Inference Activity</h3>
        {summary.recent_predictions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No predictions have been executed yet. Visit AI Predictions or start Historical Data Replay.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">Equipment</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Output</th>
                  <th className="py-2 pr-3">Metric</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.recent_predictions.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-medium text-slate-900">{p.equipment_id}</td>
                    <td className="py-2 pr-3 capitalize text-slate-700">{p.prediction_type}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge status={p.predicted_label} />
                    </td>
                    <td className="py-2 pr-3 text-slate-700">
                      {p.confidence !== null
                        ? `Conf: ${(p.confidence * 100).toFixed(1)}%`
                        : p.anomaly_score !== null
                        ? `Score: ${p.anomaly_score}`
                        : "-"}
                    </td>
                    <td className="py-2 pr-3 text-xs text-slate-600">{p.source_recording}</td>
                    <td className="py-2 text-xs text-slate-500">
                      {new Date(p.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
