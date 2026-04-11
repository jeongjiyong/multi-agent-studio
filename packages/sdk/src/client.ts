/**
 * Multi-Agent Studio SDK Client
 *
 * Usage:
 *   import { MASClient } from "@mas/sdk";
 *   const client = new MASClient({ baseUrl: "http://localhost:4000", apiKey: "..." });
 *   const roles = await client.roles.list(projectId);
 */

interface ClientConfig {
  baseUrl: string;
  apiKey?: string;
  accessToken?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

async function request<T>(config: ClientConfig, path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (config.accessToken) headers["Authorization"] = `Bearer ${config.accessToken}`;
  else if (config.apiKey) headers["Authorization"] = `Bearer ${config.apiKey}`;

  const res = await fetch(`${config.baseUrl}${path}`, { ...options, headers });
  const json = (await res.json()) as ApiResponse<T>;

  if (!res.ok || !json.success) {
    throw new Error(json.error?.message || `Request failed: ${res.status}`);
  }
  return json.data as T;
}

// ─── Sub-clients ─────────────────────────────────

class AuthClient {
  constructor(private config: ClientConfig) {}

  async login(email: string, password: string) {
    const data = await request<{ accessToken: string; refreshToken: string; user: Record<string, unknown> }>(
      this.config, "/api/v1/auth/login", { method: "POST", body: JSON.stringify({ email, password }) },
    );
    this.config.accessToken = data.accessToken;
    return data;
  }

  async register(email: string, password: string, name: string, organizationName: string) {
    const data = await request<{ accessToken: string; refreshToken: string; user: Record<string, unknown>; organization: Record<string, unknown> }>(
      this.config, "/api/v1/auth/register", { method: "POST", body: JSON.stringify({ email, password, name, organizationName }) },
    );
    this.config.accessToken = data.accessToken;
    return data;
  }
}

class ProjectsClient {
  constructor(private config: ClientConfig) {}

  list(orgId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/organizations/${orgId}/projects`);
  }
  create(orgId: string, data: { name: string; description?: string }) {
    return request<Record<string, unknown>>(this.config, `/api/v1/organizations/${orgId}/projects`, { method: "POST", body: JSON.stringify(data) });
  }
  get(projectId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/projects/${projectId}`);
  }
  update(projectId: string, data: Partial<{ name: string; description: string }>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/projects/${projectId}`, { method: "PATCH", body: JSON.stringify(data) });
  }
  delete(projectId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/projects/${projectId}`, { method: "DELETE" });
  }
}

class RolesClient {
  constructor(private config: ClientConfig) {}

  list(projectId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/projects/${projectId}/roles`);
  }
  create(projectId: string, data: Record<string, unknown>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/projects/${projectId}/roles`, { method: "POST", body: JSON.stringify(data) });
  }
  get(roleId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/roles/${roleId}`);
  }
  update(roleId: string, data: Record<string, unknown>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/roles/${roleId}`, { method: "PUT", body: JSON.stringify(data) });
  }
  delete(roleId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/roles/${roleId}`, { method: "DELETE" });
  }
  clone(roleId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/roles/${roleId}/clone`, { method: "POST" });
  }
  test(roleId: string, messages: { role: string; content: string }[]) {
    return request<Record<string, unknown>>(this.config, `/api/v1/roles/${roleId}/test`, { method: "POST", body: JSON.stringify({ messages }) });
  }
}

class WorkflowsClient {
  constructor(private config: ClientConfig) {}

  list(projectId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/projects/${projectId}/workflows`);
  }
  create(projectId: string, data: Record<string, unknown>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/projects/${projectId}/workflows`, { method: "POST", body: JSON.stringify(data) });
  }
  get(workflowId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/workflows/${workflowId}`);
  }
  update(workflowId: string, data: Record<string, unknown>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/workflows/${workflowId}`, { method: "PUT", body: JSON.stringify(data) });
  }
  delete(workflowId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/workflows/${workflowId}`, { method: "DELETE" });
  }
  validate(workflowId: string) {
    return request<{ valid: boolean; errors: string[]; warnings?: string[] }>(this.config, `/api/v1/workflows/${workflowId}/validate`, { method: "POST" });
  }
  export(workflowId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/workflows/${workflowId}/export`, { method: "POST" });
  }
}

class RunsClient {
  constructor(private config: ClientConfig) {}

  start(workflowId: string, input: Record<string, unknown> = {}) {
    return request<Record<string, unknown>>(this.config, `/api/v1/workflows/${workflowId}/runs`, { method: "POST", body: JSON.stringify({ input }) });
  }
  list(workflowId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/workflows/${workflowId}/runs`);
  }
  get(runId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/runs/${runId}`);
  }
  cancel(runId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/runs/${runId}/cancel`, { method: "POST" });
  }
  pause(runId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/runs/${runId}/pause`, { method: "POST" });
  }
  resume(runId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/runs/${runId}/resume`, { method: "POST" });
  }
  agents(runId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/runs/${runId}/agents`);
  }
  messages(runId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/runs/${runId}/messages`);
  }
  submitHumanInput(runId: string, nodeId: string, action: string, data?: Record<string, unknown>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/runs/${runId}/human-input`, { method: "POST", body: JSON.stringify({ nodeId, action, data }) });
  }
}

class ToolsClient {
  constructor(private config: ClientConfig) {}

  list() {
    return request<Record<string, unknown>[]>(this.config, "/api/v1/tools");
  }
  listForProject(projectId: string) {
    return request<Record<string, unknown>[]>(this.config, `/api/v1/projects/${projectId}/tools`);
  }
  create(projectId: string, data: Record<string, unknown>) {
    return request<Record<string, unknown>>(this.config, `/api/v1/projects/${projectId}/tools`, { method: "POST", body: JSON.stringify(data) });
  }
  get(toolId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/tools/${toolId}`);
  }
  delete(toolId: string) {
    return request<Record<string, unknown>>(this.config, `/api/v1/tools/${toolId}`, { method: "DELETE" });
  }
}

class WebhooksClient {
  constructor(private config: ClientConfig) {}

  trigger(workflowId: string, payload: Record<string, unknown> = {}) {
    return request<{ runId: string; status: string }>(this.config, `/api/v1/webhooks/${workflowId}`, { method: "POST", body: JSON.stringify(payload) });
  }
}

// ─── Main Client ─────────────────────────────────

export class MASClient {
  private config: ClientConfig;

  auth: AuthClient;
  projects: ProjectsClient;
  roles: RolesClient;
  workflows: WorkflowsClient;
  runs: RunsClient;
  tools: ToolsClient;
  webhooks: WebhooksClient;

  constructor(options: { baseUrl?: string; apiKey?: string; accessToken?: string }) {
    this.config = {
      baseUrl: options.baseUrl || "http://localhost:4000",
      apiKey: options.apiKey,
      accessToken: options.accessToken,
    };

    this.auth = new AuthClient(this.config);
    this.projects = new ProjectsClient(this.config);
    this.roles = new RolesClient(this.config);
    this.workflows = new WorkflowsClient(this.config);
    this.runs = new RunsClient(this.config);
    this.tools = new ToolsClient(this.config);
    this.webhooks = new WebhooksClient(this.config);
  }
}
