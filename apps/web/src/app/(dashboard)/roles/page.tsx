"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api-client";

interface Role {
  id: string;
  name: string;
  persona: string;
  slug: string;
  modelConfig: { provider: string; model: string };
  isPublished: boolean;
  createdAt: string;
}

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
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
          const roleList = await api.get<Role[]>(
            `/api/v1/projects/${projects[0].id}/roles`,
          );
          setRoles(roleList);
        }
      }
    } catch {
      // API not connected or no data yet
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(roleId: string) {
    try {
      await api.delete(`/api/v1/roles/${roleId}`);
      setRoles(roles.filter((r) => r.id !== roleId));
    } catch {
      // handle error
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Roles</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Define agent roles with persona, tools, and behavior rules.
          </p>
        </div>
        <Link href="/roles/new">
          <Button>New Role</Button>
        </Link>
      </div>

      {loading ? (
        <p className="mt-8 text-[var(--muted-foreground)]">Loading...</p>
      ) : roles.length === 0 ? (
        <Card className="mt-8 text-center">
          <p className="text-[var(--muted-foreground)]">
            No roles yet. Create your first role to get started.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-3">
          {roles.map((role) => (
            <Card key={role.id} className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">{role.name}</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  {role.persona.slice(0, 100)}
                  {role.persona.length > 100 ? "..." : ""}
                </p>
                <div className="mt-1 flex gap-2">
                  <span className="rounded bg-[var(--muted)] px-2 py-0.5 text-xs">
                    {role.modelConfig?.provider}:{role.modelConfig?.model}
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <Link href={`/roles/${role.id}`}>
                  <Button variant="outline" size="sm">
                    Edit
                  </Button>
                </Link>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(role.id)}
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
