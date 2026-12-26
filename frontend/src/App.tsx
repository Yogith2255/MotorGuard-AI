import React, { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Cpu,
  LayoutDashboard,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { apiClient } from "./services/apiClient";
import { DashboardPage } from "./pages/DashboardPage";
import { MonitoringPage } from "./pages/MonitoringPage";
import { PredictionsPage } from "./pages/PredictionsPage";
import { ModelsPage } from "./pages/ModelsPage";
import { MaintenancePage } from "./pages/MaintenancePage";

type TabId = "dashboard" | "monitoring" | "predictions" | "models" | "maintenance";

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: "dashboard", label: "Dashboard Overview", icon: LayoutDashboard },
  { id: "monitoring", label: "Equipment Monitoring", icon: Activity },
  { id: "predictions", label: "AI Predictions", icon: Cpu },
  { id: "models", label: "Model Intelligence", icon: BarChart3 },
  { id: "maintenance", label: "Maintenance Center", icon: Wrench },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    apiClient
      .getHealth()
      .then((h) => setApiOnline(h.status === "ok"))
      .catch(() => setApiOnline(false));
  }, []);

  const activeItem = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-200 md:flex">
      <aside className="border-b border-slate-800 bg-[#0b1120] md:flex md:w-72 md:flex-shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-5">
          <span className="rounded-lg border border-cyan-400/20 bg-cyan-400/10 p-2 text-cyan-300">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-base font-semibold leading-tight text-white">MotorGuard AI</h1>
            <p className="mt-0.5 text-[11px] text-slate-400">Industrial Predictive Maintenance</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex gap-2 overflow-x-auto p-3 md:flex-col md:overflow-visible">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-max items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors md:w-full ${
                  active
                    ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-200"
                    : "border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto hidden border-t border-slate-800 p-5 text-[11px] leading-5 text-slate-500 md:block">
          Independent Student Project · Software-Only Simulation
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-[#0b1120]/95 px-5 backdrop-blur md:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Current view</p>
            <p className="text-sm font-medium text-slate-200">{activeItem.label}</p>
          </div>
          <div
            aria-live="polite"
            className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline === true
                  ? "bg-emerald-400"
                  : apiOnline === false
                  ? "bg-red-400"
                  : "bg-slate-500"
              }`}
            />
            <span className="text-slate-400">Backend</span>
            <span
              className={
                apiOnline === true
                  ? "font-semibold text-emerald-300"
                  : apiOnline === false
                  ? "font-semibold text-red-300"
                  : "font-semibold text-slate-300"
              }
            >
              {apiOnline === true ? "Connected" : apiOnline === false ? "Offline" : "Checking..."}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-5 py-6 md:px-8 md:py-8">
          {activeTab === "dashboard" && <DashboardPage />}
          {activeTab === "monitoring" && <MonitoringPage />}
          {activeTab === "predictions" && <PredictionsPage />}
          {activeTab === "models" && <ModelsPage />}
          {activeTab === "maintenance" && <MaintenancePage />}
        </main>

        <footer className="border-t border-slate-800 px-5 py-4 text-center text-[11px] text-slate-500 md:hidden">
          Independent Student Project · Software-Only Simulation
        </footer>
      </div>
    </div>
  );
}

export default App;
