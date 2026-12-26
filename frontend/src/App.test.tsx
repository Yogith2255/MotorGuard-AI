import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("./services/apiClient", () => ({
  apiClient: {
    getHealth: vi.fn().mockResolvedValue({
      status: "ok",
      database_ok: true,
      cwru_model_loaded: true,
      ims_model_loaded: true,
    }),
    getDashboardSummary: vi.fn().mockResolvedValue({
      total_equipment: 2,
      equipment: [],
      datasets: [],
      unacknowledged_alerts: 0,
      total_predictions: 0,
      recent_alerts: [],
      recent_predictions: [],
      degradation_overview: null,
      anomaly_overview: null,
    }),
  },
}));

describe("MotorGuard AI App", () => {
  it("renders navigation sidebar and title", async () => {
    render(<App />);
    expect(screen.getByText("MotorGuard AI")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dashboard Overview" })).toBeInTheDocument();
    expect(screen.getByText("Equipment Monitoring")).toBeInTheDocument();
    expect(screen.getByText("AI Predictions")).toBeInTheDocument();
    expect(screen.getByText("Model Intelligence")).toBeInTheDocument();
    expect(screen.getByText("Maintenance Center")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Connected")).toBeInTheDocument();
      expect(screen.getByText("No recent alerts")).toBeInTheDocument();
    });
  });
});
