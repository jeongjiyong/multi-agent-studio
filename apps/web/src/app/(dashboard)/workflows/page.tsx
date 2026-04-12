"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api-client";

interface Workflow {
  id: string;
  name: string;
  description?: string;
  version: number;
  isPublished: boolean;
  createdAt: string;
}

export default function WorkflowsPage() {
  const router = useRouter();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [projectId, setProjectId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const orgs = await api.get<{ id: string }[]>("/api/v1/organizations");
      if (orgs.length > 0) {
        const projects = await api.get<{ id: string }[]>(
          `/api/v1/organizations/${orgs[0].id}/projects`,
        );
        if (projects.length > 0) {
          setProjectId(projects[0].id);
          const wfList = await api.get<Workflow[]>(
            `/api/v1/projects/${projects[0].id}/workflows`,
          );
          setWorkflows(wfList);
        }
      }
    } catch {
      // API not connected or no data yet
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(wfId: string) {
    try {
      await api.delete(`/api/v1/workflows/${wfId}`);
      setWorkflows(workflows.filter((w) => w.id !== wfId));
    } catch {
      // handle error
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Workflows</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Build multi-agent collaboration flows with the visual editor.
          </p>
        </div>
        <Button disabled={!projectId} onClick={() => setShowNewForm(true)}>
          New Workflow
        </Button>
      </div>

      {showNewForm && (
        <Card className="mt-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!projectId || !newName.trim()) return;
              setCreating(true);
              try {
                const wf = await api.post<{ id: string }>(`/api/v1/projects/${projectId}/workflows`, {
                  name: newName.trim(),
                  description: newDesc.trim() || undefined,
                });
                router.push(`/workflows/${wf.id}`);
              } catch {
                setCreating(false);
              }
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label htmlFor="wf-name">Workflow Name *</Label>
              <Input
                id="wf-name"
                placeholder="e.g. Code Review Pipeline"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wf-desc">Description (optional)</Label>
              <Input
                id="wf-desc"
                placeholder="e.g. PM analyzes requirements, developers implement, reviewer checks"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={creating || !newName.trim()}>
                {creating ? "Creating..." : "Create & Open Editor"}
              </Button>
              <Button type="button" variant="outline" onClick={() => { setShowNewForm(false); setNewName(""); setNewDesc(""); }}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <p className="mt-8 text-[var(--muted-foreground)]">Loading...</p>
      ) : workflows.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-[var(--muted-foreground)]">
            No workflows yet. Create your first workflow to get started.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {workflows.map((wf) => (
            <Card key={wf.id} className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">{wf.name}</h3>
                {wf.description && (
                  <p className="text-sm text-[var(--muted-foreground)]">
                    {wf.description.slice(0, 100)}
                    {wf.description.length > 100 ? "..." : ""}
                  </p>
                )}
                <span className="mt-1 inline-block rounded bg-[var(--muted)] px-2 py-0.5 text-xs">
                  v{wf.version}
                </span>
              </div>
              <div className="flex gap-2">
                <Link href={`/workflows/${wf.id}`}>
                  <Button variant="outline" size="sm">
                    Edit
                  </Button>
                </Link>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(wf.id)}
                >
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
