import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { mkdirSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { env } from "../config/index.js";
import * as schema from "./schema.js";

function createDb() {
  if (env.NODE_ENV === "development" && !env.DATABASE_URL.startsWith("postgresql://")) {
    let dbPath = env.DATABASE_URL;

    // For file-based PGlite, ensure directory exists
    if (dbPath !== "memory://" && !dbPath.startsWith("memory")) {
      const absPath = resolve(dbPath);
      if (!existsSync(absPath)) {
        mkdirSync(absPath, { recursive: true });
      }
      dbPath = absPath;
    }

    const client = new PGlite(dbPath);
    return drizzlePglite(client, { schema });
  }

  // Use postgres.js for real PostgreSQL
  const client = postgres(env.DATABASE_URL);
  return drizzlePg(client, { schema });
}

export const db = createDb();
export type Database = typeof db;
