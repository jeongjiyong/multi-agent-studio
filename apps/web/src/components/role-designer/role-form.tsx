"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { api } from "@/lib/api-client";

interface RoleFormProps {
  projectId: string;
  initialData?: {
    id?: string;
    name: string;
    persona: string;
    systemPrompt: string;
    modelConfig: { provider: string; model: string; temperature?: number; maxTokens?: number };
    behaviorRules: { maxTokensPerTurn?: number; forbiddenTopics?: string[] };
  };
}

const PROVIDERS = [
  { value: "claude_cli", label: "Claude CLI (Max)", models: ["claude_cli"] },
  { value: "anthropic", label: "Anthropic (API)", models: ["claude-sonnet-4", "claude-opus-4", "claude-haiku-4-5-20251001"] },
  { value: "openai", label: "OpenAI", models: ["gpt-4o", "gpt-4o-mini", "o3"] },
  { value: "google", label: "Google", models: ["gemini-2.5-pro", "gemini-2.5-flash", "gemma-4-31b", "gemma-4-26b-moe", "gemma-4-e4b", "gemma-4-e2b"] },
  { value: "ollama", label: "Ollama (Local)", models: ["llama3", "mistral", "codellama", "gemma4", "gemma4:26b", "gemma4:e4b", "gemma4:e2b"] },
];

export function RoleForm({ projectId, initialData }: RoleFormProps) {
  const router = useRouter();
  const isEditing = !!initialData?.id;

  const [name, setName] = useState(initialData?.name || "");
  const [persona, setPersona] = useState(initialData?.persona || "");
  const [systemPrompt, setSystemPrompt] = useState(initialData?.systemPrompt || "");
  const [provider, setProvider] = useState(initialData?.modelConfig?.provider || "anthropic");
  const [model, setModel] = useState(initialData?.modelConfig?.model || "claude-sonnet-4");
  const [temperature, setTemperature] = useState(initialData?.modelConfig?.temperature ?? 0.7);
  const [maxTokens, setMaxTokens] = useState(initialData?.modelConfig?.maxTokens ?? 4096);
  const [maxTokensPerTurn, setMaxTokensPerTurn] = useState(initialData?.behaviorRules?.maxTokensPerTurn ?? 2000);
  const [forbiddenTopics, setForbiddenTopics] = useState(
    initialData?.behaviorRules?.forbiddenTopics?.join(", ") || "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectedProvider = PROVIDERS.find((p) => p.value === provider);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const body = {
      name,
      persona,
      systemPrompt,
      modelConfig: { provider, model, temperature, maxTokens },
      behaviorRules: {
        maxTokensPerTurn,
        forbiddenTopics: forbiddenTopics
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      },
    };

    try {
      if (isEditing) {
        await api.put(`/api/v1/roles/${initialData.id}`, body);
      } else {
        await api.post(`/api/v1/projects/${projectId}/roles`, body);
      }
      router.push("/roles");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save role");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

      <Tabs defaultValue="persona">
        <TabsList>
          <TabsTrigger value="persona">Persona</TabsTrigger>
          <TabsTrigger value="prompt">System Prompt</TabsTrigger>
          <TabsTrigger value="model">Model</TabsTrigger>
          <TabsTrigger value="rules">Rules</TabsTrigger>
        </TabsList>

        <TabsContent value="persona">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Role Name</Label>
              <Input
                id="name"
                placeholder="e.g. Code Reviewer, PM, Data Analyst"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="persona">Persona Description</Label>
              <Textarea
                id="persona"
                placeholder="Describe who this agent is, their expertise, and personality..."
                rows={6}
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
                required
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="prompt">
          <div className="space-y-2">
            <Label htmlFor="systemPrompt">System Prompt</Label>
            <p className="text-xs text-[var(--muted-foreground)]">
              Use {"{{variable}}"} syntax for dynamic template variables.
            </p>
            <Textarea
              id="systemPrompt"
              placeholder="You are a senior code reviewer. Analyze the provided code and..."
              rows={16}
              className="font-mono text-sm"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              required
            />
          </div>
        </TabsContent>

        <TabsContent value="model">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="provider">LLM Provider</Label>
              <Select
                id="provider"
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  const p = PROVIDERS.find((p) => p.value === e.target.value);
                  if (p) setModel(p.models[0]);
                }}
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
                {selectedProvider?.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="temperature">Temperature: {temperature}</Label>
              <input
                id="temperature"
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-[var(--muted-foreground)]">
                <span>Precise (0)</span>
                <span>Creative (2)</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxTokens">Max Tokens</Label>
              <Input
                id="maxTokens"
                type="number"
                min={256}
                max={128000}
                value={maxTokens}
                onChange={(e) => setMaxTokens(parseInt(e.target.value))}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="rules">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="maxTokensPerTurn">Max Tokens Per Turn</Label>
              <Input
                id="maxTokensPerTurn"
                type="number"
                min={100}
                max={32000}
                value={maxTokensPerTurn}
                onChange={(e) => setMaxTokensPerTurn(parseInt(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="forbiddenTopics">Forbidden Topics (comma-separated)</Label>
              <Input
                id="forbiddenTopics"
                placeholder="e.g. internal credentials, personal data"
                value={forbiddenTopics}
                onChange={(e) => setForbiddenTopics(e.target.value)}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <div className="mt-6 flex gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : isEditing ? "Update Role" : "Create Role"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/roles")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
