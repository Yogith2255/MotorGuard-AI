export interface EquipmentItem {
  id: string;
  name: string;
  asset_type: string;
  location?: string;
  dataset_source?: string;
  sampling_rate_hz: number;
  status: string;
  latest_anomaly_score: number | null;
  latest_rdi: number | null;
  latest_fault_class: string | null;
  updated_at?: string | null;
}

export interface DatasetItem {
  id: string;
  name: string;
  source_url?: string;
  recording_count: number;
  sampling_rate_hz: number;
  status: string;
  notes?: string;
}

export interface CwruRecording {
  file_id: string;
  label: string;
  code: string;
  fault_diameter_in: number;
  load_hp: number;
  approx_rpm: number;
  filename: string;
}

export interface DashboardSummary {
  total_equipment: number;
  equipment: EquipmentItem[];
  datasets: DatasetItem[];
  unacknowledged_alerts: number;
  total_predictions: number;
  recent_alerts: Array<{
    id: number;
    equipment_id: string;
    severity: string;
    title: string;
    acknowledged: boolean;
    created_at: string;
  }>;
  recent_predictions: Array<{
    id: number;
    equipment_id: string;
    prediction_type: string;
    predicted_label: string;
    confidence: number | null;
    anomaly_score: number | null;
    source_recording: string;
    created_at: string;
  }>;
  degradation_overview: Record<string, unknown> | null;
  anomaly_overview: Record<string, unknown> | null;
}

export interface HistoryPoint {
  snapshot_index: number;
  timestamp_str: string;
  rms: number;
  kurtosis: number;
  crest_factor: number;
  spectral_energy: number;
  dominant_freq_hz: number;
  anomaly_score: number;
  is_anomaly: number;
  relative_degradation_index: number;
}

export interface FaultPredictionResult {
  prediction_id: number;
  equipment_id: string;
  predicted_class: string;
  confidence: number | null;
  class_probabilities: Record<string, number>;
  top_contributing_features: Array<{
    feature: string;
    feature_value: number;
    shap_contribution: number;
    direction: string;
  }>;
  model_name: string;
  source_recording: string;
  documented_label: string | null;
  created_at: string;
}

export interface AnomalyPredictionResult {
  prediction_id: number;
  equipment_id: string;
  anomaly_score: number;
  is_anomaly: boolean;
  severity: string;
  relative_degradation_index: number | null;
  top_shifted_features: Array<{
    feature: string;
    current_value: number;
    baseline_mean: number;
    z_score_shift: number;
  }>;
  baseline_note: string;
  source_recording: string;
  created_at: string;
}

export interface AlertItem {
  id: number;
  equipment_id: string;
  severity: string;
  title: string;
  description: string;
  evidence: Record<string, unknown>;
  recommended_steps: string[];
  advisory_notice: string;
  acknowledged: boolean;
  created_at: string;
}

export interface ReplayStep {
  session_id: string;
  label: string;
  status: string;
  current_index: number;
  total_steps: number;
  timestamp_str: string;
  rms: number;
  kurtosis: number;
  crest_factor: number;
  dominant_freq_hz: number;
  relative_degradation_index: number;
  anomaly_score: number;
  is_anomaly: boolean;
  severity: string;
  top_shifted_features: Array<{
    feature: string;
    current_value: number;
    baseline_mean: number;
    z_score_shift: number;
  }>;
  alert_generated: boolean;
  completed?: boolean;
}
