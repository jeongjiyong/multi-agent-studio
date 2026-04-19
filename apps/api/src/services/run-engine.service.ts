import { eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { workflowDefinitions, workflowRuns, agentExecutions, agentMessages } from "../db/schema.js";
import { HTTPException } from "hono/http-exception";
import * as llmGateway from "./llm-gateway.service.js";
import * as roleService from "./role.service.js";
import * as toolExecutor from "./tool-executor.service.js";

// ─── Types ───────────────────────────────────────

interface GraphNode {
  id: string;
  type: string;
  roleId?: string;
  config: Record<string, unknown>;
  label: string;
  position: { x: number; y: number };
}

interface GraphEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  condition?: { expression: string; operator: string; value: unknown };
  priority: number;
}

interface Graph { nodes: GraphNode[]; edges: GraphEdge[]; }

interface RunContext {
  runId: string;
  input: Record<string, unknown>;
  results: Record<string, unknown>;
  status: string;
}

// Event emitter for WebSocket broadcasts
type RunEventListener = (event: RunEvent) => void;
export interface RunEvent {
  type: string;
  runId: string;
  data: Record<string, unknown>;
}

const listeners: Map<string, RunEventListener[]> = new Map();

export function onRunEvent(runId: string, listener: RunEventListener) {
  const arr = listeners.get(runId) || [];
  arr.push(listener);
  listeners.set(runId, arr);
  return () => { const a = listeners.get(runId); if (a) listeners.set(runId, a.filter(l => l !== listener)); };
}

function emit(runId: string, event: RunEvent) {
  const arr = listeners.get(runId);
  if (arr) arr.forEach(l => l(event));
}

// ─── Pending human inputs ────────────────────────

const pendingHumanInputs: Map<string, { nodeId: string; resolve: (data: Record<string, unknown>) => void }> = new Map();

export function submitHumanInput(runId: string, nodeId: string, data: Record<string, unknown>) {
  const key = `${runId}:${nodeId}`;
  const pending = pendingHumanInputs.get(key);
  if (pending) {
    pending.resolve(data);
    pendingHumanInputs.delete(key);
    return true;
  }
  return false;
}

export function getPendingInputs(runId: string) {
  const pending: { nodeId: string }[] = [];
  for (const [key, val] of pendingHumanInputs.entries()) {
    if (key.startsWith(`${runId}:`)) {
      pending.push({ nodeId: val.nodeId });
    }
  }
  return pending;
}

function waitForHumanInput(runId: string, nodeId: string): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    pendingHumanInputs.set(`${runId}:${nodeId}`, { nodeId, resolve });
    // Timeout after 24 hours
    setTimeout(() => {
      const key = `${runId}:${nodeId}`;
      if (pendingHumanInputs.has(key)) {
        pendingHumanInputs.delete(key);
        resolve({ action: "timeout", message: "Human input timed out" });
      }
    }, 86400000);
  });
}

// ─── Public API ──────────────────────────────────

/**
 * Create a new run that reuses all outputs from an earlier run for nodes that
 * are "upstream" of `fromNodeId`, and re-executes the rest. Intended for
 * dialing in a specific step (e.g. rerun `gameplay-prog` after fixing its
 * inputs) without paying for the whole pipeline again.
 */
