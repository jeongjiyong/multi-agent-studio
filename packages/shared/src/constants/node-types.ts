import type { NodeType } from "../types/workflow.js";

export const NODE_TYPES: Record<NodeType, { label: string; description: string; color: string }> = {
  start: { label: "Start", description: "Workflow entry point", color: "#22c55e" },
  end: { label: "End", description: "Workflow exit point", color: "#ef4444" },
  agent: { label: "Agent", description: "Execute an agent with a role", color: "#3b82f6" },
  condition: { label: "Condition", description: "Branch based on expression", color: "#f59e0b" },
  human_gate: { label: "Human Gate", description: "Pause for human approval", color: "#8b5cf6" },
  fan_out: { label: "Fan Out", description: "Parallel execution split", color: "#06b6d4" },
  fan_in: { label: "Fan In", description: "Merge parallel results", color: "#06b6d4" },
  loop: { label: "Loop", description: "Repeat until condition met", color: "#ec4899" },
  tool_call: { label: "Tool Call", description: "Direct tool invocation", color: "#84cc16" },
  sub_workflow: { label: "Sub-Workflow", description: "Nested workflow execution", color: "#6366f1" },
} as const;
