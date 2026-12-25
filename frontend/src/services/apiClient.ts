import type {
  AlertItem,
  AnomalyPredictionResult,
  CwruRecording,
  DashboardSummary,
  DatasetItem,
  EquipmentItem,
  FaultPredictionResult,
  HistoryPoint,
  ReplayStep,
} from "../types/api";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  getHealth: () =>
    requestJson<{
      status: string;
      database_ok: boolean;
      cwru_model_loaded: boolean;
      ims_model_loaded: boolean;
    }>("/api/health"),

  getDashboardSummary: () => requestJson<DashboardSummary>("/api/dashboard/summary"),

  getDatasets: () =>
    requestJson<{ datasets: DatasetItem[]; cwru_recordings: CwruRecording[] }>("/api/datasets"),

  getEquipment: () => requestJson<EquipmentItem[]>("/api/equipment"),

  getEquipmentHistory: (equipmentId: string, limit = 250) =>
    requestJson<{
      equipment_id: string;
      available: boolean;
      total_snapshots?: number;
      points: HistoryPoint[];
    }>(`/api/equipment/${equipmentId}/history?limit=${limit}`),

  predictFault: (payload: { equipment_id: string; file_id: string; window_index: number }) =>
    requestJson<FaultPredictionResult>("/api/predictions/fault", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  predictAnomaly: (payload: { equipment_id: string; snapshot_filename?: string }) =>
    requestJson<AnomalyPredictionResult>("/api/predictions/anomaly", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getRecentPredictions: (limit = 20) =>
    requestJson<
      Array<{
        id: number;
        equipment_id: string;
        prediction_type: string;
        predicted_label: string;
        confidence: number | null;
        anomaly_score: number | null;
        rdi_value: number | null;
        explanation: unknown;
        source_recording: string;
        created_at: string;
      }>
    >(`/api/predictions/recent?limit=${limit}`),

  getModelMetrics: () => requestJson<Record<string, unknown>>("/api/models/metrics"),

  getAlerts: () => requestJson<AlertItem[]>("/api/alerts"),

  acknowledgeAlert: (alertId: number) =>
    requestJson<{ id: number; acknowledged: boolean }>(`/api/alerts/${alertId}/acknowledge`, {
      method: "POST",
    }),

  startReplay: (payload: { equipment_id: string; start_index?: number; speed_ms?: number }) =>
    requestJson<{
      session_id: string;
      status: string;
      current_index: number;
      total_steps: number;
      speed_ms: number;
    }>("/api/replay/start", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  nextReplayStep: (sessionId: string) =>
    requestJson<ReplayStep>(`/api/replay/${sessionId}/next`),

  pauseReplay: (sessionId: string) =>
    requestJson<{ session_id: string; status: string }>(`/api/replay/${sessionId}/pause`, {
      method: "POST",
    }),

  resumeReplay: (sessionId: string) =>
    requestJson<{ session_id: string; status: string }>(`/api/replay/${sessionId}/resume`, {
      method: "POST",
    }),

  stopReplay: (sessionId: string) =>
    requestJson<{ session_id: string; status: string }>(`/api/replay/${sessionId}/stop`, {
      method: "POST",
    }),
};
