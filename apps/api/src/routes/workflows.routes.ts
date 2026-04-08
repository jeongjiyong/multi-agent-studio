import { Hono } from "hono";
import { createWorkflowSchema, updateWorkflowSchema } from "@mas/shared";
import type { AppEnv } from "../types.js";
import { authMiddleware } from "../middleware/auth.js";
import * as workflowService from "../services/workflow.service.js";

export const workflowsRoutes = new Hono<AppEnv>();

workflowsRoutes.use("/*", authMiddleware);

workflowsRoutes.get("/projects/:projectId/workflows", async (c) => {
  const workflows = await workflowService.listWorkflows(c.req.param("projectId"));
  return c.json({ success: true, data: workflows });
});

workflowsRoutes.post("/projects/:projectId/workflows", async (c) => {
  const auth = c.get("auth");
  const body = createWorkflowSchema.parse(await c.req.json());
  const wf = await workflowService.createWorkflow(c.req.param("projectId"), auth.userId, body);
  return c.json({ success: true, data: wf }, 201);
});

workflowsRoutes.get("/workflows/:workflowId", async (c) => {
  const wf = await workflowService.getWorkflow(c.req.param("workflowId"));
  return c.json({ success: true, data: wf });
});

workflowsRoutes.put("/workflows/:workflowId", async (c) => {
  const body = updateWorkflowSchema.parse(await c.req.json());
  const wf = await workflowService.updateWorkflow(c.req.param("workflowId"), body);
  return c.json({ success: true, data: wf });
});

workflowsRoutes.delete("/workflows/:workflowId", async (c) => {
  await workflowService.deleteWorkflow(c.req.param("workflowId"));
  return c.json({ success: true, data: { message: "Workflow deleted" } });
});

workflowsRoutes.post("/workflows/:workflowId/validate", async (c) => {
  const result = await workflowService.validateWorkflow(c.req.param("workflowId"));
  return c.json({ success: true, data: result });
});

workflowsRoutes.post("/workflows/:workflowId/export", async (c) => {
  const result = await workflowService.exportWorkflow(c.req.param("workflowId"));
  return c.json({ success: true, data: result });
});

workflowsRoutes.post("/projects/:projectId/workflows/import", async (c) => {
  const auth = c.get("auth");
  const body = createWorkflowSchema.parse(await c.req.json());
  const wf = await workflowService.createWorkflow(c.req.param("projectId"), auth.userId, body);
  return c.json({ success: true, data: wf }, 201);
});