export async function resumeFromNode(
  parentRunId: string,
  fromNodeId: string,
  userId: string,
  inputOverride?: Record<string, unknown>,
) {
  const [parent] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, parentRunId)).limit(1);
  if (!parent) throw new HTTPException(404, { message: "Parent run not found" });

  const [wf] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, parent.workflowId)).limit(1);
  if (!wf) throw new HTTPException(404, { message: "Workflow not found" });

  const graph = wf.graph as Graph;
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  if (!nodeMap.has(fromNodeId)) throw new HTTPException(400, { message: `Node "${fromNodeId}" not in workflow graph` });

  // Find every node that is a (transitive) ancestor of fromNodeId — those outputs can be reused.
  const inEdges = new Map<string, string[]>();
  for (const n of nodes) inEdges.set(n.id, []);
  for (const e of edges) inEdges.get(e.targetNodeId)?.push(e.sourceNodeId);

  const ancestors = new Set<string>();
  const stack = [...(inEdges.get(fromNodeId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (ancestors.has(id)) continue;
    ancestors.add(id);
    for (const p of inEdges.get(id) ?? []) stack.push(p);
  }

  // Pull parent's agent executions and build seedResults for those ancestors
  const parentAgents = await db
    .select()
    .from(agentExecutions)
    .where(eq(agentExecutions.runId, parentRunId));

  const seedResults: Record<string, unknown> = {};
  for (const a of parentAgents) {
    if (!ancestors.has(a.nodeId)) continue;
    if (a.status !== "completed" || a.output === null) continue;
    // executeAgentNode returns { content, usage, cost } — match that shape if available
    const out = a.output as Record<string, unknown>;
    seedResults[a.nodeId] = typeof out.content === "string"
      ? { content: out.content, usage: null, cost: null }
      : out;
  }

  // Non-agent ancestor nodes (start, fan_out, etc.) get a marker so fan-in checks pass.
  for (const nodeId of ancestors) {
    if (nodeId in seedResults) continue;
    const node = nodeMap.get(nodeId);
    if (!node) continue;
    if (node.type === "start") seedResults[nodeId] = inputOverride ?? parent.input;
    else seedResults[nodeId] = { resumed: true, nodeId };
  }

  const input = { ...(parent.input as Record<string, unknown>), ...(inputOverride ?? {}) };

  const [run] = await db.insert(workflowRuns).values({
    workflowId: wf.id,
    workflowVersion: wf.version,
    status: "running",
    input,
    context: {},
    startedAt: new Date(),
    triggeredBy: userId,
    parentRunId,
    resumedFromNode: fromNodeId,
  }).returning();

  emit(run.id, { type: "run.started", runId: run.id, data: { workflowId: wf.id, input, parentRunId, resumedFromNode: fromNodeId } });

  executeWorkflow(run.id, graph, input, { seedResults, startFromNodeId: fromNodeId }).catch(async (err) => {
    console.error(`Resume run ${run.id} failed:`, err);
    await db.update(workflowRuns).set({ status: "failed", error: { message: String(err) }, completedAt: new Date() }).where(eq(workflowRuns.id, run.id));
    emit(run.id, { type: "run.failed", runId: run.id, data: { error: String(err) } });
  });

  return run;
}

export async function startRun(workflowId: string, userId: string, input: Record<string, unknown>) {
  const [wf] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, workflowId)).limit(1);
  if (!wf) throw new HTTPException(404, { message: "Workflow not found" });

  const [run] = await db.insert(workflowRuns).values({
    workflowId: wf.id, workflowVersion: wf.version, status: "running",
    input, context: {}, startedAt: new Date(), triggeredBy: userId,
  }).returning();

  emit(run.id, { type: "run.started", runId: run.id, data: { workflowId, input } });

  // Execute async
  executeWorkflow(run.id, wf.graph as Graph, input).catch(async (err) => {
    console.error(`Run ${run.id} failed:`, err);
    await db.update(workflowRuns).set({ status: "failed", error: { message: String(err) }, completedAt: new Date() }).where(eq(workflowRuns.id, run.id));
    emit(run.id, { type: "run.failed", runId: run.id, data: { error: String(err) } });
  });

  return run;
}

export async function getRun(runId: string) {
  const [run] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  if (!run) throw new HTTPException(404, { message: "Run not found" });
  return run;
}

export async function listRuns(workflowId: string) {
  const runs = await db.select().from(workflowRuns).where(eq(workflowRuns.workflowId, workflowId));

  const completedIds = runs.filter(r => r.status === "completed").map(r => r.id);
  if (completedIds.length === 0) return runs;

  // Fetch only the agents we need (director-review + qa) for all runs in one shot
  const agents = await db
    .select()
    .from(agentExecutions)
    .where(inArray(agentExecutions.runId, completedIds));

  const byRun = new Map<string, { director?: string; qa?: string }>();
  for (const a of agents) {
    const slot = byRun.get(a.runId) ?? {};
    const content = (a.output as { content?: string } | null)?.content ?? "";
    if (!content) continue;
    if (a.nodeId === "director-review") slot.director = content;
    else if (a.nodeId === "qa") slot.qa = content;
    byRun.set(a.runId, slot);
  }

  return runs.map(r => {
    const slot = byRun.get(r.id);
    const verdicts = slot ? parseVerdicts(slot) : undefined;
    return verdicts ? { ...r, verdicts } : r;
  });
}

export interface RunVerdicts {
  director?: "APPROVE" | "REQUEST_CHANGES";
  qa?: "SHIP" | "FIX-FIRST";
  blockerCount?: number;
}

