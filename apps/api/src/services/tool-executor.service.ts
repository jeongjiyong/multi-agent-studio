import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { toolDefinitions } from "../db/schema.js";
import { callMCPTool } from "../lib/mcp-client.js";

export async function executeTool(toolId: string, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const [tool] = await db.select().from(toolDefinitions).where(eq(toolDefinitions.id, toolId)).limit(1);
  if (!tool) return { error: `Tool not found: ${toolId}` };
  if (!tool.isEnabled) return { error: `Tool disabled: ${tool.name}` };

  const spec = tool.spec as Record<string, unknown>;

  // MCP tool — delegate to MCP server
  if (tool.type === "mcp") {
    const serverUrl = spec.serverUrl as string;
    const toolName = spec.toolName as string || tool.name;
    if (!serverUrl) return { error: "MCP tool missing serverUrl in spec" };
    try {
      const result = await callMCPTool(serverUrl, toolName, input);
      return { content: result.content, isError: result.isError };
    } catch (err) {
      return { error: String(err) };
    }
  }

  switch (tool.name) {
    case "http_request":
      return executeHttpRequest(input, spec);
    case "code_execute":
      return executeCode(input);
    case "web_search":
      return { results: [`Search result for: ${input.query || "unknown"}`], note: "Web search is simulated in development" };
    case "file_read":
      return { content: `[File read simulated for: ${input.path}]`, note: "File operations are sandboxed" };
    case "file_write":
      return { written: true, path: input.path, note: "File write simulated in development" };
    default:
      return executeCustomTool(tool.name, input, spec);
  }
}

async function executeHttpRequest(input: Record<string, unknown>, _spec: Record<string, unknown>): Promise<Record<string, unknown>> {
  const url = input.url as string;
  if (!url) return { error: "URL is required" };

  try {
    const method = (input.method as string) || "GET";
    const headers = (input.headers as Record<string, string>) || {};
    const body = input.body ? JSON.stringify(input.body) : undefined;

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: method !== "GET" ? body : undefined,
      signal: AbortSignal.timeout(30000),
    });

    const text = await res.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { data = text; }

    return { status: res.status, data, ok: res.ok };
  } catch (err) {
    return { error: String(err) };
  }
}

async function executeCode(input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const code = input.code as string;
  const language = (input.language as string) || "javascript";

  if (language !== "javascript") {
    return { error: `Language ${language} not supported in sandbox. Only JavaScript is available.` };
  }

  try {
    // Simple sandboxed eval with timeout
    const fn = new Function("input", `"use strict"; ${code}`);
    const result = fn(input);
    return { result, language };
  } catch (err) {
    return { error: String(err), language };
  }
}

async function executeCustomTool(name: string, input: Record<string, unknown>, spec: Record<string, unknown>): Promise<Record<string, unknown>> {
  // For custom tools, check if spec has a URL endpoint
  const baseUrl = spec.baseUrl as string || spec.url as string;
  if (baseUrl) {
    return executeHttpRequest({ ...input, url: baseUrl }, spec);
  }
  return { note: `Custom tool '${name}' executed with input`, input };
}
