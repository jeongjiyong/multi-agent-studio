import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./config/index.js";
import { runMigrations } from "./db/migrate.js";
import { seedBuiltinTools } from "./services/tool.service.js";
import { seedDefaultAccount } from "./db/seed.js";

async function main() {
  await runMigrations();
  await seedBuiltinTools();
  await seedDefaultAccount();

  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    console.log(`Multi-Agent Studio API running on http://localhost:${info.port}`);
    console.log(`Environment: ${env.NODE_ENV}`);
    const dbType = env.DATABASE_URL.startsWith("memory") ? "PGlite (in-memory)" : env.DATABASE_URL.startsWith("postgresql") ? "PostgreSQL" : `PGlite (file: ${env.DATABASE_URL})`;
    console.log(`Database: ${dbType}`);
  });
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
