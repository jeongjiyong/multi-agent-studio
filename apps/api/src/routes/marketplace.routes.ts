import { Hono } from "hono";
import type { AppEnv } from "../types.js";
import * as marketplace from "../services/marketplace.service.js";

export const marketplaceRoutes = new Hono<AppEnv>();

// Public endpoints — browse marketplace (no auth for browsing)
marketplaceRoutes.get("/marketplace/roles", async (c) => {
  const roles = await marketplace.browsePublishedRoles();
  return c.json({ success: true, data: roles });
});

marketplaceRoutes.get("/marketplace/workflows", async (c) => {
  const workflows = await marketplace.browsePublishedWorkflows();
  return c.json({ success: true, data: workflows });
});

// Publish/unpublish (auth required — handled at app level for /roles/* and /workflows/*)
marketplaceRoutes.post("/roles/:roleId/publish", async (c) => {
  const role = await marketplace.publishRole(c.req.param("roleId"));
  return c.json({ success: true, data: role });
});

marketplaceRoutes.post("/roles/:roleId/unpublish", async (c) => {
  const role = await marketplace.unpublishRole(c.req.param("roleId"));
  return c.json({ success: true, data: role });
});

marketplaceRoutes.post("/workflows/:workflowId/publish", async (c) => {
  const wf = await marketplace.publishWorkflow(c.req.param("workflowId"));
  return c.json({ success: true, data: wf });
});

marketplaceRoutes.post("/workflows/:workflowId/unpublish", async (c) => {
  const wf = await marketplace.unpublishWorkflow(c.req.param("workflowId"));
  return c.json({ success: true, data: wf });
});
