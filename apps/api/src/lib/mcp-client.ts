/**
 * Minimal MCP (Model Context Protocol) client for connecting to MCP servers.
 * MCP servers expose tools via a JSON-RPC-like protocol over stdio or HTTP.
 *
 * For MVP, we support HTTP-based MCP servers (SSE transport).
 */

interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

interface MCPCallResult {
  content: { type: string; text?: string }[];
  isError?: boolean;
}

export class MCPClient {
  private baseUrl: string;
  private tools: MCPTool[] = [];

  constructor(serverUrl: string) {
    this.baseUrl = serverUrl.replace(/\/$/, "");
  }

  async connect(): Promise<MCPTool[]> {
    try {
      // List available tools from MCP server
      const res = await fetch(`${this.baseUrl}/tools/list`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "tools/list", id: 1 }),
        signal: AbortSignal.timeout(10000),
      });

      const data = await res.json() as { result?: { tools?: MCPTool[] } };
      this.tools = data.result?.tools || [];
      return this.tools;
    } catch (err) {
      console.warn(`MCP connect failed for ${this.baseUrl}:`, err);
      return [];
    }
  }

  async callTool(toolName: string, args: Record<string, unknown>): Promise<MCPCallResult> {
    try {
      const res = await fetch(`${this.baseUrl}/tools/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          method: "tools/call",
          params: { name: toolName, arguments: args },
          id: Date.now(),
        }),
        signal: AbortSignal.timeout(30000),
      });

      const data = await res.json() as { result?: MCPCallResult; error?: { message: string } };
      if (data.error) {
        return { content: [{ type: "text", text: data.error.message }], isError: true };
      }
      return data.result || { content: [{ type: "text", text: "No result" }] };
    } catch (err) {
      return { content: [{ type: "text", text: String(err) }], isError: true };
    }
  }

  getTools() { return this.tools; }
}

// ─── MCP Server Registry ─────────────────────────

const mcpClients = new Map<string, MCPClient>();

export async function registerMCPServer(serverUrl: string): Promise<MCPTool[]> {
  const client = new MCPClient(serverUrl);
  const tools = await client.connect();
  mcpClients.set(serverUrl, client);
  return tools;
}

export async function callMCPTool(serverUrl: string, toolName: string, args: Record<string, unknown>): Promise<MCPCallResult> {
  const client = mcpClients.get(serverUrl);
  if (!client) throw new Error(`MCP server not registered: ${serverUrl}`);
  return client.callTool(toolName, args);
}

export function listMCPServers() {
  return Array.from(mcpClients.entries()).map(([url, client]) => ({
    url,
    tools: client.getTools(),
  }));
}
