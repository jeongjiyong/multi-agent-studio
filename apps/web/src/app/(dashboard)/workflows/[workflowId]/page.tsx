"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";

const WorkflowBuilder = dynamic(
  () => import("@/components/workflow-builder/canvas").then((m) => ({ default: m.WorkflowBuilder })),
  { ssr: false, loading: () => <p className="p-8 text-[var(--muted-foreground)]">Loading editor...</p> },
);

export default function WorkflowEditorPage() {
  const params = useParams();
  const workflowId = params.workflowId as string;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const wf = await api.get<{ name: string; description?: string }>(`/api/v1/workflows/${workflowId}`);
        setName(wf.name || "");
        setDescription(wf.description || "");
      } catch { /* empty */ }
    }
    load();
  }, [workflowId]);

  async function saveMeta() {
    setSaving(true);
    try {
      await api.put(`/api/v1/workflows/${workflowId}`, { name, description });
      setEditingName(false);
      setEditingDesc(false);
    } catch { /* empty */ }
    finally { setSaving(false); }
  }

  return (
    <div className="-m-8">
      <div className="border-b border-[var(--border)] px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/workflows">
              <Button variant="ghost" size="sm">&larr; Back</Button>
            </Link>
            <Link href={`/workflows/${workflowId}/runs`}>
              <Button variant="outline" size="sm">Run History</Button>
            </Link>

            {editingName ? (
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={saveMeta}
                onKeyDown={(e) => e.key === "Enter" && saveMeta()}
                className="h-8 w-64 text-lg font-bold"
                autoFocus
              />
            ) : (
              <h1
                className="text-lg font-bold cursor-pointer hover:text-[var(--primary)]"
                onClick={() => setEditingName(true)}
                title="Click to edit name"
              >
                {name || "Untitled Workflow"}
              </h1>
            )}
          </div>
          {saving && <span className="text-xs text-[var(--muted-foreground)]">Saving...</span>}
        </div>

        {editingDesc ? (
          <div className="mt-1 ml-[88px]">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={saveMeta}
              onKeyDown={(e) => e.key === "Enter" && saveMeta()}
              placeholder="Add a description..."
              className="h-7 text-xs"
              autoFocus
            />
          </div>
        ) : (
          <p
            className="mt-1 ml-[88px] text-xs text-[var(--muted-foreground)] cursor-pointer hover:text-[var(--foreground)]"
            onClick={() => setEditingDesc(true)}
            title="Click to edit description"
          >
            {description || "Click to add description..."}
          </p>
        )}
      </div>
      <WorkflowBuilder workflowId={workflowId} />
    </div>
  );
}
