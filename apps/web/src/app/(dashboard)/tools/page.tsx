"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";

interface Tool {
  id: string;
  name: string;
  description: string;
  type: string;
  isEnabled: boolean;
  projectId: string | null;
}

export default function ToolsPage() {
  const [tools, setTools] = useState<Tool[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTools();
  }, []);

  async function loadTools() {
    try {
      const toolList = await api.get<Tool[]>("/api/v1/tools");
      setTools(toolList);
    } catch { /* empty */ } finally { setLoading(false); }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tools</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">Browse and manage tools that agents can use.</p>
        </div>
        <Button>Register Tool</Button>
      </div>

      {loading ? (
        <p className="mt-8 text-[var(--muted-foreground)]">Loading...</p>
      ) : (
        <div className="mt-6 space-y-3">
          {tools.map((tool) => (
            <Card key={tool.id} className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-medium">{tool.name}</h3>
                  <span className="rounded bg-[var(--muted)] px-2 py-0.5 text-xs">{tool.type}</span>
                  {!tool.projectId && <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">Built-in</span>}
                </div>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">{tool.description}</p>
              </div>
              <div className={`h-3 w-3 rounded-full ${tool.isEnabled ? "bg-green-500" : "bg-gray-400"}`} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
