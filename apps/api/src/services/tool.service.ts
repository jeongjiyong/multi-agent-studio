import { eq, desc, isNull, or } from "drizzle-orm";
import { db } from "../db/index.js";
import { toolDefinitions } from "../db/schema.js";
import { HTTPException } from "hono/http-exception";

export async function listAllTools() {
  return db.select().from(toolDefinitions).where(isNull(toolDefinitions.projectId)).orderBy(desc(toolDefinitions.createdAt));
}

export async function listProjectTools(projectId: string) {
  return db.select().from(toolDefinitions).where(
    or(eq(toolDefinitions.projectId, projectId), isNull(toolDefinitions.projectId)),
  ).orderBy(desc(toolDefinitions.createdAt));
}

export async function getTool(toolId: string) {
  const [tool] = await db.select().from(toolDefinitions).where(eq(toolDefinitions.id, toolId)).limit(1);
  if (!tool) throw new HTTPException(404, { message: "Tool not found" });
  return tool;
}

export async function createTool(projectId: string, input: {
  name: string;
  description: string;
  type: "builtin" | "mcp" | "openapi" | "custom_function";
  spec: Record<string, unknown>;
}) {
  const [tool] = await db.insert(toolDefinitions).values({
    projectId,
    name: input.name,
    description: input.description,
    type: input.type,
    spec: input.spec,
  }).returning();
  return tool;
}

export async function updateTool(toolId: string, input: Partial<{
  name: string;
  description: string;
  spec: Record<string, unknown>;
  isEnabled: boolean;
}>) {
  const [tool] = await db.update(toolDefinitions).set(input).where(eq(toolDefinitions.id, toolId)).returning();
  if (!tool) throw new HTTPException(404, { message: "Tool not found" });
  return tool;
}

export async function deleteTool(toolId: string) {
  const [tool] = await db.delete(toolDefinitions).where(eq(toolDefinitions.id, toolId)).returning();
  if (!tool) throw new HTTPException(404, { message: "Tool not found" });
  return tool;
}

// Built-in tools seed
export async function seedBuiltinTools() {
  const existing = await db.select().from(toolDefinitions).where(isNull(toolDefinitions.projectId)).limit(1);
  if (existing.length > 0) return;

  const builtins = [
    { name: "http_request", description: "Make HTTP requests to external APIs", type: "builtin" as const, spec: { method: "GET|POST|PUT|DELETE", url: "string", headers: "object", body: "any" } },
    { name: "web_search", description: "Search the web for information", type: "builtin" as const, spec: { query: "string", maxResults: "number" } },
    { name: "code_execute", description: "Execute code in a sandboxed environment", type: "builtin" as const, spec: { language: "javascript|python", code: "string" } },
    { name: "file_read", description: "Read file contents", type: "builtin" as const, spec: { path: "string" } },
    { name: "file_write", description: "Write content to a file", type: "builtin" as const, spec: { path: "string", content: "string" } },
  ];

  for (const tool of builtins) {
    await db.insert(toolDefinitions).values({
      name: tool.name,
      description: tool.description,
      type: tool.type,
      spec: tool.spec,
    });
  }
}
