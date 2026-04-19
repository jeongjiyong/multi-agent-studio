"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api-client";

interface RerunDialogProps {
  workflowId: string;
  originalInput: Record<string, unknown>;
  title?: string;
  resumeFrom?: { runId: string; nodeId: string };
  onClose: () => void;
}

interface RunRow { id: string }

export function RerunDialog({ workflowId, originalInput, title, resumeFrom, onClose }: RerunDialogProps) {
  const router = useRouter();
  const [concept, setConcept] = useState(
    typeof originalInput.game_concept === "string" ? originalInput.game_concept : "",
  );
  const [notes, setNotes] = useState(
    typeof originalInput.refinement_notes === "string" ? originalInput.refinement_notes : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const input: Record<string, unknown> = { ...originalInput };
      if (concept.trim()) input.game_concept = concept.trim();
      if (notes.trim()) input.refinement_notes = notes.trim();
      else delete input.refinement_notes;

      let created: RunRow;
      if (resumeFrom) {
        created = await api.post<RunRow>(
          `/api/v1/runs/${resumeFrom.runId}/resume-from/${encodeURIComponent(resumeFrom.nodeId)}`,
          { input },
        );
      } else {
        created = await api.post<RunRow>(`/api/v1/workflows/${workflowId}/runs`, { input });
      }
      router.push(`/runs/${created.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="w-[640px] max-w-[90vw] rounded-lg bg-[var(--background)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">{title ?? (resumeFrom ? "Resume from node" : "Rerun workflow")}</h2>
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
          {resumeFrom
            ? `Starts a new run that reuses all upstream outputs from the original run, re-executing from node "${resumeFrom.nodeId}".`
            : "Creates a new run on the same workflow. Adjust the concept or add refinement notes to steer agents."}
        </p>

        <div className="mt-4 space-y-4">
          <div className="space-y-1">
            <Label htmlFor="concept">game_concept</Label>
            <textarea
              id="concept"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              className="w-full rounded border border-[var(--border)] bg-[var(--background)] p-2 text-sm min-h-[70px] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
              placeholder="snappy one-button dodge game…"
              disabled={busy}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="notes">refinement_notes (optional)</Label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded border border-[var(--border)] bg-[var(--background)] p-2 text-sm min-h-[100px] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
              placeholder={'e.g. "audio.ts osc() must have default params for all args; add touch-action:none to canvas; iOS AudioContext unlock on touchstart"'}
              disabled={busy}
            />
            <p className="text-[11px] text-[var(--muted-foreground)]">
              Agents see this in their context. Use it to fix specific issues surfaced by QA or Director.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded bg-red-50 p-3 text-xs text-red-700">{error}</div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button size="sm" onClick={submit} disabled={busy || !concept.trim()}>
            {busy ? "Starting..." : resumeFrom ? "Resume" : "Start new run"}
          </Button>
        </div>
      </div>
    </div>
  );
}
