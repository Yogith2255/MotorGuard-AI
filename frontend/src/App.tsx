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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex-shrink-0">
        <div className="p-5 border-b border-slate-200 flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-sky-600" />
          <div>
            <h1 className="text-base font-bold text-slate-900 leading-tight">MotorGuard AI</h1>
            <p className="text-[11px] text-slate-500">Industrial Predictive Maintenance</p>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded transition-colors ${
                  active
                    ? "bg-sky-50 text-sky-700 border border-sky-200"
                    : "text-slate-700 hover:bg-slate-100 border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 mt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="flex items-center justify-between">
            <span>Backend API:</span>
            <span
              className={`font-semibold ${
                apiOnline === true
                  ? "text-emerald-700"
                  : apiOnline === false
                  ? "text-red-700"
                  : "text-slate-500"
              }`}
            >
              {apiOnline === true ? "Connected" : apiOnline === false ? "Offline" : "Checking..."}
            </span>
          </div>
          <div className="text-[11px] text-slate-400">
            Independent Student Project • Software-Only Simulation
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
        {activeTab === "dashboard" && <DashboardPage />}
        {activeTab === "monitoring" && <MonitoringPage />}
        {activeTab === "predictions" && <PredictionsPage />}
        {activeTab === "models" && <ModelsPage />}
        {activeTab === "maintenance" && <MaintenancePage />}
      </main>
    </div>
  );
}

export default App;
