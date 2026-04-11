import { eq, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { roleDefinitions, workflowDefinitions } from "../db/schema.js";

// ─── Publish/Unpublish ───────────────────────────

export async function publishRole(roleId: string) {
  const [role] = await db.update(roleDefinitions)
    .set({ isPublished: true, updatedAt: new Date() })
    .where(eq(roleDefinitions.id, roleId))
    .returning();
  return role;
}

export async function unpublishRole(roleId: string) {
  const [role] = await db.update(roleDefinitions)
    .set({ isPublished: false, updatedAt: new Date() })
    .where(eq(roleDefinitions.id, roleId))
    .returning();
  return role;
}

export async function publishWorkflow(workflowId: string) {
  const [wf] = await db.update(workflowDefinitions)
    .set({ isPublished: true, updatedAt: new Date() })
    .where(eq(workflowDefinitions.id, workflowId))
    .returning();
  return wf;
}

export async function unpublishWorkflow(workflowId: string) {
  const [wf] = await db.update(workflowDefinitions)
    .set({ isPublished: false, updatedAt: new Date() })
    .where(eq(workflowDefinitions.id, workflowId))
    .returning();
  return wf;
}

// ─── Browse marketplace ──────────────────────────

export async function browsePublishedRoles(limit = 50) {
  return db.select({
    id: roleDefinitions.id,
    name: roleDefinitions.name,
    persona: roleDefinitions.persona,
    slug: roleDefinitions.slug,
    modelConfig: roleDefinitions.modelConfig,
    createdAt: roleDefinitions.createdAt,
  })
  .from(roleDefinitions)
  .where(eq(roleDefinitions.isPublished, true))
  .orderBy(desc(roleDefinitions.createdAt))
  .limit(limit);
}

export async function browsePublishedWorkflows(limit = 50) {
  return db.select({
    id: workflowDefinitions.id,
    name: workflowDefinitions.name,
    description: workflowDefinitions.description,
    version: workflowDefinitions.version,
    createdAt: workflowDefinitions.createdAt,
  })
  .from(workflowDefinitions)
  .where(eq(workflowDefinitions.isPublished, true))
  .orderBy(desc(workflowDefinitions.createdAt))
  .limit(limit);
}
