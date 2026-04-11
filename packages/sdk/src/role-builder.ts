/**
 * Fluent API for building Role definitions programmatically.
 *
 * Usage:
 *   const role = new RoleBuilder("Code Reviewer")
 *     .persona("Senior developer with 10 years experience")
 *     .systemPrompt("Review code for bugs, security, and performance issues")
 *     .model("anthropic", "claude-sonnet-4")
 *     .temperature(0.3)
 *     .maxTokens(4096)
 *     .allowTool("github_pr")
 *     .forbidTopic("internal credentials")
 *     .maxTokensPerTurn(2000)
 *     .build();
 */

export interface RoleSpec {
  name: string;
  persona: string;
  systemPrompt: string;
  modelConfig: {
    provider: string;
    model: string;
    temperature?: number;
    maxTokens?: number;
    responseFormat?: "text" | "json";
  };
  toolPermissions: { toolId: string; allowed: boolean }[];
  behaviorRules: {
    maxTokensPerTurn?: number;
    escalationTriggers?: { condition: string; targetRole: string }[];
    forbiddenTopics?: string[];
  };
  outputSchema?: Record<string, unknown>;
  inputSchema?: Record<string, unknown>;
  memoryConfig: { scope: "run" | "persistent"; vectorStore: boolean };
  metadata: Record<string, unknown>;
}

export class RoleBuilder {
  private spec: RoleSpec;

  constructor(name: string) {
    this.spec = {
      name,
      persona: "",
      systemPrompt: "",
      modelConfig: { provider: "anthropic", model: "claude-sonnet-4" },
      toolPermissions: [],
      behaviorRules: {},
      memoryConfig: { scope: "run", vectorStore: false },
      metadata: {},
    };
  }

  persona(text: string) { this.spec.persona = text; return this; }
  systemPrompt(text: string) { this.spec.systemPrompt = text; return this; }

  model(provider: string, model: string) {
    this.spec.modelConfig.provider = provider;
    this.spec.modelConfig.model = model;
    return this;
  }

  temperature(t: number) { this.spec.modelConfig.temperature = t; return this; }
  maxTokens(n: number) { this.spec.modelConfig.maxTokens = n; return this; }
  jsonMode() { this.spec.modelConfig.responseFormat = "json"; return this; }

  allowTool(toolId: string) {
    this.spec.toolPermissions.push({ toolId, allowed: true });
    return this;
  }

  denyTool(toolId: string) {
    this.spec.toolPermissions.push({ toolId, allowed: false });
    return this;
  }

  maxTokensPerTurn(n: number) {
    this.spec.behaviorRules.maxTokensPerTurn = n;
    return this;
  }

  forbidTopic(topic: string) {
    if (!this.spec.behaviorRules.forbiddenTopics) this.spec.behaviorRules.forbiddenTopics = [];
    this.spec.behaviorRules.forbiddenTopics.push(topic);
    return this;
  }

  escalateOn(condition: string, targetRole: string) {
    if (!this.spec.behaviorRules.escalationTriggers) this.spec.behaviorRules.escalationTriggers = [];
    this.spec.behaviorRules.escalationTriggers.push({ condition, targetRole });
    return this;
  }

  outputSchema(schema: Record<string, unknown>) { this.spec.outputSchema = schema; return this; }
  inputSchema(schema: Record<string, unknown>) { this.spec.inputSchema = schema; return this; }

  persistentMemory(vectorStore = false) {
    this.spec.memoryConfig = { scope: "persistent", vectorStore };
    return this;
  }

  meta(key: string, value: unknown) { this.spec.metadata[key] = value; return this; }

  build(): RoleSpec { return { ...this.spec }; }
}
