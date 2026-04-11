import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../types.js";
import { callClaudeCLI } from "../lib/claude-cli.js";
import * as roleService from "../services/role.service.js";
import { buildWorkflowCreationContext } from "../services/knowledge.service.js";

export const workflowChatRoutes = new Hono<AppEnv>();

const chatSchema = z.object({
  message: z.string().min(1),
  projectId: z.string().min(1),
  currentGraph: z.object({
    nodes: z.array(z.unknown()).default([]),
    edges: z.array(z.unknown()).default([]),
  }).optional(),
});

workflowChatRoutes.post("/workflow-chat", async (c) => {
  const body = chatSchema.parse(await c.req.json());

  // Fetch available roles for this project
  const roles = await roleService.listRoles(body.projectId);
  const roleList = roles.map(r => `- id: "${r.id}", name: "${r.name}", slug: "${r.slug}"`).join("\n");

  const currentGraphStr = body.currentGraph && body.currentGraph.nodes.length > 0
    ? `\nCurrent workflow graph:\n${JSON.stringify(body.currentGraph, null, 2)}`
    : "\nNo existing graph (start fresh).";

  // Get learned knowledge from past workflows
  const learnedContext = await buildWorkflowCreationContext(body.projectId, body.message);

  const systemPrompt = `You are a workflow builder assistant for Multi-Agent Studio.
Your job is to generate workflow graphs based on user requests.
${learnedContext}

Available roles in this project:
${roleList}

Available node types:
- "start" — Entry point (every workflow needs one)
- "end" — Exit point (every workflow needs one)
- "agent" — Executes an AI agent with an assigned role. Requires "roleId" field.
- "condition" — Branches based on output. Use edge conditions for routing.
- "human_gate" — Pauses for human approval before continuing.
- "fan_out" — Splits into parallel branches (connect to multiple agents).
- "fan_in" — Waits for all parallel branches to complete and merges results.
- "loop" — Repeats a section. Config: { "maxIterations": number }.

Edge conditions (optional, on edges from condition nodes):
{ "expression": "field", "operator": "contains|eq|neq|gt|lt", "value": "string" }

RULES:
1. Always include a "start" and "end" node.
2. Position nodes vertically: y increases by 120 for each level, x=250 for main path.
3. For parallel branches, offset x: left branch x=100, right branch x=400.
4. Every agent node MUST have a valid roleId from the available roles list.
5. If the user asks for a role that doesn't exist, pick the closest match.
6. Generate unique node IDs like "start-1", "agent-pm", "condition-1", etc.
7. Generate unique edge IDs like "edge-1", "edge-2", etc.

RESPONSE FORMAT — You MUST respond with ONLY a JSON object, no markdown, no explanation:
{
  "graph": {
    "nodes": [ { "id": "...", "type": "...", "roleId": "...", "config": {}, "position": {"x": 250, "y": 0}, "label": "..." } ],
    "edges": [ { "id": "...", "sourceNodeId": "...", "targetNodeId": "...", "priority": 0 } ]
  },
  "description": "Brief description of what was built"
}`;

  try {
    const result = await callClaudeCLI(
      `${currentGraphStr}\n\nUser request: ${body.message}`,
      { systemPrompt, maxTokens: 4096 },
    );

    // Parse the JSON response
    let parsed: { graph: unknown; description: string };
    try {
      // Try direct parse
      parsed = JSON.parse(result.result);
    } catch {
      // Try extracting JSON from the response
      const jsonMatch = result.result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        return c.json({
          success: true,
          data: { message: result.result, graph: null },
        });
      }
    }

    return c.json({
      success: true,
      data: {
        graph: parsed.graph,
        description: parsed.description,
        message: parsed.description,
      },
    });
  } catch (err) {
    return c.json({
      success: false,
      error: { code: "CHAT_ERROR", message: String(err) },
    }, 500);
  }
});
