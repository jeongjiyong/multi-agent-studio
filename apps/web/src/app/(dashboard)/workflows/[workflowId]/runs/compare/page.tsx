"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api-client";

interface AgentExec {
  id: string;
  nodeId: string;
  status: string;
  output: { content?: string } | null;
  totalTokens: number;
  costUsd: string;
}

interface Run {
  id: string;
  input: Record<string, unknown>;
  status: string;
  costUsd: string;
  totalTokens: number;
  startedAt: string | null;
  completedAt: string | null;
}

interface RunSnapshot {
  run: Run;
  agents: AgentExec[];
}

async function loadSnapshot(runId: string): Promise<RunSnapshot> {
  const [run, agents] = await Promise.all([
    api.get<Run>(`/api/v1/runs/${runId}`),
    api.get<AgentExec[]>(`/api/v1/runs/${runId}/agents`),
  ]);
  return { run, agents };
}

export default function ComparePage() {
  const params = useParams();
  const search = useSearchParams();
  const workflowId = params.workflowId as string;
  const a = search.get("a") ?? "";
  const b = search.get("b") ?? "";

  const [snapA, setSnapA] = useState<RunSnapshot | null>(null);
  const [snapB, setSnapB] = useState<RunSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!a || !b) return;
    try {
      const [sa, sb] = await Promise.all([loadSnapshot(a), loadSnapshot(b)]);
      setSnapA(sa);
      setSnapB(sb);
      // Default-select the first shared node
      const nodes = new Set(sa.agents.map((x) => x.nodeId));
      const first = sb.agents.find((x) => nodes.has(x.nodeId))?.nodeId ?? null;
      setSelectedNode(first);
    } catch {
      /* empty */
    } finally {
      setLoading(false);
    }
  }, [a, b]);

  useEffect(() => {
    load();
  }, [load]);

  const sharedNodes = useMemo(() => {
    if (!snapA || !snapB) return [] as string[];
    const aSet = new Set(snapA.agents.map((x) => x.nodeId));
    return snapB.agents.map((x) => x.nodeId).filter((n) => aSet.has(n));
  }, [snapA, snapB]);

  const agentA = useMemo(
    () => snapA?.agents.find((x) => x.nodeId === selectedNode) ?? null,
    [snapA, selectedNode],
  );
  const agentB = useMemo(
    () => snapB?.agents.find((x) => x.nodeId === selectedNode) ?? null,
    [snapB, selectedNode],
  );

  if (!a || !b) {
    return <p className="text-red-600">Missing run IDs. Expected ?a=&lt;runId&gt;&amp;b=&lt;runId&gt;.</p>;
  }
  if (loading) return <p className="text-[var(--muted-foreground)]">Loading...</p>;
  if (!snapA || !snapB) return <p className="text-red-600">Failed to load one or both runs.</p>;

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/workflows/${workflowId}/runs`}>
          <Button variant="ghost" size="sm">&larr; Run History</Button>
        </Link>
        <h1 className="text-2xl font-bold">Compare Runs</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <RunHeader label="A" snapshot={snapA} />
        <RunHeader label="B" snapshot={snapB} />
      </div>

      <div className="flex gap-4">
        {/* Node list */}
        <div className="w-56 flex-shrink-0">
          <h2 className="text-sm font-semibold mb-2">Nodes</h2>
          <div className="space-y-1">
            {sharedNodes.map((nodeId) => (
              <button
                key={nodeId}
                className={`w-full text-left px-2 py-1 text-xs rounded ${
                  selectedNode === nodeId ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "hover:bg-[var(--muted)]"
                }`}
                onClick={() => setSelectedNode(nodeId)}
              >
                {nodeId}
              </button>
            ))}
            {sharedNodes.length === 0 && (
              <p className="text-xs text-[var(--muted-foreground)]">No shared nodes.</p>
            )}
          </div>
        </div>

        {/* Side-by-side outputs */}
        <div className="flex-1 grid grid-cols-2 gap-4 min-w-0">
          <OutputPane label="A" agent={agentA} />
          <OutputPane label="B" agent={agentB} />
        </div>
      </div>
    </div>
  );
}

function RunHeader({ label, snapshot }: { label: string; snapshot: RunSnapshot }) {
  const concept =
    typeof snapshot.run.input === "object" && snapshot.run.input && typeof (snapshot.run.input as Record<string, unknown>).game_concept === "string"
      ? (snapshot.run.input as Record<string, string>).game_concept
      : "";
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[var(--muted-foreground)]">Run {label}</p>
          <Link href={`/runs/${snapshot.run.id}`} className="font-mono text-xs hover:underline">
            {snapshot.run.id.slice(0, 8)}…
          </Link>
          {concept && <p className="mt-1 text-sm">{concept}</p>}
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            {snapshot.run.status} · {snapshot.run.totalTokens.toLocaleString()} tok · ${parseFloat(snapshot.run.costUsd).toFixed(4)}
          </p>
        </div>
      </div>
    </Card>
  );
}

function OutputPane({ label, agent }: { label: string; agent: AgentExec | null }) {
  if (!agent) {
    return (
      <Card className="min-h-[200px]">
        <p className="text-xs text-[var(--muted-foreground)]">Run {label}: no matching node execution.</p>
      </Card>
    );
  }
  const content = agent.output?.content ?? "";
  return (
    <Card className="min-w-0">
      <div className="mb-2 flex items-center justify-between text-xs text-[var(--muted-foreground)]">
        <span>Run {label} · <span className="capitalize">{agent.status}</span></span>
        <span>{agent.totalTokens.toLocaleString()} tok · ${parseFloat(agent.costUsd).toFixed(4)}</span>
      </div>
      <pre className="rounded bg-[var(--muted)] p-3 text-xs overflow-auto max-h-[70vh] whitespace-pre-wrap break-words">
        {content || "(empty)"}
      </pre>
    </Card>
  );
}
