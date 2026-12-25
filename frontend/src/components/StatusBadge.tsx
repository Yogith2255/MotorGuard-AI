import React from "react";

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const norm = status.toUpperCase();
  let cls = "bg-slate-100 text-slate-700 border-slate-200";
  if (norm === "HEALTHY" || norm === "NORMAL" || norm === "AVAILABLE" || norm === "PROCESSED" || norm === "READY") {
    cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (norm === "WARNING" || norm === "PAUSED" || norm === "DOWNLOADED") {
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  } else if (norm === "CRITICAL" || norm === "UNAVAILABLE" || norm === "NOT_DOWNLOADED") {
    cls = "bg-red-50 text-red-700 border-red-200";
  } else if (norm === "RUNNING") {
    cls = "bg-sky-50 text-sky-700 border-sky-200";
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border ${cls}`}>
      {status}
    </span>
  );
};
