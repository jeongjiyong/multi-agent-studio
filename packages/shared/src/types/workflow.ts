export type NodeType =
  | "agent"
  | "condition"
  | "human_gate"
  | "fan_out"
  | "fan_in"
  | "loop"
  | "tool_call"
  | "start"
  | "end"
  | "sub_workflow";

export interface Position {
  x: number;
  y: number;
}

export interface WorkflowNode {
  id: string;
  workflowId: string;
  type: NodeType;
  roleId?: string;
  config: Record<string, unknown>;
  position: Position;
  label: string;
}

export interface EdgeCondition {
  expression: string;
  operator: "eq" | "neq" | "gt" | "lt" | "gte" | "lte" | "contains" | "regex";
  value: unknown;
}

export interface WorkflowEdge {
  id: string;
  workflowId: string;
  sourceNodeId: string;
  targetNodeId: string;
  condition?: EdgeCondition;
  label?: string;
  priority: number;
}

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export type TriggerType = "manual" | "webhook" | "schedule" | "event";

export interface TriggerConfig {
  type: TriggerType;
  config: Record<string, unknown>;
}

export interface WorkflowSettings {
  timeout?: number;
  maxCost?: number;
  retryPolicy?: RetryPolicy;
}

export interface RetryPolicy {
  maxRetries: number;
  backoffStrategy: "fixed" | "exponential";
  initialDelay: number;
  maxDelay: number;
}

export interface WorkflowDefinition {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  version: number;
  graph: WorkflowGraph;
  variables: Record<string, unknown>;
  triggerConfig?: TriggerConfig;
  settings: WorkflowSettings;
  isPublished: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
