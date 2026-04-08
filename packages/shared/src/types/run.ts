export type RunStatus =
  | "pending"
  | "running"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export type AgentStatus =
  | "pending"
  | "running"
  | "waiting_tool"
  | "waiting_human"
  | "completed"
  | "failed";

export interface LLMCallRecord {
  request: Record<string, unknown>;
  response: Record<string, unknown>;
  model: string;
  tokens: { prompt: number; completion: number; total: number };
  cost: number;
  latencyMs: number;
}

export interface ToolCallRecord {
  toolId: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  durationMs: number;
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  workflowVersion: number;
  status: RunStatus;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  context: Record<string, unknown>;
  costUsd: number;
  totalTokens: number;
  startedAt?: Date;
  completedAt?: Date;
  error?: Record<string, unknown>;
  triggeredBy: string;
  createdAt: Date;
}

export interface AgentExecution {
  id: string;
  runId: string;
  nodeId: string;
  roleId: string;
  status: AgentStatus;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  scratchMemory: Record<string, unknown>;
  llmCalls: LLMCallRecord[];
  toolCalls: ToolCallRecord[];
  messages: Record<string, unknown>[];
  costUsd: number;
  totalTokens: number;
  startedAt?: Date;
  completedAt?: Date;
  error?: Record<string, unknown>;
}