function parseVerdicts(slot: { director?: string; qa?: string }): RunVerdicts | undefined {
  const out: RunVerdicts = {};
  if (slot.director) {
    // Match forms like `**Verdict**: APPROVE`, `### **Verdict: REQUEST_CHANGES**`, `Verdict: APPROVE`
    const m = slot.director.match(/verdict[\s:*]+(APPROVE|REQUEST_CHANGES)\b/i);
    if (m) out.director = m[1].toUpperCase() as RunVerdicts["director"];
  }
  if (slot.qa) {
    const m = slot.qa.match(/verdict[\s:*]+(SHIP|FIX-FIRST)\b/i);
    if (m) out.qa = m[1].toUpperCase() as RunVerdicts["qa"];
    const blockers = slot.qa.match(/\bBLOCKER\b/gi);
    if (blockers) out.blockerCount = blockers.length;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export async function getAgentExecutions(runId: string) {
  return db.select().from(agentExecutions).where(eq(agentExecutions.runId, runId));
}

export async function getMessages(runId: string) {
  return db.select().from(agentMessages).where(eq(agentMessages.runId, runId));
}

export async function cancelRun(runId: string) {
  const [run] = await db.update(workflowRuns).set({ status: "cancelled", completedAt: new Date() }).where(eq(workflowRuns.id, runId)).returning();
  if (!run) throw new HTTPException(404, { message: "Run not found" });
  emit(runId, { type: "run.cancelled", runId, data: {} });
  return run;
}

export async function setRunFavorite(runId: string, favorite: boolean) {
  const [row] = await db.update(workflowRuns).set({ favorite }).where(eq(workflowRuns.id, runId)).returning();
  if (!row) throw new HTTPException(404, { message: "Run not found" });
  return row;
}

export async function setRunNote(runId: string, note: string | null) {
  const [row] = await db.update(workflowRuns).set({ note }).where(eq(workflowRuns.id, runId)).returning();
  if (!row) throw new HTTPException(404, { message: "Run not found" });
  return row;
}

export async function deleteRun(runId: string) {
  const [run] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  if (!run) throw new HTTPException(404, { message: "Run not found" });
  if (run.status === "running" || run.status === "paused") {
    throw new HTTPException(409, { message: `Cannot delete a ${run.status} run; cancel it first.` });
  }
  // Delete dependents first — FK references are RESTRICT by default.
  await db.delete(agentMessages).where(eq(agentMessages.runId, runId));
  await db.delete(agentExecutions).where(eq(agentExecutions.runId, runId));
  await db.delete(workflowRuns).where(eq(workflowRuns.id, runId));
  return { id: runId };
}

export async function pauseRun(runId: string) {
  const [run] = await db.update(workflowRuns).set({ status: "paused" }).where(eq(workflowRuns.id, runId)).returning();
  if (!run) throw new HTTPException(404, { message: "Run not found" });
  emit(runId, { type: "run.paused", runId, data: {} });
  return run;
}

export async function resumeRun(runId: string) {
  const [run] = await db.update(workflowRuns).set({ status: "running" }).where(eq(workflowRuns.id, runId)).returning();
  if (!run) throw new HTTPException(404, { message: "Run not found" });
  emit(runId, { type: "run.resumed", runId, data: {} });
  return run;
}

// ─── Execution Engine ────────────────────────────

interface ResumeState {
  seedResults: Record<string, unknown>; // node outputs already known (pre-populated)
  startFromNodeId: string;              // first node to (re-)execute
}

async function executeWorkflow(
  runId: string,
  graph: Graph,
  input: Record<string, unknown>,
  resume?: ResumeState,
) {
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];

  if (nodes.length === 0) {
    await completeRun(runId, { message: "Empty workflow" });
    return;
  }

  const ctx: RunContext = {
    runId,
    input,
    results: { _input: input, ...(resume?.seedResults ?? {}) },
    status: "running",
  };

  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const outEdges = new Map<string, GraphEdge[]>();
  const inDegree = new Map<string, number>();

  for (const n of nodes) { outEdges.set(n.id, []); inDegree.set(n.id, 0); }
  for (const e of edges) {
    outEdges.get(e.sourceNodeId)?.push(e);
    inDegree.set(e.targetNodeId, (inDegree.get(e.targetNodeId) || 0) + 1);
  }

  // Ready queue: either "resume at node X" or "start from in-degree-0 nodes"
  const readyQueue: string[] = [];
  if (resume) {
    readyQueue.push(resume.startFromNodeId);
  } else {
    for (const [id, deg] of inDegree) { if (deg === 0) readyQueue.push(id); }
    if (readyQueue.length === 0) readyQueue.push(nodes[0].id);
  }

  // Seed `completed` with every node whose output is already in ctx.results.
  // This lets fan-in checks "see" prior executions when we resume.
  const completed = new Set<string>();
  if (resume) {
    for (const nodeId of Object.keys(resume.seedResults)) {
      if (nodeMap.has(nodeId)) completed.add(nodeId);
    }
  }
  const running = new Set<string>();

  while (readyQueue.length > 0 || running.size > 0) {
    // Check if run was cancelled
    const [currentRun] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
    if (currentRun?.status === "cancelled") return;

    // Execute all ready nodes (parallel)
    const batch = readyQueue.splice(0);
    const promises: Promise<void>[] = [];

    for (const nodeId of batch) {
      const node = nodeMap.get(nodeId);
      if (!node) continue;
      running.add(nodeId);

      promises.push((async () => {
        const result = await executeNode(ctx, node);
        ctx.results[nodeId] = result;
        running.delete(nodeId);
        completed.add(nodeId);

        emit(runId, { type: "node.completed", runId, data: { nodeId, type: node.type, result } });

        // Evaluate outgoing edges
        const outs = outEdges.get(nodeId) || [];
        outs.sort((a, b) => a.priority - b.priority);

        for (const edge of outs) {
          // Condition check
          if (edge.condition) {
            if (!evaluateCondition(edge.condition, result)) continue;
          }

          const target = nodeMap.get(edge.targetNodeId);
          if (!target) continue;

          // Fan-In: wait for all incoming edges
          if (target.type === "fan_in") {
            const allIncoming = edges.filter(e => e.targetNodeId === target.id);
            const allDone = allIncoming.every(e => completed.has(e.sourceNodeId));
            if (!allDone) continue;
          }

          if (!completed.has(edge.targetNodeId) && !running.has(edge.targetNodeId) && !readyQueue.includes(edge.targetNodeId)) {
            readyQueue.push(edge.targetNodeId);
          }
        }
      })());
    }

    if (promises.length > 0) {
      await Promise.all(promises);
    } else if (running.size > 0) {
      await new Promise(r => setTimeout(r, 100));
    }
  }

  await completeRun(runId, ctx.results);
}

async function executeNode(ctx: RunContext, node: GraphNode): Promise<unknown> {
  // Check if node requires user input before execution
  if (node.config.requireInput) {
    const inputFields = (node.config.inputFields as { name: string; label: string; type?: string; placeholder?: string }[]) || [{ name: "input", label: "Input", type: "text" }];

    emit(ctx.runId, {
      type: "node.input_required", runId: ctx.runId,
      data: {
        nodeId: node.id,
        nodeType: node.type,
        label: node.label,
        fields: inputFields,
        prompt: (node.config.inputPrompt as string) || `Input required for "${node.label}"`,
      },
    });

    await db.update(workflowRuns).set({ status: "paused" }).where(eq(workflowRuns.id, ctx.runId));

    const userInput = await waitForHumanInput(ctx.runId, node.id);

    await db.update(workflowRuns).set({ status: "running" }).where(eq(workflowRuns.id, ctx.runId));
    emit(ctx.runId, { type: "node.input_received", runId: ctx.runId, data: { nodeId: node.id, input: userInput } });

    // Merge user input into context
    ctx.results[`${node.id}_userInput`] = userInput;
  }

  switch (node.type) {
    case "start":
      return ctx.input;

    case "end":
      return collectEndInput(ctx, node);

    case "agent":
      return executeAgentNode(ctx, node);

    case "condition":
      return executeConditionNode(ctx, node);

    case "human_gate":
      return executeHumanGateNode(ctx, node);

    case "fan_out":
      // Parallel branching is handled by edge resolution; return a marker,
      // not ctx.results (would create a circular reference when stored back into ctx.results).
      return { fanOut: true };

    case "fan_in":
      return collectFanInResults(ctx, node);

    case "loop":
      return executeLoopNode(ctx, node);

    case "tool_call":
      return executeToolCallNode(ctx, node);

    case "sub_workflow":
      return executeSubWorkflowNode(ctx, node);

    default:
      return { type: node.type, status: "unsupported" };
  }
}

// ─── Node Executors ──────────────────────────────

async function executeAgentNode(ctx: RunContext, node: GraphNode) {
  if (!node.roleId) return { skipped: true, reason: "No role assigned" };

  const maxRetries = (node.config.maxRetries as number) || 3;
  const retryDelay = (node.config.retryDelay as number) || 1000;

  const [execution] = await db.insert(agentExecutions).values({
    runId: ctx.runId, nodeId: node.id, roleId: node.roleId,
    status: "running", input: ctx.results, startedAt: new Date(),
  }).returning();

  emit(ctx.runId, { type: "agent.started", runId: ctx.runId, data: { agentExecId: execution.id, nodeId: node.id } });

  let lastError: string = "";

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const role = await roleService.getRole(node.roleId);
      const mc = role.modelConfig as { provider: string; model: string; temperature?: number; maxTokens?: number };
      const contextStr = JSON.stringify(ctx.results).slice(0, 4000);

      // If the run's input carries refinement_notes (typically from a Rerun /
      // Resume-From), surface them at the top of the user message so the
      // model can't miss them in a large context blob.
      const notes = typeof ctx.input.refinement_notes === "string" ? ctx.input.refinement_notes.trim() : "";
      const userMessage = notes
        ? `[REFINEMENT NOTES — REQUIRED CORRECTIONS FROM A PRIOR RUN]\n${notes}\n[END REFINEMENT NOTES]\n\nYou MUST address every point in the refinement notes above. If a note conflicts with earlier instructions, the refinement note wins.\n\nContext:\n${contextStr}\n\nExecute your role and provide output.`
        : `Context:\n${contextStr}\n\nExecute your role and provide output.`;

      const result = await llmGateway.chat({
        provider: mc.provider as "anthropic" | "openai" | "ollama",
        model: mc.model,
        messages: [
          { role: "system", content: `${role.persona}\n\n${role.systemPrompt}` },
          { role: "user", content: userMessage },
        ],
        temperature: mc.temperature, maxTokens: mc.maxTokens,
      });

      await db.update(agentExecutions).set({
        status: "completed", output: { content: result.content },
        llmCalls: [{ model: result.model, provider: result.provider, tokens: result.usage, cost: result.cost, finishReason: result.finishReason, attempt }],
        costUsd: String(result.cost.usd), totalTokens: result.usage.totalTokens, completedAt: new Date(),
      }).where(eq(agentExecutions.id, execution.id));

      emit(ctx.runId, { type: "agent.completed", runId: ctx.runId, data: { agentExecId: execution.id, nodeId: node.id, content: result.content.slice(0, 200) } });

      return { content: result.content, usage: result.usage, cost: result.cost };
    } catch (err) {
      lastError = String(err);
      if (attempt < maxRetries) {
        emit(ctx.runId, { type: "agent.retrying", runId: ctx.runId, data: { nodeId: node.id, attempt: attempt + 1, error: lastError } });
        await new Promise(r => setTimeout(r, retryDelay * Math.pow(2, attempt))); // exponential backoff
      }
    }
  }

  await db.update(agentExecutions).set({
    status: "failed", error: { message: lastError, retriesExhausted: true }, completedAt: new Date(),
  }).where(eq(agentExecutions.id, execution.id));

  emit(ctx.runId, { type: "agent.failed", runId: ctx.runId, data: { agentExecId: execution.id, nodeId: node.id, error: lastError } });
  return { error: lastError };
}

