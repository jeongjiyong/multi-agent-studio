import { z } from "zod";

export const startRunSchema = z.object({
  input: z.record(z.unknown()).default({}),
  context: z.record(z.unknown()).default({}),
});

export const humanInputSchema = z.object({
  nodeId: z.string().uuid(),
  action: z.enum(["approve", "reject", "comment"]),
  comment: z.string().optional(),
  data: z.record(z.unknown()).optional(),
});

export type StartRunInput = z.infer<typeof startRunSchema>;
export type HumanInputData = z.infer<typeof humanInputSchema>;
