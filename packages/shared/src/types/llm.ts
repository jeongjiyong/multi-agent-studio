import type { LLMProvider } from "./role.js";

export interface LLMProviderConfig {
  id: string;
  organizationId: string;
  provider: LLMProvider;
  displayName: string;
  baseUrl?: string;
  models: LLMModelInfo[];
  rateLimits: RateLimits;
  isEnabled: boolean;
  priority: number;
  createdAt: Date;
}

export interface LLMModelInfo {
  id: string;
  name: string;
  contextWindow: number;
  pricing: {
    inputPerMillion: number;
    outputPerMillion: number;
  };
}

export interface RateLimits {
  requestsPerMin: number;
  tokensPerMin: number;
}

export interface LLMRequest {
  model: string;
  messages: LLMMessage[];
  tools?: LLMToolDef[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
  jsonSchema?: Record<string, unknown>;
}

export interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
}

export interface LLMToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LLMToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface LLMResponse {
  content: string;
  toolCalls?: LLMToolCall[];
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  cost: { usd: number };
  model: string;
  provider: string;
  latencyMs: number;
  finishReason: "stop" | "tool_calls" | "length" | "content_filter";
}
