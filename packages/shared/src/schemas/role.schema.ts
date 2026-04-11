import { z } from "zod";

export const modelConfigSchema = z.object({
  provider: z.enum(["openai", "anthropic", "google", "ollama", "azure_openai", "claude_cli", "custom"]),
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().positive().optional(),
  responseFormat: z.enum(["text", "json"]).optional(),
  jsonSchema: z.record(z.unknown()).optional(),
});

export const toolPermissionSchema = z.object({
  toolId: z.string().uuid(),
  allowed: z.boolean(),
  configOverrides: z.record(z.unknown()).optional(),
});

export const behaviorRulesSchema = z.object({
  maxTokensPerTurn: z.number().positive().optional(),
  escalationTriggers: z.array(z.object({
    condition: z.string(),
    targetRole: z.string(),
  })).optional(),
  forbiddenTopics: z.array(z.string()).optional(),
});

export const createRoleSchema = z.object({
  name: z.string().min(1).max(100),
  persona: z.string().min(1),
  systemPrompt: z.string().min(1),
  modelConfig: modelConfigSchema,
  toolPermissions: z.array(toolPermissionSchema).default([]),
  behaviorRules: behaviorRulesSchema.default({}),
  outputSchema: z.record(z.unknown()).optional(),
  inputSchema: z.record(z.unknown()).optional(),
  memoryConfig: z.object({
    scope: z.enum(["run", "persistent"]),
    vectorStore: z.boolean(),
  }).default({ scope: "run", vectorStore: false }),
  metadata: z.record(z.unknown()).default({}),
});

export const updateRoleSchema = createRoleSchema.partial();

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
