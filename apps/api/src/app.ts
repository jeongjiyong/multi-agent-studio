import { Hono } from "hono";
import { logger } from "hono/logger";
import { corsMiddleware } from "./middleware/cors.js";
import { errorHandler } from "./middleware/error-handler.js";
import { healthRoutes } from "./routes/health.routes.js";
import { authRoutes } from "./routes/auth.routes.js";
import { projectsRoutes } from "./routes/projects.routes.js";
import { rolesRoutes } from "./routes/roles.routes.js";
import { workflowsRoutes } from "./routes/workflows.routes.js";
import { runsRoutes } from "./routes/runs.routes.js";
import { toolsRoutes } from "./routes/tools.routes.js";
import { wsRoutes } from "./routes/ws.routes.js";

const app = new Hono();

// Global middleware
app.use("*", logger());
app.use("*", corsMiddleware);
app.onError(errorHandler);

// Routes
app.route("/", healthRoutes);
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1", projectsRoutes);
app.route("/api/v1", rolesRoutes);
app.route("/api/v1", workflowsRoutes);
app.route("/api/v1", runsRoutes);
app.route("/api/v1", toolsRoutes);
app.route("/api/v1", wsRoutes);

export { app };
