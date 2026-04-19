"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ExportDialog } from "@/components/export-dialog";
import { RerunDialog } from "@/components/rerun-dialog";
import { api } from "@/lib/api-client";

interface Run {
  id: string;
  workflowId: string;
  status: string;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  costUsd: string;
  totalTokens: number;
  startedAt: string | null;
  completedAt: string | null;
}

interface AgentExec {
  id: string;
  nodeId: string;
  roleId: string;
  status: string;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  llmCalls: Record<string, unknown>[];
  costUsd: string;
  totalTokens: number;
  startedAt: string | null;
  completedAt: string | null;
  error: Record<string, unknown> | null;
}

const statusColors: Record<string, string> = {
  pending: "bg-gray-400", running: "bg-blue-500", paused: "bg-yellow-500",
  completed: "bg-green-500", failed: "bg-red-500", cancelled: "bg-gray-500",
  waiting_tool: "bg-yellow-400", waiting_human: "bg-purple-500",
};

export default function RunDetailPage() {
  const params = useParams();
  const runId = params.runId as string;
  const [run, setRun] = useState<Run | null>(null);
  const [agents, setAgents] = useState<AgentExec[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<AgentExec | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingInputs, setPendingInputs] = useState<{ nodeId: string }[]>([]);
  const [nodeInputValues, setNodeInputValues] = useState<Record<string, string>>({});
  const [submittingInput, setSubmittingInput] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [rerunMode, setRerunMode] = useState<null | { resumeNodeId?: string }>(null);

  const loadData = useCallback(async () => {
    try {
      const [runData, agentData] = await Promise.all([
        api.get<Run>(`/api/v1/runs/${runId}`),
        api.get<AgentExec[]>(`/api/v1/runs/${runId}/agents`),
      ]);
      setRun(runData);
      setAgents(agentData);

      // Check for pending inputs when paused
      if (runData.status === "paused") {
        const pending = await api.get<{ nodeId: string }[]>(`/api/v1/runs/${runId}/pending-inputs`);
        setPendingInputs(pending);
      } else {
        setPendingInputs([]);
      }
    } catch { /* empty */ } finally { setLoading(false); }
  }, [runId]);

  useEffect(() => { loadData(); }, [loadData]);

  // Auto-refresh while running
  useEffect(() => {
    if (!run || run.status === "completed" || run.status === "failed" || run.status === "cancelled") return;
    const interval = setInterval(loadData, 3000);
    return () => clearInterval(interval);
  }, [run?.status, loadData]);

  if (loading) return <p className="text-[var(--muted-foreground)]">Loading...</p>;
  if (!run) return <p className="text-red-600">Run not found.</p>;

  const duration = run.startedAt && run.completedAt
    ? Math.round((new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()) / 1000)
    : null;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/runs"><Button variant="ghost" size="sm">&larr; Runs</Button></Link>
          <h1 className="text-2xl font-bold">Run Monitor</h1>
          <div className={`h-3 w-3 rounded-full ${statusColors[run.status]}`} />
          <span className="text-sm font-medium capitalize">{run.status}</span>
        </div>
        <div className="flex gap-2">
          {run.status === "running" && (
            <Button variant="outline" size="sm" onClick={async () => { await api.post(`/api/v1/runs/${runId}/cancel`); loadData(); }}>Cancel</Button>
          )}
          <Button variant="outline" size="sm" onClick={loadData}>Refresh</Button>
          {run.status === "completed" && (
            <Button size="sm" onClick={() => setShowExport(true)}>Export</Button>
          )}
          {(run.status === "completed" || run.status === "failed") && (
            <Button variant="outline" size="sm" onClick={() => setRerunMode({})}>Rerun</Button>
          )}
        </div>
      </div>

      {showExport && <ExportDialog runId={runId} onClose={() => setShowExport(false)} />}
      {rerunMode && (
        <RerunDialog
          workflowId={run.workflowId}
          originalInput={run.input}
          resumeFrom={rerunMode.resumeNodeId ? { runId, nodeId: rerunMode.resumeNodeId } : undefined}
          title={rerunMode.resumeNodeId ? `Resume from "${rerunMode.resumeNodeId}"` : "Rerun with changes"}
          onClose={() => setRerunMode(null)}
        />
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <Card><CardContent className="pt-4">
          <p className="text-xs text-[var(--muted-foreground)]">Status</p>
          <p className="text-lg font-bold capitalize">{run.status}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-[var(--muted-foreground)]">Duration</p>
          <p className="text-lg font-bold">{duration ? `${duration}s` : "..."}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-[var(--muted-foreground)]">Cost</p>
          <p className="text-lg font-bold">${parseFloat(run.costUsd).toFixed(4)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <p className="text-xs text-[var(--muted-foreground)]">Tokens</p>
          <p className="text-lg font-bold">{run.totalTokens.toLocaleString()}</p>
        </CardContent></Card>
      </div>

      {/* Pending Input Requests */}
      {pendingInputs.length > 0 && (
        <div className="mb-6 space-y-3">
          {pendingInputs.map((pending) => (
            <Card key={pending.nodeId} className="border-amber-300 bg-amber-50">
              <CardHeader>
                <CardTitle className="text-amber-800 text-sm">
                  ⏸ Input Required — Node: {pending.nodeId}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor={`input-${pending.nodeId}`} className="text-amber-700">
                      Provide data for this step:
                    </Label>
                    <textarea
                      id={`input-${pending.nodeId}`}
                      className="w-full rounded border border-amber-300 bg-white p-2 text-sm min-h-[80px] focus:outline-none focus:ring-1 focus:ring-amber-500"
                      placeholder="Enter your input for this node..."
                      value={nodeInputValues[pending.nodeId] || ""}
                      onChange={(e) => setNodeInputValues(prev => ({ ...prev, [pending.nodeId]: e.target.value }))}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={submittingInput}
                      onClick={async () => {
                        setSubmittingInput(true);
                        try {
                          await api.post(`/api/v1/runs/${runId}/human-input`, {
                            nodeId: pending.nodeId,
                            action: "submit",
                            data: { userInput: nodeInputValues[pending.nodeId] || "" },
                          });
                          setNodeInputValues(prev => { const n = { ...prev }; delete n[pending.nodeId]; return n; });
                          loadData();
                        } catch { /* empty */ }
                        finally { setSubmittingInput(false); }
                      }}
                    >
                      {submittingInput ? "Submitting..." : "Submit Input"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await api.post(`/api/v1/runs/${runId}/human-input`, {
                          nodeId: pending.nodeId,
                          action: "approve",
                        });
                        loadData();
                      }}
                    >
                      Skip (Approve)
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex gap-6">
        {/* Agent List */}
        <div className="w-80 space-y-2">
          <h2 className="text-sm font-semibold mb-2">Agent Executions ({agents.length})</h2>
          {agents.map(agent => (
            <Card
              key={agent.id}
              className={`cursor-pointer transition-colors ${selectedAgent?.id === agent.id ? "ring-2 ring-[var(--primary)]" : "hover:bg-[var(--muted)]"}`}
              onClick={() => setSelectedAgent(agent)}
            >
              <div className="flex items-center gap-2">
                <div className={`h-2.5 w-2.5 rounded-full ${statusColors[agent.status]}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{agent.nodeId}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {agent.status} | {agent.totalTokens} tokens
                  </p>
                </div>
              </div>
            </Card>
          ))}
          {agents.length === 0 && (
            <p className="text-sm text-[var(--muted-foreground)]">No agent executions yet.</p>
          )}
        </div>

        {/* Agent Detail / CoT Viewer */}
        <div className="flex-1">
          {selectedAgent ? (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Agent: {selectedAgent.nodeId}</CardTitle>
                  {run.status !== "running" && run.status !== "paused" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRerunMode({ resumeNodeId: selectedAgent.nodeId })}
                      title="Start a new run that reuses upstream outputs and re-executes from this node onward."
                    >
                      Resume from here
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-[var(--muted-foreground)]">Status</p>
                    <p className="font-medium capitalize">{selectedAgent.status}</p>
                  </div>
                  <div>
                    <p className="text-[var(--muted-foreground)]">Tokens</p>
                    <p className="font-medium">{selectedAgent.totalTokens}</p>
                  </div>
                  <div>
                    <p className="text-[var(--muted-foreground)]">Cost</p>
                    <p className="font-medium">${parseFloat(selectedAgent.costUsd).toFixed(4)}</p>
                  </div>
                </div>

                {selectedAgent.output && (
                  <div>
                    <h3 className="text-sm font-semibold mb-1">Output (Chain of Thought)</h3>
                    <pre className="rounded-lg bg-[var(--muted)] p-3 text-xs overflow-auto max-h-80 whitespace-pre-wrap">
                      {typeof selectedAgent.output === "object"
                        ? JSON.stringify(selectedAgent.output, null, 2)
                        : String(selectedAgent.output)}
                    </pre>
                  </div>
                )}

                {selectedAgent.error && (
                  <div>
                    <h3 className="text-sm font-semibold mb-1 text-red-600">Error</h3>
                    <pre className="rounded-lg bg-red-50 p-3 text-xs text-red-700 overflow-auto">
                      {JSON.stringify(selectedAgent.error, null, 2)}
                    </pre>
                  </div>
                )}

                {selectedAgent.llmCalls && selectedAgent.llmCalls.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-1">LLM Calls</h3>
                    {selectedAgent.llmCalls.map((call, i) => (
                      <div key={i} className="rounded-lg bg-[var(--muted)] p-2 text-xs mb-1">
                        <span className="font-medium">{(call as Record<string, unknown>).provider}:{(call as Record<string, unknown>).model}</span>
                        {" | "}
                        <span>{JSON.stringify((call as Record<string, unknown>).tokens)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="flex items-center justify-center h-64 text-[var(--muted-foreground)]">
              Select an agent execution to view details
            </div>
          )}
        </div>
      </div>

      {/* Run Output */}
      {run.output && (
        <Card className="mt-6">
          <CardHeader><CardTitle>Workflow Output</CardTitle></CardHeader>
          <CardContent>
            <pre className="rounded-lg bg-[var(--muted)] p-3 text-xs overflow-auto max-h-60 whitespace-pre-wrap">
              {JSON.stringify(run.output, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
