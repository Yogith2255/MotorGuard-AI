import React, { useEffect, useState } from "react";
import { Cpu, PlayCircle, ShieldAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiClient } from "../services/apiClient";
import type { AnomalyPredictionResult, CwruRecording, FaultPredictionResult } from "../types/api";
import { StatusBadge } from "../components/StatusBadge";

export const PredictionsPage: React.FC = () => {
  const [recordings, setRecordings] = useState<CwruRecording[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string>("105");
  const [windowIdx, setWindowIdx] = useState<number>(0);
  const [faultResult, setFaultResult] = useState<FaultPredictionResult | null>(null);
  const [anomalyResult, setAnomalyResult] = useState<AnomalyPredictionResult | null>(null);
  const [loadingFault, setLoadingFault] = useState(false);
  const [loadingAnomaly, setLoadingAnomaly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getDatasets()
      .then((res) => {
        setRecordings(res.cwru_recordings);
        if (res.cwru_recordings.length > 0) {
          const defaultRec = res.cwru_recordings.find((r) => r.load_hp === 3) ?? res.cwru_recordings[0];
          setSelectedFileId(defaultRec.file_id);
        }
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const handleRunFault = async () => {
    setError(null);
    setLoadingFault(true);
    try {
      const res = await apiClient.predictFault({
        equipment_id: "CWRU-DE-RIG",
        file_id: selectedFileId,
        window_index: windowIdx,
      });
      setFaultResult(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingFault(false);
    }
  };

  const handleRunAnomaly = async () => {
    setError(null);
    setLoadingAnomaly(true);
    try {
      const res = await apiClient.predictAnomaly({
        equipment_id: "IMS-2ND-B1",
      });
      setAnomalyResult(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingAnomaly(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">AI Predictions & Explainability</h2>
        <p className="text-sm text-slate-600">
          Execute real-time ML inference on verified CWRU and NASA IMS recordings with SHAP and baseline-shift explanations.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CWRU Bearing Fault Classification */}
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Bearing Fault Classification (CWRU 12 kHz)
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Verified CWRU Recording
              </label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded text-slate-900"
              >
                {recordings.map((r) => (
                  <option key={r.file_id} value={r.file_id}>
                    {r.filename} — {r.code} ({r.label}, {r.load_hp} HP)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Window Index</label>
              <input
                type="number"
                min={0}
                max={55}
                value={windowIdx}
                onChange={(e) => setWindowIdx(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded text-slate-900"
              />
            </div>
          </div>

          <button
            onClick={handleRunFault}
            disabled={loadingFault}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-700 disabled:opacity-50"
          >
            <PlayCircle className="w-4 h-4" />
            {loadingFault ? "Running Inference..." : "Classify Bearing Condition"}
          </button>

          {faultResult && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500">Predicted Class</span>
                  <div className="mt-1">
                    <StatusBadge status={faultResult.predicted_class} />
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Model Confidence</span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {faultResult.confidence !== null ? `${(faultResult.confidence * 100).toFixed(1)}%` : "N/A"}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Documented Label</span>
                  <div className="mt-1 text-sm font-medium text-slate-700">
                    {faultResult.documented_label ?? "-"}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 uppercase mb-2">
                  SHAP Feature Contributions (Top 6)
                </h4>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={faultResult.top_contributing_features}
                      layout="vertical"
                      margin={{ left: 30 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis dataKey="feature" type="category" width={110} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="shap_contribution" name="SHAP Contribution" fill="#0284c7" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* NASA IMS Anomaly Detection */}
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Vibration Anomaly Detection (NASA IMS)
              </h3>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            Evaluates the latest NASA IMS Test Set 2 snapshot against the early-recording Isolation Forest baseline.
            Note: Anomaly score and Relative Degradation Index (RDI) are distinct from supervised classification confidence.
          </p>

          <button
            onClick={handleRunAnomaly}
            disabled={loadingAnomaly}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-teal-600 text-white rounded hover:bg-teal-700 disabled:opacity-50"
          >
            <PlayCircle className="w-4 h-4" />
            {loadingAnomaly ? "Scoring Snapshot..." : "Run IMS Anomaly Check"}
          </button>

          {anomalyResult && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500">Severity</span>
                  <div className="mt-1">
                    <StatusBadge status={anomalyResult.severity} />
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Anomaly Score</span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {anomalyResult.anomaly_score}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">RDI (0-100)</span>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    {anomalyResult.relative_degradation_index ?? "-"}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 uppercase mb-2">
                  Feature Shifts vs Early-Recording Baseline (Z-Score)
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-1.5 pr-2">Feature</th>
                        <th className="py-1.5 pr-2">Current</th>
                        <th className="py-1.5 pr-2">Baseline Mean</th>
                        <th className="py-1.5">Z-Shift</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {anomalyResult.top_shifted_features.map((f) => (
                        <tr key={f.feature}>
                          <td className="py-1.5 pr-2 font-medium text-slate-800">{f.feature}</td>
                          <td className="py-1.5 pr-2 text-slate-700">{f.current_value}</td>
                          <td className="py-1.5 pr-2 text-slate-500">{f.baseline_mean}</td>
                          <td className="py-1.5 font-semibold text-slate-900">{f.z_score_shift}σ</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
