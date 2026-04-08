import { Hono } from "hono";
import { z } from "zod";
import { createRoleSchema, updateRoleSchema } from "@mas/shared";
import type { AppEnv } from "../types.js";
import { authMiddleware } from "../middleware/auth.js";
import * as roleService from "../services/role.service.js";
import * as llmGateway from "../services/llm-gateway.service.js";

export const rolesRoutes = new Hono<AppEnv>();

rolesRoutes.use("/*", authMiddleware);

rolesRoutes.get("/projects/:projectId/roles", async (c) => {
  const roles = await roleService.listRoles(c.req.param("projectId"));
  return c.json({ success: true, data: roles });
});

rolesRoutes.post("/projects/:projectId/roles", async (c) => {
  const auth = c.get("auth");
  const body = createRoleSchema.parse(await c.req.json());
  const role = await roleService.createRole(c.req.param("projectId"), auth.userId, body);
  return c.json({ success: true, data: role }, 201);
});

rolesRoutes.get("/roles/:roleId", async (c) => {
  const role = await roleService.getRole(c.req.param("roleId"));
  return c.json({ success: true, data: role });
});

rolesRoutes.put("/roles/:roleId", async (c) => {
  const body = updateRoleSchema.parse(await c.req.json());
  const role = await roleService.updateRole(c.req.param("roleId"), body);
  return c.json({ success: true, data: role });
});

rolesRoutes.delete("/roles/:roleId", async (c) => {
  await roleService.deleteRole(c.req.param("roleId"));
  return c.json({ success: true, data: { message: "Role deleted" } });
});

rolesRoutes.get("/roles/:roleId/versions", async (c) => {
  const versions = await roleService.getRoleVersions(c.req.param("roleId"));
  return c.json({ success: true, data: versions });
});

rolesRoutes.post("/roles/:roleId/clone", async (c) => {
  const auth = c.get("auth");
  const role = await roleService.cloneRole(c.req.param("roleId"), auth.userId);
  return c.json({ success: true, data: role }, 201);
});

// Sandbox multi-turn chat test
const testRoleSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
  })).min(1),
});

rolesRoutes.post("/roles/:roleId/test", async (c) => {
  const role = await roleService.getRole(c.req.param("roleId"));
  const body = testRoleSchema.parse(await c.req.json());
  const modelConfig = role.modelConfig as { provider: string; model: string; temperature?: number; maxTokens?: number };

  const result = await llmGateway.chat({
    provider: modelConfig.provider as "anthropic" | "openai" | "ollama",
    model: modelConfig.model,
    messages: [
      { role: "system", content: `${role.persona}\n\n${role.systemPrompt}` },
      ...body.messages,
    ],
    temperature: modelConfig.temperature,
    maxTokens: modelConfig.maxTokens,
  });

  return c.json({ success: true, data: result });
});

// Import role from JSON
rolesRoutes.post("/projects/:projectId/roles/import", async (c) => {
  const auth = c.get("auth");
  const body = createRoleSchema.parse(await c.req.json());
  const role = await roleService.createRole(c.req.param("projectId"), auth.userId, body);
  return c.json({ success: true, data: role }, 201);
});
