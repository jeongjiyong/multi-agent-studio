import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types.js";
import { authMiddleware } from "../middleware/auth.js";
import * as projectService from "../services/project.service.js";

export const projectsRoutes = new Hono<AppEnv>();

projectsRoutes.use("/*", authMiddleware);

// Organizations
projectsRoutes.get("/organizations", async (c) => {
  const auth = c.get("auth");
  const orgs = await projectService.listOrganizations(auth.userId);
  return c.json({ success: true, data: orgs });
});

// Projects
const createProjectSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
});

projectsRoutes.get("/organizations/:orgId/projects", async (c) => {
  const orgId = c.req.param("orgId");
  const result = await projectService.listProjects(orgId);
  return c.json({ success: true, data: result });
});

projectsRoutes.post("/organizations/:orgId/projects", async (c) => {
  const orgId = c.req.param("orgId");
  const body = createProjectSchema.parse(await c.req.json());
  const project = await projectService.createProject(orgId, body);
  return c.json({ success: true, data: project }, 201);
});

projectsRoutes.get("/projects/:projectId", async (c) => {
  const project = await projectService.getProject(c.req.param("projectId"));
  return c.json({ success: true, data: project });
});

projectsRoutes.patch("/projects/:projectId", async (c) => {
  const body = createProjectSchema.partial().parse(await c.req.json());
  const project = await projectService.updateProject(c.req.param("projectId"), body);
  return c.json({ success: true, data: project });
});

projectsRoutes.delete("/projects/:projectId", async (c) => {
  await projectService.deleteProject(c.req.param("projectId"));
  return c.json({ success: true, data: { message: "Project deleted" } });
});
