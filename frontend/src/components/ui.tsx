import React from "react";
import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description: string;
  eyebrow?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  eyebrow,
  actions,
}) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {eyebrow && (
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
          {eyebrow}
        </p>
      )}
      <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400">{description}</p>
    </div>
    {actions}
  </div>
);

interface SectionCardProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  description,
  actions,
  children,
  className = "",
}) => (
  <section className={`rounded-xl border border-slate-800 bg-slate-900/70 ${className}`}>
    <div className="flex flex-col gap-2 border-b border-slate-800 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        {description && <p className="mt-1 text-xs text-slate-400">{description}</p>}
      </div>
      {actions}
    </div>
    <div className="p-5">{children}</div>
  </section>
);

interface KpiCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ReactNode;
}

export const KpiCard: React.FC<KpiCardProps> = ({ label, value, detail, icon }) => (
  <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
    <div className="flex items-start justify-between gap-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</p>
      <span className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 p-2 text-cyan-300">
        {icon}
      </span>
    </div>
    <p className="mt-4 text-3xl font-semibold tracking-tight text-white">{value}</p>
    <p className="mt-1 text-xs leading-5 text-slate-400">{detail}</p>
  </article>
);

interface MetricTileProps {
  label: string;
  value: React.ReactNode;
  detail?: string;
}

export const MetricTile: React.FC<MetricTileProps> = ({ label, value, detail }) => (
  <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{label}</p>
    <div className="mt-2 text-lg font-semibold text-slate-100">{value}</div>
    {detail && <p className="mt-1 text-xs text-slate-400">{detail}</p>}
  </div>
);

interface LoadingStateProps {
  label: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({ label }) => (
  <div
    role="status"
    aria-live="polite"
    className="flex min-h-48 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70"
  >
    <div className="flex items-center gap-3 text-sm text-slate-300">
      <LoaderCircle className="h-5 w-5 animate-spin text-cyan-300" />
      <span>{label}</span>
    </div>
  </div>
);

interface ErrorStateProps {
  error: string;
  label?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({ error, label = "Unable to load data" }) => {
  const backendUnavailable =
    /failed to fetch|networkerror|load failed|connection refused|econnrefused/i.test(error);

  return (
    <div
      role="alert"
      className="flex min-h-48 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/5 px-6"
    >
      <div className="max-w-lg text-center">
        <AlertCircle className="mx-auto h-7 w-7 text-red-400" />
        <h3 className="mt-3 text-sm font-semibold text-red-200">
          {backendUnavailable ? "Backend not running" : label}
        </h3>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          {backendUnavailable
            ? "The backend API could not be reached. Start the backend service and reload this page."
            : error}
        </p>
      </div>
    </div>
  );
};

interface EmptyStateProps {
  title: string;
  description: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description }) => (
  <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-950/30 px-6">
    <div className="max-w-md text-center">
      <Inbox className="mx-auto h-6 w-6 text-slate-500" />
      <h4 className="mt-3 text-sm font-semibold text-slate-200">{title}</h4>
      <p className="mt-1 text-xs leading-5 text-slate-400">{description}</p>
    </div>
  </div>
);
