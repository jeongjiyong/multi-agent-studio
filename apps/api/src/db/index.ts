import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { env } from "../config/index.js";
import * as schema from "./schema.js";

function createDb() {
  if (env.NODE_ENV === "development" && !env.DATABASE_URL.startsWith("postgresql://")) {
    // Use PGlite for local development without PostgreSQL server
    const client = new PGlite(env.DATABASE_URL); // file path or "memory://"
    return drizzlePglite(client, { schema });
  }

  // Use postgres.js for real PostgreSQL
  const client = postgres(env.DATABASE_URL);
  return drizzlePg(client, { schema });
}

export const db = createDb();
export type Database = typeof db;
