import type { RunStatus, AgentStatus } from "../types/run.js";

export const RUN_STATUSES: Record<RunStatus, { label: string; color: string }> = {
  pending: { label: "Pending", color: "#9ca3af" },
  running: { label: "Running", color: "#3b82f6" },
  paused: { label: "Paused", color: "#f59e0b" },
  completed: { label: "Completed", color: "#22c55e" },
  failed: { label: "Failed", color: "#ef4444" },
  cancelled: { label: "Cancelled", color: "#6b7280" },
} as const;

export const AGENT_STATUSES: Record<AgentStatus, { label: string; color: string }> = {
  pending: { label: "Pending", color: "#9ca3af" },
  running: { label: "Running", color: "#3b82f6" },
  waiting_tool: { label: "Waiting (Tool)", color: "#f59e0b" },
  waiting_human: { label: "Waiting (Human)", color: "#8b5cf6" },
  completed: { label: "Completed", color: "#22c55e" },
  failed: { label: "Failed", color: "#ef4444" },
} as const;