async function executeSubWorkflowNode(ctx: RunContext, node: GraphNode) {
  const subWorkflowId = node.config.workflowId as string;
  if (!subWorkflowId) return { error: "No sub-workflow ID specified" };

  try {
    const [subWf] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, subWorkflowId)).limit(1);
    if (!subWf) return { error: `Sub-workflow ${subWorkflowId} not found` };

    const subInput = { ...ctx.results, parentRunId: ctx.runId, parentNodeId: node.id };
    const subRun = await startRun(subWorkflowId, "system", subInput);

    // Wait for sub-workflow to complete (poll)
    let subResult = subRun;
    for (let i = 0; i < 600; i++) { // max 10 min wait
      const [current] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, subRun.id)).limit(1);
      if (!current) break;
      if (current.status === "completed" || current.status === "failed" || current.status === "cancelled") {
        subResult = current;
        break;
      }
      await new Promise(r => setTimeout(r, 1000));
    }

    return { subRunId: subRun.id, status: subResult.status, output: subResult.output };
  } catch (err) {
    return { error: String(err) };
  }
}

function executeConditionNode(ctx: RunContext, node: GraphNode) {
  // The condition is evaluated on edges, not the node itself.
  // This node acts as a pass-through; the edge conditions determine routing.
  const expression = (node.config.expression as string) || "";
  const lastResult = getLastResult(ctx);
  return { evaluated: true, expression, input: lastResult };
}

