import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  boolean,
  integer,
  decimal,
  pgEnum,
} from "drizzle-orm/pg-core";

// ─── Enums ───────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["owner", "admin", "editor", "viewer"]);

export const nodeTypeEnum = pgEnum("node_type", [
  "agent", "condition", "human_gate", "fan_out", "fan_in",
  "loop", "tool_call", "start", "end", "sub_workflow",
]);

export const toolTypeEnum = pgEnum("tool_type", ["builtin", "mcp", "openapi", "custom_function"]);

export const llmProviderEnum = pgEnum("llm_provider", [
  "openai", "anthropic", "google", "ollama", "azure_openai", "claude_cli", "custom",
]);

export const runStatusEnum = pgEnum("run_status", [
  "pending", "running", "paused", "completed", "failed", "cancelled",
]);

export const agentStatusEnum = pgEnum("agent_status", [
  "pending", "running", "waiting_tool", "waiting_human", "completed", "failed",
]);

export const messageTypeEnum = pgEnum("message_type", [
  "data", "request", "response", "escalation", "proposal", "accept", "reject",
]);

export const memoryScopeEnum = pgEnum("memory_scope", ["global", "role", "run"]);

// ─── Organizations ───────────────────────────────

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  settings: jsonb("settings").default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Users ───────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  avatarUrl: varchar("avatar_url", { length: 500 }),
  role: userRoleEnum("role").notNull().default("editor"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Projects ────────────────────────────────────

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  settings: jsonb("settings").default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Role Definitions ────────────────────────────

export const roleDefinitions = pgTable("role_definitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull(),
  version: integer("version").notNull().default(1),
  persona: text("persona").notNull(),
  systemPrompt: text("system_prompt").notNull(),
  modelConfig: jsonb("model_config").notNull(),
  toolPermissions: jsonb("tool_permissions").default([]).notNull(),
  behaviorRules: jsonb("behavior_rules").default({}).notNull(),
  outputSchema: jsonb("output_schema"),
  inputSchema: jsonb("input_schema"),
  memoryConfig: jsonb("memory_config").default({ scope: "run", vectorStore: false }).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Workflow Definitions ────────────────────────

export const workflowDefinitions = pgTable("workflow_definitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  version: integer("version").notNull().default(1),
  graph: jsonb("graph").default({ nodes: [], edges: [] }).notNull(),
  variables: jsonb("variables").default({}).notNull(),
  triggerConfig: jsonb("trigger_config"),
  settings: jsonb("settings").default({}).notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Tool Definitions ────────────────────────────

export const toolDefinitions = pgTable("tool_definitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").references(() => projects.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description").notNull(),
  type: toolTypeEnum("type").notNull(),
  spec: jsonb("spec").notNull(),
  authConfig: jsonb("auth_config"),
  sandboxConfig: jsonb("sandbox_config").default({ timeoutMs: 30000, networkAllowed: false, maxMemoryMb: 256 }).notNull(),
  isEnabled: boolean("is_enabled").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Workflow Runs ───────────────────────────────

export const workflowRuns = pgTable("workflow_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  workflowId: uuid("workflow_id").notNull().references(() => workflowDefinitions.id),
  workflowVersion: integer("workflow_version").notNull(),
  status: runStatusEnum("status").notNull().default("pending"),
  input: jsonb("input").default({}).notNull(),
  output: jsonb("output"),
  context: jsonb("context").default({}).notNull(),
  costUsd: decimal("cost_usd", { precision: 10, scale: 6 }).default("0").notNull(),
  totalTokens: integer("total_tokens").default(0).notNull(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  error: jsonb("error"),
  triggeredBy: uuid("triggered_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  favorite: boolean("favorite").default(false).notNull(),
  note: text("note"),
  parentRunId: uuid("parent_run_id"),
  resumedFromNode: varchar("resumed_from_node", { length: 255 }),
});

// ─── Agent Executions ────────────────────────────

export const agentExecutions = pgTable("agent_executions", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => workflowRuns.id),
  nodeId: varchar("node_id", { length: 255 }).notNull(),
  roleId: uuid("role_id").notNull().references(() => roleDefinitions.id),
  status: agentStatusEnum("status").notNull().default("pending"),
  input: jsonb("input").default({}).notNull(),
  output: jsonb("output"),
  scratchMemory: jsonb("scratch_memory").default({}).notNull(),
  llmCalls: jsonb("llm_calls").default([]).notNull(),
  toolCalls: jsonb("tool_calls").default([]).notNull(),
  messages: jsonb("messages").default([]).notNull(),
  costUsd: decimal("cost_usd", { precision: 10, scale: 6 }).default("0").notNull(),
  totalTokens: integer("total_tokens").default(0).notNull(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  error: jsonb("error"),
});

// ─── Agent Messages ──────────────────────────────

export const agentMessages = pgTable("agent_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id").notNull().references(() => workflowRuns.id),
  senderAgentId: uuid("sender_agent_id").references(() => agentExecutions.id),
  receiverAgentId: uuid("receiver_agent_id").references(() => agentExecutions.id),
  channel: varchar("channel", { length: 255 }).notNull(),
  type: messageTypeEnum("type").notNull(),
  payload: jsonb("payload").default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── LLM Provider Config ─────────────────────────

export const llmProviderConfigs = pgTable("llm_provider_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  provider: llmProviderEnum("provider").notNull(),
  displayName: varchar("display_name", { length: 255 }).notNull(),
  baseUrl: varchar("base_url", { length: 500 }),
  apiKeyEncrypted: text("api_key_encrypted").notNull(),
  models: jsonb("models").default([]).notNull(),
  rateLimits: jsonb("rate_limits").default({ requestsPerMin: 60, tokensPerMin: 100000 }).notNull(),
  isEnabled: boolean("is_enabled").default(true).notNull(),
  priority: integer("priority").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── API Keys ────────────────────────────────────

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  name: varchar("name", { length: 255 }).notNull(),
  keyHash: varchar("key_hash", { length: 255 }).notNull(),
  keyPrefix: varchar("key_prefix", { length: 8 }).notNull(),
  scopes: jsonb("scopes").default([]).notNull(),
  expiresAt: timestamp("expires_at"),
  lastUsedAt: timestamp("last_used_at"),
  createdBy: uuid("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Agent Memory (Vector) ───────────────────────

export const agentMemory = pgTable("agent_memory", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id),
  roleId: uuid("role_id").references(() => roleDefinitions.id),
  scope: memoryScopeEnum("scope").notNull(),
  runId: uuid("run_id").references(() => workflowRuns.id),
  content: text("content").notNull(),
  // embedding: vector("embedding", { dimensions: 1536 }), // Enable when pgvector is ready
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"),
});
