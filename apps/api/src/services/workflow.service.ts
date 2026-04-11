import { eq, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { workflowDefinitions } from "../db/schema.js";
import { HTTPException } from "hono/http-exception";
import type { CreateWorkflowInput, UpdateWorkflowInput } from "@mas/shared";
import { learnFromWorkflow } from "./knowledge.service.js";

export async function listWorkflows(projectId: string) {
  return db
    .select()
    .from(workflowDefinitions)
    .where(eq(workflowDefinitions.projectId, projectId))
    .orderBy(desc(workflowDefinitions.createdAt));
}

export async function getWorkflow(workflowId: string) {
  const [wf] = await db
    .select()
    .from(workflowDefinitions)
    .where(eq(workflowDefinitions.id, workflowId))
    .limit(1);
  if (!wf) throw new HTTPException(404, { message: "Workflow not found" });
  return wf;
}

export async function createWorkflow(projectId: string, userId: string, input: CreateWorkflowInput) {
  const [wf] = await db
    .insert(workflowDefinitions)
    .values({
      projectId,
      name: input.name,
      description: input.description,
      graph: input.graph,
      variables: input.variables,
      triggerConfig: input.triggerConfig,
      settings: input.settings,
      createdBy: userId,
    })
    .returning();

  learnFromWorkflow(wf.id).catch(() => {});

  return wf;
}

export async function updateWorkflow(workflowId: string, input: UpdateWorkflowInput) {
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) updates.name = input.name;
  if (input.description !== undefined) updates.description = input.description;
  if (input.graph !== undefined) updates.graph = input.graph;
  if (input.variables !== undefined) updates.variables = input.variables;
  if (input.triggerConfig !== undefined) updates.triggerConfig = input.triggerConfig;
  if (input.settings !== undefined) updates.settings = input.settings;

  const [wf] = await db
    .update(workflowDefinitions)
    .set(updates)
    .where(eq(workflowDefinitions.id, workflowId))
    .returning();

  if (!wf) throw new HTTPException(404, { message: "Workflow not found" });
  if (input.graph) learnFromWorkflow(wf.id).catch(() => {});
  return wf;
}

export async function deleteWorkflow(workflowId: string) {
  const [wf] = await db
    .delete(workflowDefinitions)
    .where(eq(workflowDefinitions.id, workflowId))
    .returning();
  if (!wf) throw new HTTPException(404, { message: "Workflow not found" });
  return wf;
}

export async function validateWorkflow(workflowId: string) {
  const wf = await getWorkflow(workflowId);
  const graph = wf.graph as { nodes: { id: string; type: string; roleId?: string }[]; edges: { sourceNodeId: string; targetNodeId: string }[] };
  const errors: string[] = [];
  const warnings: string[] = [];

  const nodes = graph.nodes || [];
  const edges = graph.edges || [];

  // 1. Must have nodes
  if (nodes.length === 0) {
    errors.push("Workflow must have at least one node");
    return { valid: false, errors, warnings };
  }

  // 2. Check for start/end nodes
  const hasStart = nodes.some(n => n.type === "start");
  const hasEnd = nodes.some(n => n.type === "end");
  if (!hasStart) warnings.push("Workflow has no start node");
  if (!hasEnd) warnings.push("Workflow has no end node");

  // 3. Check agent nodes have roles
  for (const node of nodes) {
    if (node.type === "agent" && !node.roleId) {
      errors.push(`Agent node "${node.id}" has no role assigned`);
    }
  }

  // 4. Check edge references valid nodes
  const nodeIds = new Set(nodes.map(n => n.id));
  for (const edge of edges) {
    if (!nodeIds.has(edge.sourceNodeId)) errors.push(`Edge references non-existent source node: ${edge.sourceNodeId}`);
    if (!nodeIds.has(edge.targetNodeId)) errors.push(`Edge references non-existent target node: ${edge.targetNodeId}`);
  }

  // 5. Cycle detection (DFS)
  const adjList = new Map<string, string[]>();
  for (const n of nodes) adjList.set(n.id, []);
  for (const e of edges) adjList.get(e.sourceNodeId)?.push(e.targetNodeId);

  const visited = new Set<string>();
  const inStack = new Set<string>();
  let hasCycle = false;

  function dfs(id: string) {
    if (hasCycle) return;
    visited.add(id);
    inStack.add(id);
    for (const next of adjList.get(id) || []) {
      if (inStack.has(next)) { hasCycle = true; return; }
      if (!visited.has(next)) dfs(next);
    }
    inStack.delete(id);
  }

  for (const n of nodes) { if (!visited.has(n.id)) dfs(n.id); }
  if (hasCycle) errors.push("Workflow contains a cycle");

  // 6. Check for disconnected nodes
  const connected = new Set<string>();
  const allEdgeNodes = new Set<string>();
  for (const e of edges) { allEdgeNodes.add(e.sourceNodeId); allEdgeNodes.add(e.targetNodeId); }
  for (const n of nodes) {
    if (!allEdgeNodes.has(n.id) && n.type !== "start" && n.type !== "end" && nodes.length > 1) {
      warnings.push(`Node "${n.id}" is disconnected`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export async function exportWorkflow(workflowId: string) {
  const wf = await getWorkflow(workflowId);
  return {
    name: wf.name,
    description: wf.description,
    graph: wf.graph,
    variables: wf.variables,
    settings: wf.settings,
    exportedAt: new Date().toISOString(),
  };
}
