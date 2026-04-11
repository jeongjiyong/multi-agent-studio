"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface WorkflowGraph {
  nodes: Record<string, unknown>[];
  edges: Record<string, unknown>[];
}

interface WorkflowChatProps {
  projectId: string;
  currentGraph: WorkflowGraph;
  onApplyGraph: (graph: WorkflowGraph) => void;
}

export function WorkflowChat({ projectId, currentGraph, onApplyGraph }: WorkflowChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! Describe what workflow you want to build. For example:\n\n\"Create a code review pipeline with PM, Developer, and Code Reviewer\"\n\n\"Add a parallel branch where Backend and Frontend developers work simultaneously\"\n\n\"Add human approval before the final step\"" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastGraph, setLastGraph] = useState<WorkflowGraph | null>(null);

  async function handleSend() {
    if (!input.trim() || loading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const result = await api.post<{
        graph: WorkflowGraph | null;
        message: string;
        description?: string;
      }>("/api/v1/workflow-chat", {
        message: input.trim(),
        projectId,
        currentGraph,
      });

      if (result.graph) {
        setLastGraph(result.graph);
        setMessages(prev => [
          ...prev,
          {
            role: "assistant",
            content: `${result.description || result.message}\n\n✅ Graph generated with ${result.graph!.nodes.length} nodes and ${result.graph!.edges.length} edges.\n\nClick "Apply to Canvas" to use this workflow.`,
          },
        ]);
      } else {
        setMessages(prev => [
          ...prev,
          { role: "assistant", content: result.message || "I couldn't generate a workflow from that. Could you be more specific?" },
        ]);
      }
    } catch (err) {
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: `Error: ${err instanceof Error ? err.message : "Failed to generate workflow"}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (lastGraph) {
      onApplyGraph(lastGraph);
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: "✅ Applied to canvas! You can now edit the nodes visually, or describe more changes." },
      ]);
      setLastGraph(null);
    }
  }

  return (
    <div className="flex h-full flex-col border-l border-[var(--border)] bg-[var(--background)]">
      <div className="border-b border-[var(--border)] px-3 py-2">
        <h3 className="text-sm font-semibold">💬 Workflow Assistant</h3>
        <p className="text-xs text-[var(--muted-foreground)]">Describe your workflow in natural language</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3" style={{ maxHeight: "calc(100vh - 250px)" }}>
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[90%] rounded-lg px-3 py-2 text-xs ${
              msg.role === "user"
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "bg-[var(--muted)]"
            }`}>
              <pre className="whitespace-pre-wrap font-sans">{msg.content}</pre>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-lg bg-[var(--muted)] px-3 py-2 text-xs text-[var(--muted-foreground)]">
              Generating workflow...
            </div>
          </div>
        )}
      </div>

      {lastGraph && (
        <div className="border-t border-[var(--border)] px-3 py-2">
          <Button size="sm" className="w-full" onClick={handleApply}>
            ✅ Apply to Canvas ({lastGraph.nodes.length} nodes)
          </Button>
        </div>
      )}

      <div className="border-t border-[var(--border)] p-3 flex gap-2">
        <Input
          placeholder="e.g. Create a team with PM, Dev, and QA..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          disabled={loading}
          className="text-xs"
        />
        <Button onClick={handleSend} disabled={loading || !input.trim()} size="sm">
          Send
        </Button>
      </div>
    </div>
  );
}
