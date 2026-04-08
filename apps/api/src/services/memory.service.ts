import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { agentMemory } from "../db/schema.js";

type MemoryScope = "global" | "role" | "run";

export async function storeMemory(params: {
  projectId: string;
  roleId?: string;
  scope: MemoryScope;
  runId?: string;
  content: string;
  metadata?: Record<string, unknown>;
}) {
  const [mem] = await db.insert(agentMemory).values({
    projectId: params.projectId,
    roleId: params.roleId,
    scope: params.scope,
    runId: params.runId,
    content: params.content,
    metadata: params.metadata || {},
  }).returning();
  return mem;
}

export async function getGlobalMemory(projectId: string, limit = 50) {
  return db.select().from(agentMemory)
    .where(and(eq(agentMemory.projectId, projectId), eq(agentMemory.scope, "global")))
    .orderBy(desc(agentMemory.createdAt))
    .limit(limit);
}

export async function getRoleMemory(roleId: string, limit = 50) {
  return db.select().from(agentMemory)
    .where(and(eq(agentMemory.roleId, roleId), eq(agentMemory.scope, "role")))
    .orderBy(desc(agentMemory.createdAt))
    .limit(limit);
}

export async function getRunMemory(runId: string) {
  return db.select().from(agentMemory)
    .where(and(eq(agentMemory.runId, runId), eq(agentMemory.scope, "run")))
    .orderBy(desc(agentMemory.createdAt));
}

export async function searchMemory(projectId: string, query: string, limit = 10) {
  // Basic text search (will be replaced with vector similarity when pgvector is enabled)
  return db.select().from(agentMemory)
    .where(and(
      eq(agentMemory.projectId, projectId),
      sql`${agentMemory.content} ILIKE ${'%' + query + '%'}`,
    ))
    .orderBy(desc(agentMemory.createdAt))
    .limit(limit);
}

export async function deleteMemory(memoryId: string) {
  return db.delete(agentMemory).where(eq(agentMemory.id, memoryId));
}
