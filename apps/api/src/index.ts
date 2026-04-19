import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { env } from "./config/index.js";
import { runMigrations } from "./db/migrate.js";
import { seedBuiltinTools } from "./services/tool.service.js";
import { seedDefaultAccount } from "./db/seed.js";
import { seedGameDevTeam } from "./db/seed-game-team.js";

async function main() {
  await runMigrations();
  await seedBuiltinTools();
  await seedDefaultAccount();
  await seedGameDevTeam();

  const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    console.log(`Multi-Agent Studio API running on http://localhost:${info.port}`);
    console.log(`Environment: ${env.NODE_ENV}`);
    const dbType = env.DATABASE_URL.startsWith("memory") ? "PGlite (in-memory)" : env.DATABASE_URL.startsWith("postgresql") ? "PostgreSQL" : `PGlite (file: ${env.DATABASE_URL})`;
    console.log(`Database: ${dbType}`);
  });

  // Graceful shutdown — Ctrl+C로 종료 시 포트 즉시 해제
  const shutdown = () => {
    console.log("\nShutting down...");
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
