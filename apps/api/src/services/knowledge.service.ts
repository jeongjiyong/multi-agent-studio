/**
 * Knowledge Service — Learns from created roles and workflows,
 * and provides relevant context for new creation tasks.
 *
 * How it works:
 * 1. When a role/workflow is created or updated, extract patterns and store them
 * 2. When creating new roles/workflows, search for similar past examples
 * 3. Inject relevant examples into AI prompts for better generation
 */

import { eq, desc, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { roleDefinitions, workflowDefinitions, agentMemory, projects } from "../db/schema.js";
import { localSimilaritySearch } from "../lib/embeddings.js";

// ─── Learn from Roles ────────────────────────────

export async function learnFromRole(roleId: string) {
  const [role] = await db.select().from(roleDefinitions).where(eq(roleDefinitions.id, roleId)).limit(1);
  if (!role) return;

  const knowledge = [
    `Role: ${role.name}`,
    `Persona: ${role.persona}`,
    `System Prompt: ${role.systemPrompt.slice(0, 500)}`,
    `Model: ${(role.modelConfig as Record<string, unknown>).provider}:${(role.modelConfig as Record<string, unknown>).model}`,
    `Slug: ${role.slug}`,
  ].join("\n");

  // Store as project-scoped knowledge
  await db.insert(agentMemory).values({
    projectId: role.projectId,
    roleId: role.id,
    scope: "global",
    content: knowledge,
    metadata: { type: "role_pattern", roleId: role.id, roleName: role.name, roleSlug: role.slug },
  });
}

// ─── Learn from Workflows ────────────────────────

export async function learnFromWorkflow(workflowId: string) {
  const [wf] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, workflowId)).limit(1);
  if (!wf) return;

  const graph = wf.graph as { nodes: Record<string, unknown>[]; edges: Record<string, unknown>[] };
  const nodeTypes = (graph.nodes || []).map(n => n.type).join(", ");
  const nodeCount = graph.nodes?.length || 0;
  const edgeCount = graph.edges?.length || 0;

  // Resolve role names for agent nodes
  const agentNodes = (graph.nodes || []).filter(n => n.type === "agent" && n.roleId);
  const roleNames: string[] = [];
  for (const node of agentNodes) {
    try {
      const [role] = await db.select({ name: roleDefinitions.name }).from(roleDefinitions).where(eq(roleDefinitions.id, node.roleId as string)).limit(1);
      if (role) roleNames.push(role.name);
    } catch { /* skip */ }
  }

  const knowledge = [
    `Workflow: ${wf.name}`,
    wf.description ? `Description: ${wf.description}` : "",
    `Nodes: ${nodeCount} (${nodeTypes})`,
    `Edges: ${edgeCount}`,
    `Roles used: ${roleNames.join(", ") || "none"}`,
    `Structure: ${describeWorkflowPattern(graph)}`,
  ].filter(Boolean).join("\n");

  await db.insert(agentMemory).values({
    projectId: wf.projectId,
    scope: "global",
    content: knowledge,
    metadata: { type: "workflow_pattern", workflowId: wf.id, workflowName: wf.name, nodeCount, edgeCount, roles: roleNames },
  });
}

function describeWorkflowPattern(graph: { nodes: Record<string, unknown>[]; edges: Record<string, unknown>[] }): string {
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const patterns: string[] = [];

  const hasFanOut = nodes.some(n => n.type === "fan_out");
  const hasCondition = nodes.some(n => n.type === "condition");
  const hasLoop = nodes.some(n => n.type === "loop");
  const hasHumanGate = nodes.some(n => n.type === "human_gate");
  const agentCount = nodes.filter(n => n.type === "agent").length;

  if (hasFanOut) patterns.push("parallel execution");
  if (hasCondition) patterns.push("conditional branching");
  if (hasLoop) patterns.push("iteration/retry loop");
  if (hasHumanGate) patterns.push("human approval gate");
  patterns.push(`${agentCount} agent(s) in sequence/parallel`);

  return patterns.join(", ");
}

// ─── Retrieve Relevant Knowledge ─────────────────

export async function getRelevantRoleKnowledge(projectId: string, query: string, limit = 5) {
  // Get all role knowledge for this project
  const memories = await db.select().from(agentMemory)
    .where(eq(agentMemory.projectId, projectId))
    .orderBy(desc(agentMemory.createdAt))
    .limit(200);

  const roleMemories = memories.filter(m => (m.metadata as Record<string, unknown>)?.type === "role_pattern");

  if (roleMemories.length === 0) {
    // Fallback: directly query roles
    const roles = await db.select().from(roleDefinitions)
      .where(eq(roleDefinitions.projectId, projectId))
      .orderBy(desc(roleDefinitions.createdAt))
      .limit(10);

    return roles.map(r => ({
      name: r.name,
      persona: (r.persona as string).slice(0, 200),
      systemPrompt: (r.systemPrompt as string).slice(0, 200),
      model: `${(r.modelConfig as Record<string, unknown>).provider}:${(r.modelConfig as Record<string, unknown>).model}`,
    }));
  }

  const docs = roleMemories.map(m => ({ id: m.id, content: m.content }));
  const results = localSimilaritySearch(query, docs, limit);
  return results.map(r => {
    const mem = roleMemories.find(m => m.id === r.id);
    return { content: r.content, score: r.score, metadata: mem?.metadata };
  });
}

export async function getRelevantWorkflowKnowledge(projectId: string, query: string, limit = 5) {
  const memories = await db.select().from(agentMemory)
    .where(eq(agentMemory.projectId, projectId))
    .orderBy(desc(agentMemory.createdAt))
    .limit(200);

  const wfMemories = memories.filter(m => (m.metadata as Record<string, unknown>)?.type === "workflow_pattern");

  if (wfMemories.length === 0) {
    const workflows = await db.select().from(workflowDefinitions)
      .where(eq(workflowDefinitions.projectId, projectId))
      .orderBy(desc(workflowDefinitions.createdAt))
      .limit(10);

    return workflows.map(w => ({
      name: w.name,
      description: w.description,
      graph: w.graph,
    }));
  }

  const docs = wfMemories.map(m => ({ id: m.id, content: m.content }));
  const results = localSimilaritySearch(query, docs, limit);
  return results.map(r => {
    const mem = wfMemories.find(m => m.id === r.id);
    return { content: r.content, score: r.score, metadata: mem?.metadata };
  });
}

// ─── Build context for AI prompts ────────────────

export async function buildRoleCreationContext(projectId: string, userRequest: string): Promise<string> {
  const knowledge = await getRelevantRoleKnowledge(projectId, userRequest);
  if (knowledge.length === 0) return "";

  return `\n\nRelevant past roles for reference:\n${knowledge.map((k, i) =>
    `${i + 1}. ${typeof k === "object" && "content" in k ? k.content : JSON.stringify(k)}`
  ).join("\n")}`;
}

export async function buildWorkflowCreationContext(projectId: string, userRequest: string): Promise<string> {
  const knowledge = await getRelevantWorkflowKnowledge(projectId, userRequest);
  if (knowledge.length === 0) return "";

  return `\n\nRelevant past workflows for reference:\n${knowledge.map((k, i) =>
    `${i + 1}. ${typeof k === "object" && "content" in k ? k.content : JSON.stringify(k)}`
  ).join("\n")}`;
}
