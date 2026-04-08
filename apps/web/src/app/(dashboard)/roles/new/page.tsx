"use client";

import { useState, useEffect } from "react";
import { RoleForm } from "@/components/role-designer/role-form";
import { api } from "@/lib/api-client";

export default function NewRolePage() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const orgs = await api.get<{ id: string }[]>("/api/v1/organizations");
        if (orgs.length > 0) {
          const projects = await api.get<{ id: string }[]>(
            `/api/v1/organizations/${orgs[0].id}/projects`,
          );
          if (projects.length > 0) {
            setProjectId(projects[0].id);
          } else {
            // Auto-create a default project
            const project = await api.post<{ id: string }>(
              `/api/v1/organizations/${orgs[0].id}/projects`,
              { name: "Default Project" },
            );
            setProjectId(project.id);
          }
        }
      } catch {
        // handle error
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <p className="text-[var(--muted-foreground)]">Loading...</p>;
  if (!projectId) return <p className="text-red-600">No project found. Please create one first.</p>;

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold">Create New Role</h1>
      <RoleForm projectId={projectId} />
    </div>
  );
}
