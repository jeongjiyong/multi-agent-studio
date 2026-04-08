import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types.js";
import { authMiddleware } from "../middleware/auth.js";
import * as toolService from "../services/tool.service.js";

export const toolsRoutes = new Hono<AppEnv>();

toolsRoutes.use("/*", authMiddleware);

toolsRoutes.get("/tools", async (c) => {
  const tools = await toolService.listAllTools();
  return c.json({ success: true, data: tools });
});

toolsRoutes.get("/projects/:projectId/tools", async (c) => {
  const tools = await toolService.listProjectTools(c.req.param("projectId"));
  return c.json({ success: true, data: tools });
});

const createToolSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  type: z.enum(["builtin", "mcp", "openapi", "custom_function"]),
  spec: z.record(z.unknown()),
});

toolsRoutes.post("/projects/:projectId/tools", async (c) => {
  const body = createToolSchema.parse(await c.req.json());
  const tool = await toolService.createTool(c.req.param("projectId"), body);
  return c.json({ success: true, data: tool }, 201);
});

toolsRoutes.get("/tools/:toolId", async (c) => {
  const tool = await toolService.getTool(c.req.param("toolId"));
  return c.json({ success: true, data: tool });
});

toolsRoutes.put("/tools/:toolId", async (c) => {
  const body = createToolSchema.partial().parse(await c.req.json());
  const tool = await toolService.updateTool(c.req.param("toolId"), body);
  return c.json({ success: true, data: tool });
});

toolsRoutes.delete("/tools/:toolId", async (c) => {
  await toolService.deleteTool(c.req.param("toolId"));
  return c.json({ success: true, data: { message: "Tool deleted" } });
});
