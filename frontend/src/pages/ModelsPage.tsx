import React, { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiClient } from "../services/apiClient";

export const ModelsPage: React.FC = () => {
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getModelMetrics()
      .then(setMetrics)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) {
    return <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-red-800">{error}</div>;
  }
  if (!metrics) {
    return <div className="text-sm text-slate-500">Loading model evaluation metrics...</div>;
  }

  const cwru = metrics.cwru_classification as Record<string, unknown> | null;
  const ims = metrics.ims_anomaly_detection as Record<string, unknown> | null;

  const comparisons = (cwru?.model_comparisons as Array<Record<string, unknown>>) ?? [];
  const classes = (cwru?.classes as string[]) ?? [];
  const cm = (cwru?.confusion_matrix as number[][]) ?? [];
  const split = (cwru?.split_summary as Record<string, unknown>) ?? {};
  const shapImp = (cwru?.shap_global_importance as Array<{ feature: string; mean_abs_shap: number }>) ?? [];
  const rfImp = (cwru?.global_feature_importance as Array<{ feature: string; importance: number }>) ?? [];
  const limitations = (cwru?.limitations as string[]) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Model Intelligence & Evaluation</h2>
        <p className="text-sm text-slate-600">
          Validation metrics generated from held-out test recordings with strict recording-level split (zero window leakage).
        </p>
      </div>

      {cwru && (
        <>
          {/* Model Comparison */}
          <div className="bg-white border border-slate-200 rounded-md p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                CWRU Fault Classification Model Comparison
              </h3>
              <span className="text-xs px-2 py-0.5 bg-sky-50 text-sky-800 border border-sky-200 rounded font-medium">
                Selected Best: {String(cwru.best_model_name)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-3">Algorithm</th>
                    <th className="py-2 pr-3">Accuracy</th>
                    <th className="py-2 pr-3">Macro Precision</th>
                    <th className="py-2 pr-3">Macro Recall</th>
                    <th className="py-2">Macro F1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisons.map((m) => (
                    <tr key={String(m.model_name)}>
                      <td className="py-2 pr-3 font-medium text-slate-900">{String(m.model_name)}</td>
                      <td className="py-2 pr-3">{(Number(m.accuracy) * 100).toFixed(2)}%</td>
                      <td className="py-2 pr-3">{(Number(m.precision_macro) * 100).toFixed(2)}%</td>
                      <td className="py-2 pr-3">{(Number(m.recall_macro) * 100).toFixed(2)}%</td>
                      <td className="py-2 font-semibold text-slate-900">
                        {(Number(m.f1_macro) * 100).toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Confusion Matrix & Split Info */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-md p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Confusion Matrix ({String(cwru.best_model_name)} on Held-Out 3 HP Load)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2 border border-slate-200 bg-slate-50 text-left">True \ Pred</th>
                      {classes.map((c) => (
                        <th key={c} className="p-2 border border-slate-200 bg-slate-50 font-semibold">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cm.map((row, i) => (
                      <tr key={classes[i]}>
                        <td className="p-2 border border-slate-200 bg-slate-50 font-semibold text-left">
                          {classes[i]}
                        </td>
                        {row.map((val, j) => (
                          <td
                            key={j}
                            className={`p-2 border border-slate-200 font-medium ${
                              i === j ? "bg-emerald-50 text-emerald-900" : val > 0 ? "bg-amber-50 text-amber-900" : "text-slate-400"
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Data Leakage Prevention & Split Verification
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500">Split Strategy</span>
                  <div className="font-semibold text-slate-900">{String(split.strategy)}</div>
                </div>
                <div>
                  <span className="text-slate-500">Overlapping Recordings</span>
                  <div className="font-semibold text-emerald-700">{String(split.overlap_recordings)} (Zero leakage)</div>
                </div>
                <div>
                  <span className="text-slate-500">Train Partition</span>
                  <div className="font-medium text-slate-800">
                    {String(split.train_recordings)} recordings ({String(split.train_windows)} windows)
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Test Partition</span>
                  <div className="font-medium text-slate-800">
                    {String(split.test_recordings)} recordings ({String(split.test_windows)} windows)
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 uppercase mb-1">
                  Documented Scope & Limitations
                </h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                  {limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* SHAP / Feature Importance */}
          <div className="bg-white border border-slate-200 rounded-md p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Global Feature Importance ({shapImp.length > 0 ? "Mean |SHAP|" : "Gini Importance"})
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(shapImp.length > 0
                    ? shapImp.map((d) => ({ feature: d.feature, score: d.mean_abs_shap }))
                    : rfImp.map((d) => ({ feature: d.feature, score: d.importance }))
                  ).slice(0, 10)}
                  layout="vertical"
                  margin={{ left: 30 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="feature" type="category" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="score"
                    name={shapImp.length > 0 ? "Mean |SHAP|" : "Importance"}
                    fill="#0d9488"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {ims && (
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            NASA IMS Unsupervised Anomaly Detection Summary
          </h3>
          <p className="text-xs text-slate-600">{String(ims.baseline_assumption)}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
            <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
              <span className="text-slate-500">Flagged Snapshots</span>
              <div className="font-semibold text-slate-900">{String(ims.anomalies_flagged_total)}</div>
            </div>
            <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
              <span className="text-slate-500">Baseline Mean Score</span>
              <div className="font-semibold text-slate-900">{String(ims.baseline_mean_score)}</div>
            </div>
            <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
              <span className="text-slate-500">Final 10% Mean Score</span>
              <div className="font-semibold text-slate-900">{String(ims.final_10pct_mean_score)}</div>
            </div>
            <div className="p-2.5 bg-slate-50 rounded border border-slate-200">
              <span className="text-slate-500">Max Anomaly Score</span>
              <div className="font-semibold text-slate-900">{String(ims.max_anomaly_score)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
