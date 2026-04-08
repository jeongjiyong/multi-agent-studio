"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api-client";

interface RunSummary {
  total: number;
  running: number;
  completed: number;
  failed: number;
  totalCost: number;
  totalTokens: number;
}

export default function MonitoringPage() {
  const [summary, setSummary] = useState<RunSummary>({ total: 0, running: 0, completed: 0, failed: 0, totalCost: 0, totalTokens: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSummary();
  }, []);

  async function loadSummary() {
    try {
      const orgs = await api.get<{ id: string }[]>("/api/v1/organizations");
      if (orgs.length > 0) {
        const projects = await api.get<{ id: string }[]>(`/api/v1/organizations/${orgs[0].id}/projects`);
        if (projects.length > 0) {
          const workflows = await api.get<{ id: string }[]>(`/api/v1/projects/${projects[0].id}/workflows`);
          let total = 0, running = 0, completed = 0, failed = 0, totalCost = 0, totalTokens = 0;
          for (const wf of workflows) {
            const runs = await api.get<{ status: string; costUsd: string; totalTokens: number }[]>(`/api/v1/workflows/${wf.id}/runs`);
            for (const r of runs) {
              total++;
              if (r.status === "running") running++;
              if (r.status === "completed") completed++;
              if (r.status === "failed") failed++;
              totalCost += parseFloat(r.costUsd) || 0;
              totalTokens += r.totalTokens || 0;
            }
          }
          setSummary({ total, running, completed, failed, totalCost, totalTokens });
        }
      }
    } catch { /* empty */ } finally { setLoading(false); }
  }

  const kpis = [
    { title: "Total Runs", value: summary.total, color: "text-[var(--foreground)]" },
    { title: "Running", value: summary.running, color: "text-blue-600" },
    { title: "Completed", value: summary.completed, color: "text-green-600" },
    { title: "Failed", value: summary.failed, color: "text-red-600" },
    { title: "Total Cost", value: `$${summary.totalCost.toFixed(4)}`, color: "text-[var(--foreground)]" },
    { title: "Total Tokens", value: summary.totalTokens.toLocaleString(), color: "text-[var(--foreground)]" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold">Monitoring</h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">Real-time dashboard with cost tracking and run metrics.</p>

      {loading ? (
        <p className="mt-8 text-[var(--muted-foreground)]">Loading...</p>
      ) : (
        <div className="mt-6 grid grid-cols-3 gap-4">
          {kpis.map((kpi) => (
            <Card key={kpi.title}>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-[var(--muted-foreground)]">{kpi.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className={`text-3xl font-bold ${kpi.color}`}>{kpi.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
