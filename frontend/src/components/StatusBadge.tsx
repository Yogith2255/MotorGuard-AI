import React from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const norm = status.toUpperCase();
  let cls = "border-slate-700 bg-slate-800 text-slate-300";
  let Icon = null;

  if (norm === "HEALTHY" || norm === "NORMAL" || norm === "AVAILABLE" || norm === "PROCESSED" || norm === "READY") {
    cls = "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
    Icon = CheckCircle2;
  } else if (norm === "WARNING" || norm === "PAUSED" || norm === "DOWNLOADED") {
    cls = "border-amber-500/30 bg-amber-500/10 text-amber-300";
    Icon = AlertTriangle;
  } else if (norm === "CRITICAL" || norm === "UNAVAILABLE" || norm === "NOT_DOWNLOADED") {
    cls = "border-red-500/30 bg-red-500/10 text-red-300";
    Icon = ShieldAlert;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${cls}`}>
      {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5" />}
      {status}
    </span>
  );
};
