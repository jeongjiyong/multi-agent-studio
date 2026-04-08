import { Hono } from "hono";

export const healthRoutes = new Hono();

healthRoutes.get("/health", (c) => {
  return c.json({
    success: true,
    data: {
      status: "ok",
      service: "multi-agent-studio-api",
      timestamp: new Date().toISOString(),
    },
  });
});
