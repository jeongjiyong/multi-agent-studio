import { sql } from "drizzle-orm";
import { db } from "./index.js";

export async function runMigrations() {
  console.log("Running database migrations...");

  // Create enums
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE user_role AS ENUM ('owner', 'admin', 'editor', 'viewer');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE node_type AS ENUM ('agent', 'condition', 'human_gate', 'fan_out', 'fan_in', 'loop', 'tool_call', 'start', 'end', 'sub_workflow');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE tool_type AS ENUM ('builtin', 'mcp', 'openapi', 'custom_function');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE llm_provider AS ENUM ('openai', 'anthropic', 'google', 'ollama', 'azure_openai', 'claude_cli', 'custom');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE run_status AS ENUM ('pending', 'running', 'paused', 'completed', 'failed', 'cancelled');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE agent_status AS ENUM ('pending', 'running', 'waiting_tool', 'waiting_human', 'completed', 'failed');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE message_type AS ENUM ('data', 'request', 'response', 'escalation', 'proposal', 'accept', 'reject');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE memory_scope AS ENUM ('global', 'role', 'run');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `);

  // Create tables
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS organizations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(100) NOT NULL UNIQUE,
      settings JSONB NOT NULL DEFAULT '{}',
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      updated_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id),
      email VARCHAR(255) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      avatar_url VARCHAR(500),
      role user_role NOT NULL DEFAULT 'editor',
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS projects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id),
      name VARCHAR(255) NOT NULL,
      description TEXT,
      settings JSONB NOT NULL DEFAULT '{}',
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      updated_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS role_definitions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id),
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(100) NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      persona TEXT NOT NULL,
      system_prompt TEXT NOT NULL,
      model_config JSONB NOT NULL,
      tool_permissions JSONB NOT NULL DEFAULT '[]',
      behavior_rules JSONB NOT NULL DEFAULT '{}',
      output_schema JSONB,
      input_schema JSONB,
      memory_config JSONB NOT NULL DEFAULT '{"scope":"run","vectorStore":false}',
      metadata JSONB NOT NULL DEFAULT '{}',
      is_published BOOLEAN NOT NULL DEFAULT false,
      created_by UUID NOT NULL REFERENCES users(id),
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      updated_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS workflow_definitions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id),
      name VARCHAR(255) NOT NULL,
      description TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      graph JSONB NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
      variables JSONB NOT NULL DEFAULT '{}',
      trigger_config JSONB,
      settings JSONB NOT NULL DEFAULT '{}',
      is_published BOOLEAN NOT NULL DEFAULT false,
      created_by UUID NOT NULL REFERENCES users(id),
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      updated_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS tool_definitions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID REFERENCES projects(id),
      name VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      type tool_type NOT NULL,
      spec JSONB NOT NULL,
      auth_config JSONB,
      sandbox_config JSONB NOT NULL DEFAULT '{"timeoutMs":30000,"networkAllowed":false,"maxMemoryMb":256}',
      is_enabled BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS workflow_runs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      workflow_id UUID NOT NULL REFERENCES workflow_definitions(id),
      workflow_version INTEGER NOT NULL,
      status run_status NOT NULL DEFAULT 'pending',
      input JSONB NOT NULL DEFAULT '{}',
      output JSONB,
      context JSONB NOT NULL DEFAULT '{}',
      cost_usd DECIMAL(10,6) NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      started_at TIMESTAMP,
      completed_at TIMESTAMP,
      error JSONB,
      triggered_by UUID NOT NULL REFERENCES users(id),
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS agent_executions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      run_id UUID NOT NULL REFERENCES workflow_runs(id),
      node_id VARCHAR(255) NOT NULL,
      role_id UUID NOT NULL REFERENCES role_definitions(id),
      status agent_status NOT NULL DEFAULT 'pending',
      input JSONB NOT NULL DEFAULT '{}',
      output JSONB,
      scratch_memory JSONB NOT NULL DEFAULT '{}',
      llm_calls JSONB NOT NULL DEFAULT '[]',
      tool_calls JSONB NOT NULL DEFAULT '[]',
      messages JSONB NOT NULL DEFAULT '[]',
      cost_usd DECIMAL(10,6) NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      started_at TIMESTAMP,
      completed_at TIMESTAMP,
      error JSONB
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS agent_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      run_id UUID NOT NULL REFERENCES workflow_runs(id),
      sender_agent_id UUID REFERENCES agent_executions(id),
      receiver_agent_id UUID REFERENCES agent_executions(id),
      channel VARCHAR(255) NOT NULL,
      type message_type NOT NULL,
      payload JSONB NOT NULL DEFAULT '{}',
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS llm_provider_configs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id),
      provider llm_provider NOT NULL,
      display_name VARCHAR(255) NOT NULL,
      base_url VARCHAR(500),
      api_key_encrypted TEXT NOT NULL,
      models JSONB NOT NULL DEFAULT '[]',
      rate_limits JSONB NOT NULL DEFAULT '{"requestsPerMin":60,"tokensPerMin":100000}',
      is_enabled BOOLEAN NOT NULL DEFAULT true,
      priority INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS api_keys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id),
      name VARCHAR(255) NOT NULL,
      key_hash VARCHAR(255) NOT NULL,
      key_prefix VARCHAR(8) NOT NULL,
      scopes JSONB NOT NULL DEFAULT '[]',
      expires_at TIMESTAMP,
      last_used_at TIMESTAMP,
      created_by UUID NOT NULL REFERENCES users(id),
      created_at TIMESTAMP NOT NULL DEFAULT now()
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS agent_memory (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL REFERENCES projects(id),
      role_id UUID REFERENCES role_definitions(id),
      scope memory_scope NOT NULL,
      run_id UUID REFERENCES workflow_runs(id),
      content TEXT NOT NULL,
      metadata JSONB NOT NULL DEFAULT '{}',
      created_at TIMESTAMP NOT NULL DEFAULT now(),
      expires_at TIMESTAMP
    )
  `);

  console.log("Database migrations completed successfully.");
}
