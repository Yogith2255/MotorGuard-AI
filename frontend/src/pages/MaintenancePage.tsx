import React, { useEffect, useState } from "react";
import { CheckCircle2, Wrench } from "lucide-react";
import { apiClient } from "../services/apiClient";
import type { AlertItem } from "../types/api";
import { StatusBadge } from "../components/StatusBadge";

export const MaintenancePage: React.FC = () => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = () => {
    apiClient
      .getAlerts()
      .then(setAlerts)
      .catch((e: Error) => setError(e.message));
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleAcknowledge = async (id: number) => {
    await apiClient.acknowledgeAlert(id);
    loadAlerts();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Maintenance Center</h2>
        <p className="text-sm text-slate-600">
          Verified alerts generated from actual ML inference outputs with advisory investigation steps.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">{error}</div>
      )}

      {alerts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-md p-6 text-sm text-slate-600">
          No maintenance alerts have been generated yet. Run fault classification or Historical Data Replay to generate alerts from live model outputs.
        </div>
      ) : (
        <div className="space-y-4">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`bg-white border rounded-md p-5 space-y-3 ${
                alert.acknowledged ? "border-slate-200 opacity-75" : "border-slate-300"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-slate-600" />
                  <h3 className="text-sm font-semibold text-slate-900">{alert.title}</h3>
                  <StatusBadge status={alert.severity} />
                  <span className="text-xs text-slate-500">Asset: {alert.equipment_id}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">
                    {new Date(alert.created_at).toLocaleString()}
                  </span>
                  {!alert.acknowledged ? (
                    <button
                      onClick={() => handleAcknowledge(alert.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800 text-white rounded hover:bg-slate-900"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-emerald-700">Acknowledged</span>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-700">{alert.description}</p>

              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-xs font-semibold text-slate-700 uppercase mb-1">
                  Suggested Investigation Steps (Advisory)
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                  {alert.recommended_steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
                <div className="mt-2 text-[11px] text-slate-500 italic">{alert.advisory_notice}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
