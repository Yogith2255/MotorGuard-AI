import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, Radio, RotateCcw, Square } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiClient } from "../services/apiClient";
import type { EquipmentItem, HistoryPoint, ReplayStep } from "../types/api";
import { StatusBadge } from "../components/StatusBadge";

export const MonitoringPage: React.FC = () => {
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("IMS-2ND-B1");
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [historyAvailable, setHistoryAvailable] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Replay state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [replayStatus, setReplayStatus] = useState<string>("IDLE");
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
          setSelectedId((prev) => (rows.some((r) => r.id === prev) ? prev : rows[0].id));
        }
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiClient
      .getEquipmentHistory(selectedId, 250)
      .then((res) => {
        setHistory(res.points);
        setHistoryAvailable(res.available);
      })
      .catch((e: Error) => setError(e.message));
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
    }
  };

  const handlePause = async () => {
    if (!sessionId) return;
    await apiClient.pauseReplay(sessionId);
    setReplayStatus("PAUSED");
  };

  const handleResume = async () => {
    if (!sessionId) return;
    await apiClient.resumeReplay(sessionId);
    setReplayStatus("RUNNING");
  };

  const handleStop = async () => {
    if (!sessionId) return;
    await apiClient.stopReplay(sessionId);
    setReplayStatus("STOPPED");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Equipment Condition Monitoring</h2>
          <p className="text-sm text-slate-600">
            Chronological vibration features, degradation index, and simulated historical streaming.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Asset:</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded text-slate-900"
          >
            {equipment.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.name} ({eq.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">{error}</div>
      )}

      {/* Historical Data Replay – Simulated Streaming */}
      <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Historical Data Replay – Simulated Streaming
            </h3>
            <StatusBadge status={replayStatus} />
          </div>
          <span className="text-xs text-slate-500">
            Replays recorded NASA IMS Test Set 2 snapshots through the live Isolation Forest pipeline.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <label className="text-slate-600">Start Snapshot:</label>
            <input
              type="number"
              min={0}
              max={950}
              value={startIdx}
              onChange={(e) => setStartIdx(Number(e.target.value))}
              className="w-20 px-2 py-1 border border-slate-300 rounded text-slate-900"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="text-slate-600">Interval:</label>
            <select
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="px-2 py-1 border border-slate-300 rounded text-slate-900"
            >
              <option value={250}>Fast (250 ms)</option>
              <option value={500}>Normal (500 ms)</option>
              <option value={1000}>Slow (1000 ms)</option>
            </select>
          </div>

          <button
            onClick={handleStartReplay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-700"
          >
            <Play className="w-3.5 h-3.5" /> Start Replay
          </button>

          {replayStatus === "RUNNING" && (
            <button
              onClick={handlePause}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded hover:bg-amber-700"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}
          {replayStatus === "PAUSED" && (
            <button
              onClick={handleResume}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded hover:bg-emerald-700"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Resume
            </button>
          )}
          {(replayStatus === "RUNNING" || replayStatus === "PAUSED") && (
            <button
              onClick={handleStop}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-700 text-white rounded hover:bg-slate-800"
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
          )}
        </div>

        {latestStep && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 p-3 rounded border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500">Snapshot</span>
              <div className="font-semibold text-slate-900">
                #{latestStep.current_index} ({latestStep.timestamp_str})
              </div>
            </div>
            <div>
              <span className="text-slate-500">RMS Vibration</span>
              <div className="font-semibold text-slate-900">{latestStep.rms}</div>
            </div>
            <div>
              <span className="text-slate-500">Anomaly Score</span>
              <div className="font-semibold text-slate-900">{latestStep.anomaly_score}</div>
            </div>
            <div>
              <span className="text-slate-500">Relative Degradation (RDI)</span>
              <div className="font-semibold text-slate-900">{latestStep.relative_degradation_index} / 100</div>
            </div>
            <div>
              <span className="text-slate-500">Condition</span>
              <div className="mt-0.5">
                <StatusBadge status={latestStep.severity} />
              </div>
            </div>
          </div>
        )}

        {replayPoints.length > 0 && (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={replayPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="current_index" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="anomaly_score"
                  name="Anomaly Score"
                  stroke="#dc2626"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="rms"
                  name="RMS"
                  stroke="#0284c7"
                  dot={false}
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Historical Trends */}
      {historyAvailable ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-md p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Chronological Vibration RMS & Kurtosis
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="snapshot_index" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line yAxisId="left" type="monotone" dataKey="rms" name="RMS" stroke="#0284c7" dot={false} strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="kurtosis" name="Kurtosis" stroke="#d97706" dot={false} strokeWidth={1.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Relative Degradation Index (0-100) & Anomaly Score
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="snapshot_index" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="relative_degradation_index"
                    name="RDI (0-100)"
                    stroke="#0d9488"
                    dot={false}
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="anomaly_score"
                    name="Anomaly Score"
                    stroke="#dc2626"
                    dot={false}
                    strokeWidth={1.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md p-5 text-sm text-slate-600">
          Chronological run-to-failure trend data is not available for the selected asset (or IMS dataset is still processing).
        </div>
      )}
    </div>
  );
};
