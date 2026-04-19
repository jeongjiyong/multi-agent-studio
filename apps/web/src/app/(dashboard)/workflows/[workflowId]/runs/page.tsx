"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExportDialog } from "@/components/export-dialog";
import { RerunDialog } from "@/components/rerun-dialog";
import { api } from "@/lib/api-client";

interface RunVerdicts {
  director?: "APPROVE" | "REQUEST_CHANGES";
  qa?: "SHIP" | "FIX-FIRST";
  blockerCount?: number;
}

interface Run {
  id: string;
  workflowId: string;
  status: string;
  input: Record<string, unknown>;
  costUsd: string;
  totalTokens: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  favorite?: boolean;
  note?: string | null;
  verdicts?: RunVerdicts;
}

const statusColors: Record<string, string> = {
  pending: "bg-gray-400",
  running: "bg-blue-500",
  paused: "bg-yellow-500",
  completed: "bg-green-500",
  failed: "bg-red-500",
  cancelled: "bg-gray-500",
};

export default function WorkflowRunsPage() {
  const params = useParams();
  const router = useRouter();
  const workflowId = params.workflowId as string;

  const [runs, setRuns] = useState<Run[]>([]);
  const [workflowName, setWorkflowName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rerunningRun, setRerunningRun] = useState<Run | null>(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<"recent" | "quality">("recent");

  const load = useCallback(async () => {
    try {
      const [runList, wf] = await Promise.all([
        api.get<Run[]>(`/api/v1/workflows/${workflowId}/runs`),
        api.get<{ name: string }>(`/api/v1/workflows/${workflowId}`).catch(() => ({ name: "" })),
      ]);
      runList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setRuns(runList);
      setWorkflowName(wf.name);
    } catch {
      /* empty */
    } finally {
      setLoading(false);
    }
  }, [workflowId]);

  useEffect(() => {
    load();
  }, [load]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function doCompare() {
    const ids = Array.from(selected);
    if (ids.length !== 2) return;
    router.push(`/workflows/${workflowId}/runs/compare?a=${ids[0]}&b=${ids[1]}`);
  }

  const compareEnabled = selected.size === 2;

  async function toggleFavorite(run: Run) {
    const next = !run.favorite;
    // Optimistic update
    setRuns((prev) => prev.map((r) => (r.id === run.id ? { ...r, favorite: next } : r)));
    try {
      await api.patch(`/api/v1/runs/${run.id}`, { favorite: next });
    } catch {
      setRuns((prev) => prev.map((r) => (r.id === run.id ? { ...r, favorite: run.favorite } : r)));
    }
  }

  function qualityScore(r: Run): number {
    // Higher = better. APPROVE + SHIP + favorite on top.
    let s = 0;
    if (r.favorite) s += 1000;
    if (r.verdicts?.director === "APPROVE") s += 100;
    if (r.verdicts?.qa === "SHIP") s += 100;
    if (r.verdicts?.director === "REQUEST_CHANGES") s -= 50;
    if (r.verdicts?.qa === "FIX-FIRST") s -= 20;
    if (r.verdicts?.blockerCount) s -= r.verdicts.blockerCount * 10;
    return s;
  }

  async function deleteRun(runId: string) {
    const ok = window.confirm("Delete this run and all its agent executions/messages? This cannot be undone.");
    if (!ok) return;
    setDeletingId(runId);
    try {
      await api.delete(`/api/v1/runs/${runId}`);
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(runId);
        return next;
      });
      await load();
    } catch (e) {
      window.alert(`Delete failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <Link href={`/workflows/${workflowId}`}>
          <Button variant="ghost" size="sm">&larr; Workflow</Button>
        </Link>
        <h1 className="text-2xl font-bold">Run History</h1>
      </div>
      <p className="text-sm text-[var(--muted-foreground)]">
        {workflowName ? `Runs of "${workflowName}"` : "Runs for this workflow"} · select two rows to compare outputs.
      </p>

      <div className="mt-4 flex items-center gap-2 flex-wrap">
        <Button size="sm" onClick={doCompare} disabled={!compareEnabled}>
          Compare selected ({selected.size}/2)
        </Button>
        <Button variant="outline" size="sm" onClick={load}>
          Refresh
        </Button>
        <div className="ml-2 flex items-center gap-1 text-xs">
          <span className="text-[var(--muted-foreground)]">Sort:</span>
          <Button variant={sortBy === "recent" ? "default" : "outline"} size="sm" onClick={() => setSortBy("recent")}>Recent</Button>
          <Button variant={sortBy === "quality" ? "default" : "outline"} size="sm" onClick={() => setSortBy("quality")}>Quality</Button>
        </div>
        <label className="ml-2 flex items-center gap-1 text-xs cursor-pointer">
          <input type="checkbox" checked={onlyFavorites} onChange={(e) => setOnlyFavorites(e.target.checked)} className="h-4 w-4" />
          <span>Only favorites</span>
        </label>
      </div>

      {loading ? (
        <p className="mt-8 text-[var(--muted-foreground)]">Loading...</p>
      ) : runs.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-[var(--muted-foreground)]">No runs yet for this workflow.</p>
        </Card>
      ) : (
        <div className="mt-4 space-y-2">
          {runs
            .filter((r) => (onlyFavorites ? r.favorite : true))
            .slice()
            .sort((a, b) => sortBy === "quality" ? qualityScore(b) - qualityScore(a) : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .map((run) => {
            const concept = typeof run.input === "object" && run.input && typeof (run.input as Record<string, unknown>).game_concept === "string"
              ? (run.input as Record<string, string>).game_concept
              : "";
            const duration = run.startedAt && run.completedAt
              ? Math.round((new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()) / 1000)
              : null;
            return (
              <Card key={run.id} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={selected.has(run.id)}
                    onChange={() => toggleSelect(run.id)}
                    className="h-4 w-4"
                  />
                  <button
                    type="button"
                    onClick={() => toggleFavorite(run)}
                    className={`flex-shrink-0 text-lg leading-none ${run.favorite ? "text-amber-400" : "text-[var(--muted-foreground)] opacity-40 hover:opacity-100"}`}
                    title={run.favorite ? "Unfavorite" : "Mark favorite"}
                    aria-label="toggle favorite"
                  >
                    {run.favorite ? "★" : "☆"}
                  </button>
                  <div className={`h-3 w-3 rounded-full flex-shrink-0 ${statusColors[run.status] || "bg-gray-400"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link href={`/runs/${run.id}`} className="font-mono text-xs hover:underline">
                        {run.id.slice(0, 8)}…
                      </Link>
                      {run.verdicts?.director && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${run.verdicts.director === "APPROVE" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                          Dir: {run.verdicts.director === "APPROVE" ? "APPROVE" : "CHANGES"}
                        </span>
                      )}
                      {run.verdicts?.qa && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${run.verdicts.qa === "SHIP" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                          QA: {run.verdicts.qa}{run.verdicts.blockerCount ? ` (${run.verdicts.blockerCount} blk)` : ""}
                        </span>
                      )}
                    </div>
                    {concept && (
                      <p className="mt-0.5 text-sm truncate" title={concept}>{concept}</p>
                    )}
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {run.status} · {run.totalTokens.toLocaleString()} tok · ${parseFloat(run.costUsd).toFixed(4)}
                      {duration !== null && ` · ${duration}s`}
                      {run.startedAt && ` · ${new Date(run.startedAt).toLocaleString()}`}
                    </p>
                  </div>
                </div>
                <div className="flex-shrink-0 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={run.status === "running" || run.status === "paused"}
                    onClick={() => setRerunningRun(run)}
                    title="Start a new run on this workflow using this run's input as a starting point"
                  >
                    Rerun
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={run.status !== "completed"}
                    onClick={() => setExportingId(run.id)}
                  >
                    Export
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={deletingId === run.id || run.status === "running" || run.status === "paused"}
                    onClick={(e) => { e.preventDefault(); deleteRun(run.id); }}
                    title={run.status === "running" || run.status === "paused" ? "Cancel the run first" : "Delete this run"}
                  >
                    {deletingId === run.id ? "Deleting..." : "Delete"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {exportingId && (
        <ExportDialog runId={exportingId} onClose={() => setExportingId(null)} />
      )}
      {rerunningRun && (
        <RerunDialog
          workflowId={workflowId}
          originalInput={rerunningRun.input}
          onClose={() => setRerunningRun(null)}
        />
      )}
    </div>
  );
}
