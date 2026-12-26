import React, { useEffect, useState } from "react";
import { CheckCircle2, Wrench } from "lucide-react";
import { apiClient } from "../services/apiClient";
import type { AlertItem } from "../types/api";
import { StatusBadge } from "../components/StatusBadge";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionCard,
} from "../components/ui";

export const MaintenancePage: React.FC = () => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [acknowledgingId, setAcknowledgingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = () => {
    setError(null);
    setAlertsLoading(true);
    apiClient
      .getAlerts()
      .then(setAlerts)
      .catch((e: Error) => setError(e.message))
      .finally(() => setAlertsLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAlerts();
  }, []);

  const handleAcknowledge = async (id: number) => {
    setError(null);
    setAcknowledgingId(id);
    try {
      await apiClient.acknowledgeAlert(id);
      loadAlerts();
    } catch (e) {
      setError((e as Error).message);
      setAcknowledgingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Maintenance"
        title="Maintenance Center"
        description="Verified alerts generated from actual ML inference outputs with advisory investigation steps."
      />

      {error && <ErrorState error={error} label="Unable to load maintenance alerts" />}

      {alertsLoading ? (
        <LoadingState label="Loading maintenance alerts..." />
      ) : alerts.length === 0 ? (
        <SectionCard title="Maintenance alerts">
          <EmptyState
            title="No maintenance alerts"
            description="Run fault classification or historical replay to generate alerts from live model outputs."
          />
        </SectionCard>
      ) : (
        <div className="space-y-4">
          {alerts.map((alert) => (
            <SectionCard
              key={alert.id}
              title={alert.title}
              description={`Asset ${alert.equipment_id}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={alert.severity} />
                  <StatusBadge status={alert.acknowledged ? "NORMAL" : "WARNING"} />
                  {!alert.acknowledged && (
                    <button
                      type="button"
                      onClick={() => handleAcknowledge(alert.id)}
                      disabled={acknowledgingId === alert.id}
                      className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {acknowledgingId === alert.id
                        ? "Acknowledging..."
                        : "Acknowledge"}
                    </button>
                  )}
                </div>
              }
            >
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 p-2 text-cyan-300">
                    <Wrench className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs text-slate-500">
                      Created {new Date(alert.created_at).toLocaleString()}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {alert.description}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                    Suggested investigation steps
                  </h4>
                  {alert.recommended_steps.length > 0 ? (
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-5 text-slate-300">
                      {alert.recommended_steps.map((step, index) => (
                        <li key={index}>{step}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      No investigation steps were returned.
                    </p>
                  )}
                  <p className="mt-4 border-t border-slate-800 pt-3 text-[11px] leading-5 text-slate-500">
                    {alert.advisory_notice}
                  </p>
                </div>
              </div>
            </SectionCard>
          ))}
        </div>
      )}
    </div>
  );
};
