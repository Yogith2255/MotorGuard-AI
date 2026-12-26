import React, { useEffect, useState } from "react";
import { Cpu, PlayCircle, ShieldAlert } from "lucide-react";
import { apiClient } from "../services/apiClient";
import type {
  AnomalyPredictionResult,
  CwruRecording,
  FaultPredictionResult,
} from "../types/api";
import { FeatureBarChart } from "../components/FeatureBarChart";
import { StatusBadge } from "../components/StatusBadge";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricTile,
  PageHeader,
  SectionCard,
} from "../components/ui";

export const PredictionsPage: React.FC = () => {
  const [recordings, setRecordings] = useState<CwruRecording[]>([]);
  const [recordingsLoading, setRecordingsLoading] = useState(true);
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
          const defaultRec =
            res.cwru_recordings.find((recording) => recording.load_hp === 3) ??
            res.cwru_recordings[0];
          setSelectedFileId(defaultRec.file_id);
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setRecordingsLoading(false));
  }, []);

  const handleRunFault = async () => {
    setError(null);
    setLoadingFault(true);
    setFaultResult(null);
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
    setAnomalyResult(null);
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
      <PageHeader
        eyebrow="Predictions"
        title="AI Predictions & Explainability"
        description="Execute verified CWRU and NASA IMS inference with SHAP and baseline-shift explanations."
      />

      {error && <ErrorState error={error} label="Prediction request failed" />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard
          title="Bearing Fault Classification"
          description="CWRU 12 kHz supervised classification"
        >
          {recordingsLoading ? (
            <LoadingState label="Loading verified CWRU recordings..." />
          ) : recordings.length === 0 ? (
            <EmptyState
              title="No CWRU recordings available"
              description="The dataset API returned no verified recordings for fault classification."
            />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="cwru-recording"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Verified CWRU recording
                  </label>
                  <select
                    id="cwru-recording"
                    value={selectedFileId}
                    onChange={(e) => setSelectedFileId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  >
                    {recordings.map((recording) => (
                      <option key={recording.file_id} value={recording.file_id}>
                        {recording.filename} — {recording.code} ({recording.label},{" "}
                        {recording.load_hp} HP)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="window-index"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Window index
                  </label>
                  <input
                    id="window-index"
                    type="number"
                    min={0}
                    max={55}
                    value={windowIdx}
                    onChange={(e) => setWindowIdx(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunFault}
                disabled={loadingFault}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
              >
                <PlayCircle className="h-4 w-4" />
                {loadingFault ? "Running inference..." : "Classify bearing condition"}
              </button>

              {loadingFault ? (
                <LoadingState label="Running CWRU fault classification..." />
              ) : faultResult ? (
                <div className="space-y-5 border-t border-slate-800 pt-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <MetricTile
                      label="Predicted label"
                      value={<StatusBadge status={faultResult.predicted_class} />}
                    />
                    <MetricTile
                      label="Confidence"
                      value={
                        faultResult.confidence !== null
                          ? `${(faultResult.confidence * 100).toFixed(1)}%`
                          : "N/A"
                      }
                      detail="Model confidence"
                    />
                    <MetricTile
                      label="Documented label"
                      value={faultResult.documented_label ?? "N/A"}
                    />
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                      SHAP feature contributions
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Top six features contributing to this prediction.
                    </p>
                    {faultResult.top_contributing_features.length > 0 ? (
                      <div className="mt-4">
                        <FeatureBarChart
                          data={faultResult.top_contributing_features.map((feature) => ({
                            feature: feature.feature,
                            value: feature.shap_contribution,
                          }))}
                          dataKey="value"
                          name="SHAP contribution"
                          xLabel="SHAP contribution"
                          yLabel="Feature"
                          height="h-64"
                        />
                      </div>
                    ) : (
                      <div className="mt-4">
                        <EmptyState
                          title="No SHAP contributions"
                          description="The model returned no feature contributions for this prediction."
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No fault prediction yet"
                  description="Select a verified recording and run classification to view the label, confidence, and SHAP explanation."
                />
              )}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Vibration Anomaly Detection"
          description="NASA IMS unsupervised anomaly scoring"
        >
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950/40 p-4">
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0 text-cyan-300" />
              <p className="text-xs leading-5 text-slate-400">
                Evaluates the latest NASA IMS Test Set 2 snapshot against the early-recording
                Isolation Forest baseline. Anomaly score and RDI are distinct from supervised
                classification confidence.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunAnomaly}
              disabled={loadingAnomaly}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
            >
              <Cpu className="h-4 w-4" />
              {loadingAnomaly ? "Scoring snapshot..." : "Run IMS anomaly check"}
            </button>

            {loadingAnomaly ? (
              <LoadingState label="Scoring the latest NASA IMS snapshot..." />
            ) : anomalyResult ? (
              <div className="space-y-5 border-t border-slate-800 pt-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <MetricTile
                    label="Predicted severity"
                    value={<StatusBadge status={anomalyResult.severity} />}
                  />
                  <MetricTile
                    label="Anomaly score"
                    value={anomalyResult.anomaly_score}
                    detail="Isolation Forest score"
                  />
                  <MetricTile
                    label="RDI"
                    value={anomalyResult.relative_degradation_index ?? "N/A"}
                    detail="Relative degradation index (0-100)"
                  />
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                    Baseline-shift explanation
                  </h4>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {anomalyResult.baseline_note}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                    Top z-score shifts
                  </h4>
                  {anomalyResult.top_shifted_features.length > 0 ? (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 text-slate-500">
                          <tr>
                            <th className="py-2 pr-3">Feature</th>
                            <th className="py-2 pr-3">Current</th>
                            <th className="py-2 pr-3">Baseline mean</th>
                            <th className="py-2">Z-score shift</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {anomalyResult.top_shifted_features.map((feature) => (
                            <tr key={feature.feature}>
                              <td className="py-2.5 pr-3 font-medium text-slate-200">
                                {feature.feature}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-300">
                                {feature.current_value}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-400">
                                {feature.baseline_mean}
                              </td>
                              <td className="py-2.5 font-semibold text-slate-100">
                                {feature.z_score_shift}σ
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="mt-3">
                      <EmptyState
                        title="No shifted features"
                        description="The model returned no baseline-shift features for this snapshot."
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title="No anomaly prediction yet"
                description="Run the IMS anomaly check to view severity, score, RDI, and baseline-shift explanation."
              />
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