async function executeHumanGateNode(ctx: RunContext, node: GraphNode) {
  emit(ctx.runId, {
    type: "run.human_input_required", runId: ctx.runId,
    data: { nodeId: node.id, prompt: (node.config.prompt as string) || "Approval required", options: node.config.options || ["approve", "reject"] },
  });

  await db.update(workflowRuns).set({ status: "paused" }).where(eq(workflowRuns.id, ctx.runId));

  const humanResponse = await waitForHumanInput(ctx.runId, node.id);

  await db.update(workflowRuns).set({ status: "running" }).where(eq(workflowRuns.id, ctx.runId));
  emit(ctx.runId, { type: "run.resumed", runId: ctx.runId, data: { nodeId: node.id, response: humanResponse } });

  return humanResponse;
}

function collectFanInResults(ctx: RunContext, node: GraphNode) {
  // Collect all results from predecessor nodes
  const allResults: unknown[] = [];
  for (const [key, val] of Object.entries(ctx.results)) {
    if (key !== "_input" && key !== node.id) {
      allResults.push(val);
    }
  }
  return { merged: allResults };
}

async function executeLoopNode(ctx: RunContext, node: GraphNode) {
  const maxIterations = (node.config.maxIterations as number) || 5;
  const results: unknown[] = [];

  for (let i = 0; i < maxIterations; i++) {
    const lastResult = getLastResult(ctx);
    // Check exit condition
    const exitCondition = node.config.exitCondition as { expression: string; operator: string; value: unknown } | undefined;
    if (exitCondition && evaluateCondition(exitCondition, lastResult)) {
      break;
    }
    results.push({ iteration: i, input: lastResult });
  }

  return { iterations: results.length, results };
}

