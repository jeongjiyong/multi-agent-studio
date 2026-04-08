"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { RoleForm } from "@/components/role-designer/role-form";
import { SandboxChat } from "@/components/role-designer/sandbox-chat";
import { api } from "@/lib/api-client";

export default function EditRolePage() {
  const params = useParams();
  const roleId = params.roleId as string;
  const [role, setRole] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await api.get<Record<string, unknown>>(`/api/v1/roles/${roleId}`);
        setRole(data);
      } catch { /* empty */ } finally { setLoading(false); }
    }
    load();
  }, [roleId]);

  if (loading) return <p className="text-[var(--muted-foreground)]">Loading...</p>;
  if (!role) return <p className="text-red-600">Role not found.</p>;

  return (
    <div className="flex gap-6">
      <div className="flex-1 max-w-2xl">
        <h1 className="mb-6 text-2xl font-bold">Edit Role: {role.name as string}</h1>
        <RoleForm
          projectId={role.projectId as string}
          initialData={{
            id: role.id as string,
            name: role.name as string,
            persona: role.persona as string,
            systemPrompt: role.systemPrompt as string,
            modelConfig: role.modelConfig as { provider: string; model: string; temperature?: number; maxTokens?: number },
            behaviorRules: role.behaviorRules as { maxTokensPerTurn?: number; forbiddenTopics?: string[] },
          }}
        />
      </div>
      <div className="w-96">
        <h2 className="mb-4 text-lg font-semibold">Test Role</h2>
        <SandboxChat roleId={roleId} />
      </div>
    </div>
  );
}
