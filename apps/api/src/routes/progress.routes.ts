import { Hono } from "hono";
import type { AppEnv } from "../types.js";
import { queryProgress, progressStats } from "../services/progress.service.js";

export const progressRoutes = new Hono<AppEnv>();

// Semantic search across progress notes for this project
progressRoutes.get("/projects/:projectId/progress/query", async (c) => {
  const q = c.req.query("q") || "";
  const k = Math.min(parseInt(c.req.query("k") || "5", 10) || 5, 50);
  if (!q) return c.json({ success: false, error: "missing 'q' query parameter" }, 400);
  const hits = await queryProgress(c.req.param("projectId"), q, k);
  return c.json({ success: true, data: hits });
});

// Stats: how many notes are indexed and under which embedding model
progressRoutes.get("/projects/:projectId/progress/stats", async (c) => {
  const stats = await progressStats(c.req.param("projectId"));
  return c.json({ success: true, data: stats });
});
