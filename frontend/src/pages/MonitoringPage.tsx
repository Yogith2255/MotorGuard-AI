import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Square } from "lucide-react";
import { apiClient } from "../services/apiClient";
import type { EquipmentItem, HistoryPoint, ReplayStep } from "../types/api";
import { StatusBadge } from "../components/StatusBadge";
import { TrendChart } from "../components/TrendChart";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricTile,
  PageHeader,
  SectionCard,
} from "../components/ui";

const ANOMALY_WARNING_THRESHOLD = 0;
const ANOMALY_CRITICAL_THRESHOLD = 0.12;

export const MonitoringPage: React.FC = () => {
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [equipmentLoading, setEquipmentLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>("IMS-2ND-B1");
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [historyAvailable, setHistoryAvailable] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [replayStatus, setReplayStatus] = useState<string>("IDLE");
  const [replayActionLoading, setReplayActionLoading] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(500);
  const [startIdx, setStartIdx] = useState<number>(600);
  const [replayPoints, setReplayPoints] = useState<ReplayStep[]>([]);
  const [latestStep, setLatestStep] = useState<ReplayStep | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    apiClient
      .getEquipment()
      .then((rows) => {
        setEquipment(rows);
        if (rows.length > 0) {
          setSelectedId((prev) => (rows.some((row) => row.id === prev) ? prev : rows[0].id));
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setEquipmentLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistoryLoading(true);
    setHistoryAvailable(false);
    setHistory([]);
    apiClient
      .getEquipmentHistory(selectedId, 250)
      .then((res) => {
        setHistory(res.points);
        setHistoryAvailable(res.available);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setHistoryLoading(false));
  }, [selectedId]);

  useEffect(() => {
    if (replayStatus !== "RUNNING" || !sessionId) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setInterval(async () => {
      try {
        const step = await apiClient.nextReplayStep(sessionId);
        if (step.completed || step.status === "COMPLETED" || step.status === "STOPPED") {
          setReplayStatus(step.status);
          if (timerRef.current) window.clearInterval(timerRef.current);
          return;
        }
        setLatestStep(step);
        setReplayPoints((prev) => [...prev.slice(-79), step]);
      } catch (e) {
        setError((e as Error).message);
        setReplayStatus("STOPPED");
      }
    }, speedMs);

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [replayStatus, sessionId, speedMs]);

  const handleStartReplay = async () => {
    setError(null);
    setReplayActionLoading(true);
    try {
      const res = await apiClient.startReplay({
        equipment_id: "IMS-2ND-B1",
        start_index: startIdx,
        speed_ms: speedMs,
      });
      setSessionId(res.session_id);
      setReplayPoints([]);
      setLatestStep(null);
      setReplayStatus("RUNNING");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReplayActionLoading(false);
    }
  };

  const handlePause = async () => {
    if (!sessionId) return;
    setError(null);
    setReplayActionLoading(true);
    try {
      await apiClient.pauseReplay(sessionId);
      setReplayStatus("PAUSED");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReplayActionLoading(false);
    }
  };

  const handleResume = async () => {
    if (!sessionId) return;
    setError(null);
    setReplayActionLoading(true);
    try {
      await apiClient.resumeReplay(sessionId);
      setReplayStatus("RUNNING");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReplayActionLoading(false);
    }
  };

  const handleStop = async () => {
    if (!sessionId) return;
    setError(null);
    setReplayActionLoading(true);
    try {
      await apiClient.stopReplay(sessionId);
      setReplayStatus("STOPPED");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReplayActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Monitoring"
        title="Equipment Condition Monitoring"
        description="Chronological vibration features, degradation index, and simulated historical streaming."
        actions={
          equipmentLoading ? (
            <span className="text-xs text-slate-400">Loading assets...</span>
          ) : equipment.length > 0 ? (
            <div>
              <label htmlFor="monitoring-asset" className="mb-1 block text-xs text-slate-400">
                Asset
              </label>
              <select
                id="monitoring-asset"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              >
                {equipment.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.id})
                  </option>
                ))}
              </select>
            </div>
          ) : null
        }
      />

      {error && <ErrorState error={error} label="Monitoring request failed" />}

      {equipmentLoading ? (
        <LoadingState label="Loading monitored assets..." />
      ) : equipment.length === 0 ? (
        <EmptyState
          title="No monitored assets"
          description="The equipment API returned no assets for monitoring."
        />
      ) : (
        <>
          <SectionCard
            title="Historical Data Replay"
            description="Simulated streaming through the live Isolation Forest pipeline"
            actions={<StatusBadge status={replayStatus} />}
          >
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label
                    htmlFor="start-snapshot"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Start snapshot
                  </label>
                  <input
                    id="start-snapshot"
                    type="number"
                    min={0}
                    max={950}
                    value={startIdx}
                    onChange={(e) => setStartIdx(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="replay-speed"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Interval
                  </label>
                  <select
                    id="replay-speed"
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  >
                    <option value={250}>Fast (250 ms)</option>
                    <option value={500}>Normal (500 ms)</option>
                    <option value={1000}>Slow (1000 ms)</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleStartReplay}
                    disabled={replayActionLoading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    Start replay
                  </button>
                </div>
                <div className="flex items-end gap-2">
                  {replayStatus === "RUNNING" && (
                    <button
                      type="button"
                      onClick={handlePause}
                      disabled={replayActionLoading}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-300 disabled:opacity-50"
                    >
                      <Pause className="h-4 w-4" />
                      Pause
                    </button>
                  )}
                  {replayStatus === "PAUSED" && (
                    <button
                      type="button"
                      onClick={handleResume}
                      disabled={replayActionLoading}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-sm font-medium text-cyan-300 disabled:opacity-50"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Resume
                    </button>
                  )}
                  {(replayStatus === "RUNNING" || replayStatus === "PAUSED") && (
                    <button
                      type="button"
                      onClick={handleStop}
                      disabled={replayActionLoading}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 disabled:opacity-50"
                    >
                      <Square className="h-4 w-4" />
                      Stop
                    </button>
                  )}
                </div>
              </div>

              {latestStep ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <MetricTile
                    label="Snapshot"
                    value={`#${latestStep.current_index}`}
                    detail={latestStep.timestamp_str}
                  />
                  <MetricTile
                    label="RMS vibration"
                    value={latestStep.rms}
                    detail="Raw signal units"
                  />
                  <MetricTile
                    label="Anomaly score"
                    value={latestStep.anomaly_score}
                  />
                  <MetricTile
                    label="RDI"
                    value={`${latestStep.relative_degradation_index} / 100`}
                  />
                  <MetricTile
                    label="Condition"
                    value={<StatusBadge status={latestStep.severity} />}
                  />
                </div>
              ) : (
                <EmptyState
                  title="Replay has not produced a snapshot"
                  description="Start a replay to stream recorded NASA IMS snapshots."
                />
              )}

              {replayPoints.length > 0 ? (
                <TrendChart
                  data={replayPoints}
                  xKey="current_index"
                  xLabel="Snapshot index"
                  leftLabel="RMS vibration (raw units)"
                  rightLabel="Anomaly score"
                  series={[
                    {
                      key: "rms",
                      name: "RMS vibration",
                      color: "#22d3ee",
                      yAxisId: "left",
                    },
                    {
                      key: "anomaly_score",
                      name: "Anomaly score",
                      color: "#f87171",
                      yAxisId: "right",
                    },
                  ]}
                  thresholds={[
                    {
                      yAxisId: "right",
                      value: ANOMALY_WARNING_THRESHOLD,
                      label: "Warning boundary",
                      color: "#fbbf24",
                    },
                    {
                      yAxisId: "right",
                      value: ANOMALY_CRITICAL_THRESHOLD,
                      label: "Critical 0.12",
                      color: "#f87171",
                    },
                  ]}
                  height="h-64"
                />
              ) : (
                <EmptyState
                  title="No replay trend samples"
                  description="Replay chart samples will appear as snapshots are processed."
                />
              )}
            </div>
          </SectionCard>

          {historyLoading ? (
            <LoadingState label="Loading historical trend data..." />
          ) : historyAvailable && history.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SectionCard
                title="Vibration RMS & Kurtosis"
                description="Chronological feature trend"
              >
                <TrendChart
                  data={history}
                  xKey="snapshot_index"
                  xLabel="Snapshot index"
                  leftLabel="RMS vibration (raw units)"
                  rightLabel="Kurtosis (dimensionless)"
                  series={[
                    {
                      key: "rms",
                      name: "RMS vibration",
                      color: "#22d3ee",
                      yAxisId: "left",
                    },
                    {
                      key: "kurtosis",
                      name: "Kurtosis",
                      color: "#fbbf24",
                      yAxisId: "right",
                    },
                  ]}
                />
              </SectionCard>

              <SectionCard
                title="Degradation & Anomaly Trend"
                description="RDI and Isolation Forest anomaly score"
              >
                <TrendChart
                  data={history}
                  xKey="snapshot_index"
                  xLabel="Snapshot index"
                  leftLabel="RDI (0-100)"
                  rightLabel="Anomaly score"
                  leftDomain={[0, 100]}
                  series={[
                    {
                      key: "relative_degradation_index",
                      name: "RDI",
                      color: "#22d3ee",
                      yAxisId: "left",
                    },
                    {
                      key: "anomaly_score",
                      name: "Anomaly score",
                      color: "#f87171",
                      yAxisId: "right",
                    },
                  ]}
                  thresholds={[
                    {
                      yAxisId: "right",
                      value: ANOMALY_WARNING_THRESHOLD,
                      label: "Warning boundary",
                      color: "#fbbf24",
                    },
                    {
                      yAxisId: "right",
                      value: ANOMALY_CRITICAL_THRESHOLD,
                      label: "Critical 0.12",
                      color: "#f87171",
                    },
                  ]}
                />
              </SectionCard>
            </div>
          ) : (
            <SectionCard title="Historical trend data">
              <EmptyState
                title="Historical trend data unavailable"
                description="The selected asset has no available chronological trend data."
              />
            </SectionCard>
          )}
        </>
      )}
    </div>
  );
};
