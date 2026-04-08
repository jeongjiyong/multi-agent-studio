"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";

interface Run {
  id: string;
  workflowId: string;
  status: string;
  costUsd: string;
  totalTokens: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

const statusColors: Record<string, string> = {
  pending: "bg-gray-400",
  running: "bg-blue-500",
  paused: "bg-yellow-500",
  completed: "bg-green-500",
  failed: "bg-red-500",
  cancelled: "bg-gray-500",
};

export default function RunsPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRuns();
  }, []);

  async function loadRuns() {
    try {
      const orgs = await api.get<{ id: string }[]>("/api/v1/organizations");
      if (orgs.length > 0) {
        const projects = await api.get<{ id: string }[]>(`/api/v1/organizations/${orgs[0].id}/projects`);
        if (projects.length > 0) {
          const workflows = await api.get<{ id: string }[]>(`/api/v1/projects/${projects[0].id}/workflows`);
          const allRuns: Run[] = [];
          for (const wf of workflows) {
            const wfRuns = await api.get<Run[]>(`/api/v1/workflows/${wf.id}/runs`);
            allRuns.push(...wfRuns);
          }
          allRuns.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setRuns(allRuns);
        }
      }
    } catch { /* empty */ } finally { setLoading(false); }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Runs</h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">Monitor and manage workflow executions.</p>

      {loading ? (
        <p className="mt-8 text-[var(--muted-foreground)]">Loading...</p>
      ) : runs.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-[var(--muted-foreground)]">No runs yet. Execute a workflow to see results here.</p>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {runs.map((run) => (
            <Link key={run.id} href={`/runs/${run.id}`}>
            <Card className="flex items-center justify-between hover:bg-[var(--muted)] transition-colors cursor-pointer">
              <div className="flex items-center gap-3">
                <div className={`h-3 w-3 rounded-full ${statusColors[run.status] || "bg-gray-400"}`} />
                <div>
                  <p className="text-sm font-medium">{run.id.slice(0, 8)}...</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Status: {run.status} | Tokens: {run.totalTokens} | Cost: ${parseFloat(run.costUsd).toFixed(4)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--muted-foreground)]">
                  {run.startedAt ? new Date(run.startedAt).toLocaleString() : "Pending"}
                </span>
                {run.status === "running" && (
                  <Button variant="outline" size="sm" onClick={async () => {
                    await api.post(`/api/v1/runs/${run.id}/cancel`);
                    loadRuns();
                  }}>Cancel</Button>
                )}
              </div>
            </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
