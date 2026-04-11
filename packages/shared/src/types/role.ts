export interface ModelConfig {
  provider: LLMProvider;
  model: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
  jsonSchema?: Record<string, unknown>;
}

export type LLMProvider =
  | "openai"
  | "anthropic"
  | "google"
  | "ollama"
  | "azure_openai"
  | "claude_cli"
  | "custom";

export interface ToolPermission {
  toolId: string;
  allowed: boolean;
  configOverrides?: Record<string, unknown>;
}

export interface EscalationTrigger {
  condition: string;
  targetRole: string;
}

export interface BehaviorRules {
  maxTokensPerTurn?: number;
  escalationTriggers?: EscalationTrigger[];
  forbiddenTopics?: string[];
}

export interface MemoryConfig {
  scope: "run" | "persistent";
  vectorStore: boolean;
}

export interface RoleDefinition {
  id: string;
  projectId: string;
  name: string;
  slug: string;
  version: number;
  persona: string;
  systemPrompt: string;
  modelConfig: ModelConfig;
  toolPermissions: ToolPermission[];
  behaviorRules: BehaviorRules;
  outputSchema?: Record<string, unknown>;
  inputSchema?: Record<string, unknown>;
  memoryConfig: MemoryConfig;
  metadata: Record<string, unknown>;
  isPublished: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
