import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { roleDefinitions } from "../db/schema.js";
import { HTTPException } from "hono/http-exception";
import type { CreateRoleInput, UpdateRoleInput } from "@mas/shared";
import { learnFromRole } from "./knowledge.service.js";

export async function listRoles(projectId: string) {
  return db
    .select()
    .from(roleDefinitions)
    .where(eq(roleDefinitions.projectId, projectId))
    .orderBy(desc(roleDefinitions.createdAt));
}

export async function getRole(roleId: string) {
  const [role] = await db.select().from(roleDefinitions).where(eq(roleDefinitions.id, roleId)).limit(1);
  if (!role) throw new HTTPException(404, { message: "Role not found" });
  return role;
}

export async function createRole(projectId: string, userId: string, input: CreateRoleInput) {
  const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const [role] = await db
    .insert(roleDefinitions)
    .values({
      projectId,
      name: input.name,
      slug,
      persona: input.persona,
      systemPrompt: input.systemPrompt,
      modelConfig: input.modelConfig,
      toolPermissions: input.toolPermissions,
      behaviorRules: input.behaviorRules,
      outputSchema: input.outputSchema,
      inputSchema: input.inputSchema,
      memoryConfig: input.memoryConfig,
      metadata: input.metadata,
      createdBy: userId,
    })
    .returning();

  // Learn from this role for future recommendations
  learnFromRole(role.id).catch(() => {});

  return role;
}

export async function updateRole(roleId: string, input: UpdateRoleInput) {
  // Increment version on update
  const existing = await getRole(roleId);
  const updates: Record<string, unknown> = { updatedAt: new Date(), version: existing.version + 1 };
  if (input.name !== undefined) updates.name = input.name;
  if (input.persona !== undefined) updates.persona = input.persona;
  if (input.systemPrompt !== undefined) updates.systemPrompt = input.systemPrompt;
  if (input.modelConfig !== undefined) updates.modelConfig = input.modelConfig;
  if (input.toolPermissions !== undefined) updates.toolPermissions = input.toolPermissions;
  if (input.behaviorRules !== undefined) updates.behaviorRules = input.behaviorRules;
  if (input.outputSchema !== undefined) updates.outputSchema = input.outputSchema;
  if (input.inputSchema !== undefined) updates.inputSchema = input.inputSchema;
  if (input.memoryConfig !== undefined) updates.memoryConfig = input.memoryConfig;
  if (input.metadata !== undefined) updates.metadata = input.metadata;

  const [role] = await db
    .update(roleDefinitions)
    .set(updates)
    .where(eq(roleDefinitions.id, roleId))
    .returning();

  if (!role) throw new HTTPException(404, { message: "Role not found" });
  return role;
}

export async function getRoleVersions(roleId: string) {
  const role = await getRole(roleId);
  // Since we're updating in place (not creating new records per version for MVP),
  // return the current version history as a single entry
  return [{ version: role.version, updatedAt: role.updatedAt, name: role.name }];
}

export async function deleteRole(roleId: string) {
  const [role] = await db.delete(roleDefinitions).where(eq(roleDefinitions.id, roleId)).returning();
  if (!role) throw new HTTPException(404, { message: "Role not found" });
  return role;
}

export async function cloneRole(roleId: string, userId: string) {
  const original = await getRole(roleId);
  const [cloned] = await db
    .insert(roleDefinitions)
    .values({
      projectId: original.projectId,
      name: `${original.name} (Copy)`,
      slug: `${original.slug}-copy-${Date.now()}`,
      persona: original.persona,
      systemPrompt: original.systemPrompt,
      modelConfig: original.modelConfig,
      toolPermissions: original.toolPermissions,
      behaviorRules: original.behaviorRules,
      outputSchema: original.outputSchema,
      inputSchema: original.inputSchema,
      memoryConfig: original.memoryConfig,
      metadata: original.metadata,
      createdBy: userId,
    })
    .returning();

  return cloned;
}
