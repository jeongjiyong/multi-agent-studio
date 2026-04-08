import { generateText, streamText, type CoreMessage } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";

type Provider = "anthropic" | "openai" | "google" | "ollama" | "azure_openai" | "custom";

interface ChatRequest {
  provider: Provider;
  model: string;
  messages: CoreMessage[];
  temperature?: number;
  maxTokens?: number;
  fallbackProviders?: { provider: Provider; model: string }[];
}

interface ChatResponse {
  content: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  cost: { usd: number };
  model: string;
  provider: string;
  finishReason: string;
  latencyMs: number;
}

// ─── Pricing table (USD per 1M tokens) ───────────

const PRICING: Record<string, { input: number; output: number }> = {
  "anthropic:claude-sonnet-4": { input: 3, output: 15 },
  "anthropic:claude-opus-4": { input: 15, output: 75 },
  "anthropic:claude-haiku-4-5-20251001": { input: 0.8, output: 4 },
  "openai:gpt-4o": { input: 2.5, output: 10 },
  "openai:gpt-4o-mini": { input: 0.15, output: 0.6 },
  "openai:o3": { input: 10, output: 40 },
  "google:gemini-2.5-pro": { input: 1.25, output: 10 },
  "google:gemini-2.5-flash": { input: 0.15, output: 0.6 },
};

function calculateCost(provider: string, model: string, promptTokens: number, completionTokens: number): number {
  const key = `${provider}:${model}`;
  const pricing = PRICING[key] || { input: 3, output: 15 }; // default estimate
  return (promptTokens / 1_000_000) * pricing.input + (completionTokens / 1_000_000) * pricing.output;
}

// ─── Provider Factory ────────────────────────────

function getModel(provider: Provider, modelId: string) {
  switch (provider) {
    case "anthropic": {
      const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "" });
      return anthropic(modelId);
    }
    case "openai": {
      const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY || "" });
      return openai(modelId);
    }
    case "google": {
      // Google via OpenAI-compatible endpoint (or use @ai-sdk/google when available)
      const google = createOpenAI({ apiKey: process.env.GOOGLE_AI_API_KEY || "", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/" });
      return google(modelId);
    }
    case "ollama": {
      const ollama = createOpenAI({ baseURL: "http://localhost:11434/v1", apiKey: "ollama" });
      return ollama(modelId);
    }
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

// ─── Chat with fallback ──────────────────────────

export async function chat(request: ChatRequest): Promise<ChatResponse> {
  const providers = [
    { provider: request.provider, model: request.model },
    ...(request.fallbackProviders || []),
  ];

  let lastError: Error | null = null;

  for (const { provider, model } of providers) {
    try {
      const llmModel = getModel(provider, model);
      const start = Date.now();

      const result = await generateText({
        model: llmModel,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        maxTokens: request.maxTokens ?? 4096,
      });

      const latencyMs = Date.now() - start;
      const cost = calculateCost(provider, model, result.usage.promptTokens, result.usage.completionTokens);

      return {
        content: result.text,
        usage: {
          promptTokens: result.usage.promptTokens,
          completionTokens: result.usage.completionTokens,
          totalTokens: result.usage.promptTokens + result.usage.completionTokens,
        },
        cost: { usd: cost },
        model,
        provider,
        finishReason: result.finishReason,
        latencyMs,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn(`LLM call failed for ${provider}:${model}, trying fallback...`, lastError.message);
    }
  }

  throw lastError || new Error("All LLM providers failed");
}

export async function* chatStream(request: ChatRequest) {
  const llmModel = getModel(request.provider, request.model);

  const result = streamText({
    model: llmModel,
    messages: request.messages,
    temperature: request.temperature ?? 0.7,
    maxTokens: request.maxTokens ?? 4096,
  });

  for await (const chunk of result.textStream) {
    yield chunk;
  }
}
