import React, { useEffect, useState } from "react";
import { Activity, AlertTriangle, Cpu, Database } from "lucide-react";
import { apiClient } from "../services/apiClient";
import type { DashboardSummary } from "../types/api";
import { ConditionChart } from "../components/ConditionChart";
import { StatusBadge } from "../components/StatusBadge";
import {
  EmptyState,
  ErrorState,
  KpiCard,
  LoadingState,
  PageHeader,
  SectionCard,
} from "../components/ui";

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
    return <ErrorState error={error} label="Unable to load dashboard summary" />;
  }

  if (!summary) {
    return <LoadingState label="Loading platform summary..." />;
  }

  const rdiData = summary.equipment
    .filter((equipment) => equipment.latest_rdi !== null)
    .map((equipment) => ({
      name: equipment.name,
      value: equipment.latest_rdi as number,
    }));
  const anomalyData = summary.equipment
    .filter((equipment) => equipment.latest_anomaly_score !== null)
    .map((equipment) => ({
      name: equipment.name,
      value: equipment.latest_anomaly_score as number,
    }));
  const recordingCount = summary.datasets.reduce(
    (total, dataset) => total + dataset.recording_count,
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dashboard"
        title="Operational Overview"
        description="Verified equipment status, ingested industrial datasets, and ML inference activity."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Monitored assets"
          value={summary.total_equipment}
          detail="Mapped to verified datasets"
          icon={<Cpu className="h-5 w-5" />}
        />
        <KpiCard
          label="Ingested datasets"
          value={summary.datasets.length}
          detail={`${recordingCount} recordings or snapshots`}
          icon={<Database className="h-5 w-5" />}
        />
        <KpiCard
          label="Open maintenance alerts"
          value={summary.unacknowledged_alerts}
          detail="Generated from ML inference"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <KpiCard
          label="Recorded predictions"
          value={summary.total_predictions}
          detail="Persisted in SQLite history"
          icon={<Activity className="h-5 w-5" />}
        />
      </div>

      {rdiData.length > 0 || anomalyData.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {rdiData.length > 0 ? (
            <ConditionChart
              data={rdiData}
              title="Relative Degradation Index"
              description="Latest verified RDI for each monitored asset."
              unit="RDI (0-100)"
              domain={[0, 100]}
            />
          ) : (
            <SectionCard title="Relative Degradation Index">
              <EmptyState
                title="No RDI values"
                description="No latest RDI values are available from the current summary."
              />
            </SectionCard>
          )}
          {anomalyData.length > 0 ? (
            <ConditionChart
              data={anomalyData}
              title="Anomaly Score"
              description="Latest verified anomaly score for each monitored asset."
              unit="Anomaly score"
            />
          ) : (
            <SectionCard title="Anomaly Score">
              <EmptyState
                title="No anomaly scores"
                description="No latest anomaly scores are available from the current summary."
              />
            </SectionCard>
          )}
        </div>
      ) : (
        <SectionCard title="Condition charts">
          <EmptyState
            title="No condition measurements"
            description="Run an inference to add latest RDI or anomaly measurements."
          />
        </SectionCard>
      )}

      <SectionCard
        title="Recent maintenance alerts"
        description="Latest alerts generated from verified model outputs."
      >
        {summary.recent_alerts.length === 0 ? (
          <EmptyState
            title="No recent alerts"
            description="Run fault classification or historical replay to generate maintenance alerts."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-3 pr-4">Alert</th>
                  <th className="py-3 pr-4">Asset</th>
                  <th className="py-3 pr-4">Severity</th>
                  <th className="py-3 pr-4">Acknowledgement</th>
                  <th className="py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {summary.recent_alerts.map((alert) => (
                  <tr key={alert.id}>
                    <td className="py-3 pr-4 font-medium text-slate-200">{alert.title}</td>
                    <td className="py-3 pr-4 text-slate-400">{alert.equipment_id}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={alert.severity} />
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={alert.acknowledged ? "NORMAL" : "WARNING"} />
                    </td>
                    <td className="py-3 text-xs text-slate-400">
                      {new Date(alert.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
};
