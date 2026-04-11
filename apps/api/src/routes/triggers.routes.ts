import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types.js";
import { authMiddleware } from "../middleware/auth.js";
import * as triggerService from "../services/trigger.service.js";

export const triggersRoutes = new Hono<AppEnv>();

// Webhook endpoint — no auth required (uses secret token in URL)
triggersRoutes.post("/webhooks/:workflowId", async (c) => {
  const workflowId = c.req.param("workflowId");
  let payload: Record<string, unknown> = {};
  try { payload = await c.req.json(); } catch { /* empty body ok */ }
  const run = await triggerService.handleWebhook(workflowId, payload);
  return c.json({ success: true, data: { runId: run.id, status: run.status } }, 201);
});

// Schedule management — auth required
triggersRoutes.use("/schedules/*", authMiddleware);

triggersRoutes.get("/schedules", async (c) => {
  const list = triggerService.listSchedules();
  return c.json({ success: true, data: list });
});

const createScheduleSchema = z.object({
  workflowId: z.string().min(1),
  cron: z.string().min(1), // "every 5m", "every 1h", "every 1d"
});

triggersRoutes.post("/schedules", async (c) => {
  const auth = c.get("auth");
  const body = createScheduleSchema.parse(await c.req.json());
  const schedule = triggerService.createSchedule(body.workflowId, auth.userId, body.cron);
  return c.json({ success: true, data: schedule }, 201);
});

triggersRoutes.delete("/schedules/:workflowId", async (c) => {
  triggerService.removeSchedule(c.req.param("workflowId"));
  return c.json({ success: true, data: { message: "Schedule removed" } });
});

triggersRoutes.patch("/schedules/:workflowId", async (c) => {
  const body = z.object({ enabled: z.boolean() }).parse(await c.req.json());
  const result = triggerService.toggleSchedule(c.req.param("workflowId"), body.enabled);
  if (!result) return c.json({ success: false, error: { code: "NOT_FOUND", message: "Schedule not found" } }, 404);
  return c.json({ success: true, data: result });
});
