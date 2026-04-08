import { z } from "zod";

export const nodeTypeEnum = z.enum([
  "agent", "condition", "human_gate", "fan_out", "fan_in",
  "loop", "tool_call", "start", "end", "sub_workflow",
]);

export const workflowNodeSchema = z.object({
  id: z.string().min(1),
  type: nodeTypeEnum,
  roleId: z.string().optional(),
  config: z.record(z.unknown()).default({}),
  position: z.object({ x: z.number(), y: z.number() }),
  label: z.string().min(1),
});

export const edgeConditionSchema = z.object({
  expression: z.string(),
  operator: z.enum(["eq", "neq", "gt", "lt", "gte", "lte", "contains", "regex"]),
  value: z.unknown(),
});

export const workflowEdgeSchema = z.object({
  id: z.string().min(1),
  sourceNodeId: z.string().min(1),
  targetNodeId: z.string().min(1),
  condition: edgeConditionSchema.optional(),
  label: z.string().optional(),
  priority: z.number().int().default(0),
});

export const workflowGraphSchema = z.object({
  nodes: z.array(workflowNodeSchema),
  edges: z.array(workflowEdgeSchema),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  graph: workflowGraphSchema.default({ nodes: [], edges: [] }),
  variables: z.record(z.unknown()).default({}),
  triggerConfig: z.object({
    type: z.enum(["manual", "webhook", "schedule", "event"]),
    config: z.record(z.unknown()),
  }).optional(),
  settings: z.object({
    timeout: z.number().positive().optional(),
    maxCost: z.number().positive().optional(),
    retryPolicy: z.object({
      maxRetries: z.number().int().min(0).default(3),
      backoffStrategy: z.enum(["fixed", "exponential"]).default("exponential"),
      initialDelay: z.number().positive().default(1000),
      maxDelay: z.number().positive().default(30000),
    }).optional(),
  }).default({}),
});

export const updateWorkflowSchema = createWorkflowSchema.partial();

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>;
