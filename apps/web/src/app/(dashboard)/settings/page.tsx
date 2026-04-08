"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const [anthropicKey, setAnthropicKey] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [saved, setSaved] = useState(false);

  function handleSave() {
    // In production, this would call the API to save encrypted keys
    // For now, keys are set via environment variables
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Manage organization settings and LLM provider API keys.
      </p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>LLM Providers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="anthropic">Anthropic API Key</Label>
            <Input
              id="anthropic"
              type="password"
              placeholder="sk-ant-..."
              value={anthropicKey}
              onChange={(e) => setAnthropicKey(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="openai">OpenAI API Key</Label>
            <Input
              id="openai"
              type="password"
              placeholder="sk-..."
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={handleSave}>Save Keys</Button>
            {saved && <span className="text-sm text-green-600">Saved!</span>}
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">
            Note: In development, API keys are set via environment variables (ANTHROPIC_API_KEY, OPENAI_API_KEY).
            This UI will save encrypted keys to the database in production.
          </p>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Organization</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[var(--muted-foreground)]">
            Organization management (members, billing, audit logs) will be available in a future release.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
