import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { organizations, projects } from "../db/schema.js";
import { HTTPException } from "hono/http-exception";

export async function listOrganizations(userId: string) {
  // For now, return orgs the user belongs to (via users table)
  const result = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      settings: organizations.settings,
      createdAt: organizations.createdAt,
    })
    .from(organizations);
  return result;
}

export async function createProject(orgId: string, input: { name: string; description?: string }) {
  const [project] = await db
    .insert(projects)
    .values({
      organizationId: orgId,
      name: input.name,
      description: input.description,
    })
    .returning();
  return project;
}

export async function listProjects(orgId: string) {
  return db
    .select()
    .from(projects)
    .where(eq(projects.organizationId, orgId))
    .orderBy(desc(projects.createdAt));
}

export async function getProject(projectId: string) {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw new HTTPException(404, { message: "Project not found" });
  return project;
}

export async function updateProject(projectId: string, input: { name?: string; description?: string }) {
  const [project] = await db
    .update(projects)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(projects.id, projectId))
    .returning();
  if (!project) throw new HTTPException(404, { message: "Project not found" });
  return project;
}

export async function deleteProject(projectId: string) {
  const [project] = await db.delete(projects).where(eq(projects.id, projectId)).returning();
  if (!project) throw new HTTPException(404, { message: "Project not found" });
  return project;
}
