import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types.js";
import * as runEngine from "../services/run-engine.service.js";
import { exportRun } from "../services/run-export.service.js";

export const runsRoutes = new Hono<AppEnv>();

runsRoutes.post("/workflows/:workflowId/runs", async (c) => {
  const auth = c.get("auth");
  const body = z.object({ input: z.record(z.unknown()).default({}) }).parse(await c.req.json());
  const run = await runEngine.startRun(c.req.param("workflowId"), auth.userId, body.input);
  return c.json({ success: true, data: run }, 201);
});

runsRoutes.post("/runs/:runId/resume-from/:nodeId", async (c) => {
  const auth = c.get("auth");
  const body = z.object({ input: z.record(z.unknown()).optional() }).parse(await c.req.json().catch(() => ({})));
  const run = await runEngine.resumeFromNode(
    c.req.param("runId"),
    c.req.param("nodeId"),
    auth.userId,
    body.input,
  );
  return c.json({ success: true, data: run }, 201);
});

runsRoutes.get("/workflows/:workflowId/runs", async (c) => {
  const runs = await runEngine.listRuns(c.req.param("workflowId"));
  return c.json({ success: true, data: runs });
});

runsRoutes.get("/runs/:runId", async (c) => {
  const run = await runEngine.getRun(c.req.param("runId"));
  return c.json({ success: true, data: run });
});

runsRoutes.post("/runs/:runId/cancel", async (c) => {
  const run = await runEngine.cancelRun(c.req.param("runId"));
  return c.json({ success: true, data: run });
});

runsRoutes.patch("/runs/:runId", async (c) => {
  const body = z.object({
    favorite: z.boolean().optional(),
    note: z.string().nullable().optional(),
  }).parse(await c.req.json());
  let run;
  if (body.favorite !== undefined) run = await runEngine.setRunFavorite(c.req.param("runId"), body.favorite);
  if (body.note !== undefined) run = await runEngine.setRunNote(c.req.param("runId"), body.note);
  return c.json({ success: true, data: run });
});

runsRoutes.delete("/runs/:runId", async (c) => {
  const result = await runEngine.deleteRun(c.req.param("runId"));
  return c.json({ success: true, data: result });
});

runsRoutes.post("/runs/:runId/pause", async (c) => {
  const run = await runEngine.pauseRun(c.req.param("runId"));
  return c.json({ success: true, data: run });
});

runsRoutes.post("/runs/:runId/resume", async (c) => {
  const run = await runEngine.resumeRun(c.req.param("runId"));
  return c.json({ success: true, data: run });
});

runsRoutes.get("/runs/:runId/agents", async (c) => {
  const agents = await runEngine.getAgentExecutions(c.req.param("runId"));
  return c.json({ success: true, data: agents });
});

runsRoutes.get("/runs/:runId/messages", async (c) => {
  const messages = await runEngine.getMessages(c.req.param("runId"));
  return c.json({ success: true, data: messages });
});

runsRoutes.post("/runs/:runId/human-input", async (c) => {
  const body = z.object({
    nodeId: z.string().min(1),
    action: z.enum(["approve", "reject", "comment", "submit"]).optional(),
    comment: z.string().optional(),
    data: z.record(z.unknown()).optional(),
  }).parse(await c.req.json());

  // Merge all fields into data for node input
  const inputData = { ...body.data, action: body.action, comment: body.comment };
  const submitted = runEngine.submitHumanInput(c.req.param("runId"), body.nodeId, inputData);
  if (!submitted) {
    return c.json({ success: false, error: { code: "NO_PENDING", message: "No pending input for this node" } }, 404);
  }
  return c.json({ success: true, data: { message: "Input submitted" } });
});

runsRoutes.get("/runs/:runId/pending-inputs", async (c) => {
  const pending = runEngine.getPendingInputs(c.req.param("runId"));
  return c.json({ success: true, data: pending });
});

runsRoutes.post("/runs/:runId/export", async (c) => {
  const body = z.object({
    outputDir: z.string().min(1),
    scaffold: z.boolean().optional(),
    bundle: z.boolean().optional(),
  }).parse(await c.req.json());
  try {
    const result = await exportRun(c.req.param("runId"), body.outputDir, {
      scaffold: body.scaffold,
      bundle: body.bundle,
    });
    return c.json({ success: true, data: result });
  } catch (err) {
    return c.json({ success: false, error: { code: "EXPORT_FAILED", message: String(err) } }, 500);
  }
});
