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
import { triggersRoutes } from "./routes/triggers.routes.js";
import { marketplaceRoutes } from "./routes/marketplace.routes.js";
import { workflowChatRoutes } from "./routes/workflow-chat.routes.js";
import { knowledgeRoutes } from "./routes/knowledge.routes.js";
import { progressRoutes } from "./routes/progress.routes.js";

const app = new Hono();

// Global middleware
app.use("*", logger());
app.use("*", corsMiddleware);
app.onError(errorHandler);

// Public routes (no auth)
app.route("/", healthRoutes);
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1", triggersRoutes);   // webhooks are public, schedules have own auth
app.route("/api/v1", wsRoutes);         // SSE events
app.route("/api/v1", marketplaceRoutes); // marketplace browse is public

// Protected routes (auth middleware applied at app level)
import { authMiddleware } from "./middleware/auth.js";
app.use("/api/v1/organizations/*", authMiddleware);
app.use("/api/v1/projects/*", authMiddleware);
app.use("/api/v1/roles/*", authMiddleware);
app.use("/api/v1/workflow-chat", authMiddleware);
app.use("/api/v1/workflows/*", authMiddleware);
app.use("/api/v1/runs/*", authMiddleware);
app.use("/api/v1/tools/*", authMiddleware);

app.route("/api/v1", workflowChatRoutes);
app.route("/api/v1", knowledgeRoutes);
app.route("/api/v1", progressRoutes);
app.route("/api/v1", projectsRoutes);
app.route("/api/v1", rolesRoutes);
app.route("/api/v1", workflowsRoutes);
app.route("/api/v1", runsRoutes);
app.route("/api/v1", toolsRoutes);

export { app };
