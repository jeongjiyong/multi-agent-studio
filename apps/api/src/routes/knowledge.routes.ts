import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types.js";
import * as knowledge from "../services/knowledge.service.js";

export const knowledgeRoutes = new Hono<AppEnv>();

// Get learned role patterns
knowledgeRoutes.get("/projects/:projectId/knowledge/roles", async (c) => {
  const query = c.req.query("q") || "";
  const results = await knowledge.getRelevantRoleKnowledge(c.req.param("projectId"), query);
  return c.json({ success: true, data: results });
});

// Get learned workflow patterns
knowledgeRoutes.get("/projects/:projectId/knowledge/workflows", async (c) => {
  const query = c.req.query("q") || "";
  const results = await knowledge.getRelevantWorkflowKnowledge(c.req.param("projectId"), query);
  return c.json({ success: true, data: results });
});

// Manually trigger learning for existing data
knowledgeRoutes.post("/projects/:projectId/knowledge/learn", async (c) => {
  const projectId = c.req.param("projectId");

  // Learn from all roles
  const { getRelevantRoleKnowledge } = knowledge;
  const roleResults = await knowledge.getRelevantRoleKnowledge(projectId, "");

  // Learn from all workflows
  const wfResults = await knowledge.getRelevantWorkflowKnowledge(projectId, "");

  return c.json({
    success: true,
    data: {
      message: "Knowledge base refreshed",
      rolesLearned: roleResults.length,
      workflowsLearned: wfResults.length,
    },
  });
});
