export type ToolType = "builtin" | "mcp" | "openapi" | "custom_function";

export type AuthType = "api_key" | "oauth2" | "none";

export interface ToolAuthConfig {
  type: AuthType;
  config: Record<string, unknown>;
}

export interface ToolSandboxConfig {
  timeoutMs: number;
  networkAllowed: boolean;
  maxMemoryMb: number;
}

export interface ToolDefinition {
  id: string;
  projectId?: string;
  name: string;
  description: string;
  type: ToolType;
  spec: Record<string, unknown>;
  authConfig?: ToolAuthConfig;
  sandboxConfig: ToolSandboxConfig;
  isEnabled: boolean;
  createdAt: Date;
}
