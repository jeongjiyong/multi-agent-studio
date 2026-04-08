import { z } from "zod";

export const createToolSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1),
  type: z.enum(["builtin", "mcp", "openapi", "custom_function"]),
  spec: z.record(z.unknown()),
  authConfig: z.object({
    type: z.enum(["api_key", "oauth2", "none"]),
    config: z.record(z.unknown()),
  }).optional(),
  sandboxConfig: z.object({
    timeoutMs: z.number().positive().default(30000),
    networkAllowed: z.boolean().default(false),
    maxMemoryMb: z.number().positive().default(256),
  }).default({ timeoutMs: 30000, networkAllowed: false, maxMemoryMb: 256 }),
});

export const updateToolSchema = createToolSchema.partial();

export type CreateToolInput = z.infer<typeof createToolSchema>;
export type UpdateToolInput = z.infer<typeof updateToolSchema>;
