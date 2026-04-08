import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./config/index.js";
import { runMigrations } from "./db/migrate.js";
import { seedBuiltinTools } from "./services/tool.service.js";

async function main() {
  await runMigrations();
  await seedBuiltinTools();

  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    console.log(`Multi-Agent Studio API running on http://localhost:${info.port}`);
    console.log(`Environment: ${env.NODE_ENV}`);
    console.log(`Database: ${env.DATABASE_URL.startsWith("memory") ? "PGlite (in-memory)" : "PostgreSQL"}`);
  });
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
