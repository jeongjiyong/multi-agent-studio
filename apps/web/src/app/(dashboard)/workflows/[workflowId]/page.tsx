"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const WorkflowBuilder = dynamic(
  () => import("@/components/workflow-builder/canvas").then((m) => ({ default: m.WorkflowBuilder })),
  { ssr: false, loading: () => <p className="p-8 text-[var(--muted-foreground)]">Loading editor...</p> },
);

export default function WorkflowEditorPage() {
  const params = useParams();
  const workflowId = params.workflowId as string;

  return (
    <div className="-m-8">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-3">
        <div className="flex items-center gap-4">
          <Link href="/workflows">
            <Button variant="ghost" size="sm">&larr; Back</Button>
          </Link>
          <h1 className="text-lg font-bold">Workflow Editor</h1>
        </div>
      </div>
      <WorkflowBuilder workflowId={workflowId} />
    </div>
  );
}