async function executeToolCallNode(ctx: RunContext, node: GraphNode) {
  const toolId = node.config.toolId as string;
  const inputMapping = node.config.inputMapping as Record<string, unknown> || {};
  if (!toolId) return { error: "No tool specified" };

  try {
    const result = await toolExecutor.executeTool(toolId, { ...inputMapping, context: getLastResult(ctx) });
    return result;
  } catch (err) {
    return { error: String(err) };
  }
}

// ─── Helpers ─────────────────────────────────────

function evaluateCondition(condition: { expression: string; operator: string; value: unknown }, result: unknown): boolean {
  const resultStr = typeof result === "string" ? result : JSON.stringify(result);
  const val = String(condition.value);

  switch (condition.operator) {
    case "eq": return resultStr === val;
    case "neq": return resultStr !== val;
    case "contains": return resultStr.includes(val);
    case "gt": return Number(resultStr) > Number(val);
    case "lt": return Number(resultStr) < Number(val);
    case "gte": return Number(resultStr) >= Number(val);
    case "lte": return Number(resultStr) <= Number(val);
    case "regex": return new RegExp(val).test(resultStr);
    default: return true;
  }
}

function getLastResult(ctx: RunContext): unknown {
  const keys = Object.keys(ctx.results).filter(k => k !== "_input");
  if (keys.length === 0) return ctx.input;
  return ctx.results[keys[keys.length - 1]];
}

function collectEndInput(ctx: RunContext, _node: GraphNode): unknown {
  return safeClone(ctx.results);
}

// Safe JSON clone — removes circular references
function safeClone(obj: unknown): Record<string, unknown> {
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch {
    // Manually extract serializable parts
    if (typeof obj !== "object" || obj === null) return { value: String(obj) };
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      try {
        result[key] = JSON.parse(JSON.stringify(val));
      } catch {
        result[key] = typeof val === "string" ? val : String(val);
      }
    }
    return result;
  }
}

async function completeRun(runId: string, output: unknown) {
  const execs = await db.select().from(agentExecutions).where(eq(agentExecutions.runId, runId));
  let totalCost = 0;
  let totalTokens = 0;
  for (const e of execs) {
    totalCost += parseFloat(String(e.costUsd)) || 0;
    totalTokens += e.totalTokens || 0;
  }

  const safeOutput = safeClone(output);

  await db.update(workflowRuns).set({
    status: "completed", output: safeOutput,
    costUsd: String(totalCost), totalTokens, completedAt: new Date(),
  }).where(eq(workflowRuns.id, runId));

  emit(runId, { type: "run.completed", runId, data: { output: safeOutput, totalCost, totalTokens } });
  listeners.delete(runId);
}
