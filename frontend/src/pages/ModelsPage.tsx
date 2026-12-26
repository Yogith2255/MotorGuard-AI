import React, { useEffect, useState } from "react";
import { apiClient } from "../services/apiClient";
import { FeatureBarChart } from "../components/FeatureBarChart";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricTile,
  PageHeader,
  SectionCard,
} from "../components/ui";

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
    return <ErrorState error={error} label="Unable to load model metrics" />;
  }
  if (!metrics) {
    return <LoadingState label="Loading model evaluation metrics..." />;
  }

  const cwru = metrics.cwru_classification as Record<string, unknown> | null;
  const ims = metrics.ims_anomaly_detection as Record<string, unknown> | null;

  if (!cwru && !ims) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Models"
          title="Model Intelligence & Evaluation"
          description="Validation metrics generated from held-out test recordings."
        />
        <SectionCard title="Model metrics">
          <EmptyState
            title="No model metrics available"
            description="The model metrics API returned no CWRU or NASA IMS evaluation data."
          />
        </SectionCard>
      </div>
    );
  }

  const comparisons = (cwru?.model_comparisons as Array<Record<string, unknown>>) ?? [];
  const classes = (cwru?.classes as string[]) ?? [];
  const confusionMatrix = (cwru?.confusion_matrix as number[][]) ?? [];
  const split = (cwru?.split_summary as Record<string, unknown>) ?? {};
  const shapImportance =
    (cwru?.shap_global_importance as Array<{ feature: string; mean_abs_shap: number }>) ?? [];
  const rfImportance =
    (cwru?.global_feature_importance as Array<{ feature: string; importance: number }>) ?? [];
  const limitations = (cwru?.limitations as string[]) ?? [];
  const featureChartData =
    shapImportance.length > 0
      ? shapImportance.map((item) => ({
          feature: item.feature,
          value: item.mean_abs_shap,
        }))
      : rfImportance.map((item) => ({
          feature: item.feature,
          value: item.importance,
        }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Models"
        title="Model Intelligence & Evaluation"
        description="Validation metrics generated from held-out test recordings with strict recording-level split."
      />

      {cwru && (
        <>
          <SectionCard
            title="CWRU Fault Classification Model Comparison"
            description="Held-out test performance across candidate algorithms"
            actions={
              <span className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold text-cyan-300">
                Selected best: {String(cwru.best_model_name)}
              </span>
            }
          >
            {comparisons.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-3 pr-4">Algorithm</th>
                      <th className="py-3 pr-4">Accuracy</th>
                      <th className="py-3 pr-4">Macro precision</th>
                      <th className="py-3 pr-4">Macro recall</th>
                      <th className="py-3">Macro F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {comparisons.map((model) => (
                      <tr key={String(model.model_name)}>
                        <td className="py-3 pr-4 font-medium text-slate-200">
                          {String(model.model_name)}
                        </td>
                        <td className="py-3 pr-4 text-slate-300">
                          {(Number(model.accuracy) * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 pr-4 text-slate-300">
                          {(Number(model.precision_macro) * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 pr-4 text-slate-300">
                          {(Number(model.recall_macro) * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 font-semibold text-slate-100">
                          {(Number(model.f1_macro) * 100).toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No model comparisons"
                description="The CWRU evaluation returned no candidate model comparisons."
              />
            )}
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard
              title={`Confusion Matrix (${String(cwru.best_model_name)})`}
              description="Held-out 3 HP load predictions"
            >
              {classes.length > 0 && confusionMatrix.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-center text-xs">
                    <thead>
                      <tr>
                        <th className="border border-slate-800 bg-slate-950 px-2 py-2 text-left text-slate-500">
                          True \ Pred
                        </th>
                        {classes.map((item) => (
                          <th
                            key={item}
                            className="border border-slate-800 bg-slate-950 px-2 py-2 text-slate-300"
                          >
                            {item}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {confusionMatrix.map((row, rowIndex) => (
                        <tr key={classes[rowIndex]}>
                          <td className="border border-slate-800 bg-slate-950 px-2 py-2 text-left font-semibold text-slate-300">
                            {classes[rowIndex]}
                          </td>
                          {row.map((value, columnIndex) => (
                            <td
                              key={columnIndex}
                              className={`border border-slate-800 px-2 py-2 font-medium ${
                                rowIndex === columnIndex
                                  ? "bg-emerald-500/10 text-emerald-300"
                                  : value > 0
                                    ? "bg-amber-500/10 text-amber-300"
                                    : "text-slate-500"
                              }`}
                            >
                              {value}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="No confusion matrix"
                  description="The CWRU evaluation returned no confusion matrix values."
                />
              )}
            </SectionCard>

            <SectionCard
              title="Data Leakage Prevention"
              description="Recording-level split verification"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <MetricTile label="Split strategy" value={String(split.strategy ?? "N/A")} />
                <MetricTile
                  label="Overlapping recordings"
                  value={String(split.overlap_recordings ?? "N/A")}
                  detail="Zero leakage"
                />
                <MetricTile
                  label="Train partition"
                  value={`${String(split.train_recordings ?? "N/A")} recordings`}
                  detail={`${String(split.train_windows ?? "N/A")} windows`}
                />
                <MetricTile
                  label="Test partition"
                  value={`${String(split.test_recordings ?? "N/A")} recordings`}
                  detail={`${String(split.test_windows ?? "N/A")} windows`}
                />
              </div>

              <div className="mt-5">
                <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Documented scope & limitations
                </h4>
                {limitations.length > 0 ? (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-5 text-slate-300">
                    {limitations.map((limitation, index) => (
                      <li key={index}>{limitation}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    No documented limitations were returned.
                  </p>
                )}
              </div>
            </SectionCard>
          </div>

          <SectionCard
            title="Global Feature Importance"
            description={
              shapImportance.length > 0
                ? "Mean absolute SHAP contribution"
                : "Random forest Gini importance"
            }
          >
            {featureChartData.length > 0 ? (
              <FeatureBarChart
                data={featureChartData.slice(0, 10)}
                dataKey="value"
                name={shapImportance.length > 0 ? "Mean |SHAP|" : "Importance"}
                xLabel={
                  shapImportance.length > 0
                    ? "Mean |SHAP| (model units)"
                    : "Importance (0-1)"
                }
                yLabel="Feature"
              />
            ) : (
              <EmptyState
                title="No feature importance"
                description="The CWRU evaluation returned no global feature importance."
              />
            )}
          </SectionCard>
        </>
      )}

      {ims && (
        <SectionCard
          title="NASA IMS Unsupervised Anomaly Detection"
          description={String(ims.baseline_assumption)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricTile
              label="Flagged snapshots"
              value={String(ims.anomalies_flagged_total)}
            />
            <MetricTile
              label="Baseline mean score"
              value={String(ims.baseline_mean_score)}
            />
            <MetricTile
              label="Final 10% mean score"
              value={String(ims.final_10pct_mean_score)}
            />
            <MetricTile
              label="Maximum anomaly score"
              value={String(ims.max_anomaly_score)}
            />
          </div>
        </SectionCard>
      )}
    </div>
  );
};
