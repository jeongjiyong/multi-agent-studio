#!/usr/bin/env node

/**
 * Multi-Agent Studio CLI
 *
 * Usage:
 *   mas login
 *   mas roles list
 *   mas roles create --file role.json
 *   mas workflows list
 *   mas workflows run <workflowId>
 *   mas runs status <runId>
 */

import { MASClient } from "@mas/sdk";
import { readFileSync, existsSync, writeFileSync } from "fs";
import { join } from "path";
import { homedir } from "os";

const CONFIG_PATH = join(homedir(), ".mas", "config.json");

interface CLIConfig {
  baseUrl: string;
  accessToken?: string;
  refreshToken?: string;
  organizationId?: string;
  projectId?: string;
}

function loadConfig(): CLIConfig {
  if (existsSync(CONFIG_PATH)) {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
  }
  return { baseUrl: "http://localhost:4000" };
}

function saveConfig(config: CLIConfig) {
  const dir = join(homedir(), ".mas");
  if (!existsSync(dir)) {
    const { mkdirSync } = require("fs");
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

function getClient(): MASClient {
  const config = loadConfig();
  return new MASClient({ baseUrl: config.baseUrl, accessToken: config.accessToken });
}

function print(data: unknown) {
  console.log(JSON.stringify(data, null, 2));
}

// ─── Commands ────────────────────────────────────

async function login(args: string[]) {
  const config = loadConfig();
  const email = args[0] || process.env.MAS_EMAIL;
  const password = args[1] || process.env.MAS_PASSWORD;

  if (!email || !password) {
    console.error("Usage: mas login <email> <password>");
    console.error("  or set MAS_EMAIL and MAS_PASSWORD env vars");
    process.exit(1);
  }

  const client = new MASClient({ baseUrl: config.baseUrl });
  const result = await client.auth.login(email, password);
  config.accessToken = (result as Record<string, unknown>).accessToken as string;
  config.refreshToken = (result as Record<string, unknown>).refreshToken as string;
  saveConfig(config);
  console.log(`Logged in as ${(result.user as Record<string, unknown>).email}`);
}

async function setProject(args: string[]) {
  const config = loadConfig();
  config.projectId = args[0];
  saveConfig(config);
  console.log(`Project set to ${args[0]}`);
}

async function listRoles() {
  const config = loadConfig();
  if (!config.projectId) { console.error("Set project first: mas project <id>"); process.exit(1); }
  const client = getClient();
  const roles = await client.roles.list(config.projectId);
  console.table(roles.map((r: Record<string, unknown>) => ({
    id: (r.id as string).slice(0, 8),
    name: r.name,
    model: `${(r.modelConfig as Record<string, unknown>)?.provider}:${(r.modelConfig as Record<string, unknown>)?.model}`,
  })));
}

async function createRole(args: string[]) {
  const config = loadConfig();
  if (!config.projectId) { console.error("Set project first: mas project <id>"); process.exit(1); }

  const filePath = args.find(a => a.startsWith("--file="))?.split("=")[1] || args[0];
  if (!filePath || !existsSync(filePath)) { console.error("Usage: mas roles create --file=role.json"); process.exit(1); }

  const data = JSON.parse(readFileSync(filePath, "utf-8"));
  const client = getClient();
  const role = await client.roles.create(config.projectId, data);
  console.log("Role created:", (role as Record<string, unknown>).id);
}

async function listWorkflows() {
  const config = loadConfig();
  if (!config.projectId) { console.error("Set project first: mas project <id>"); process.exit(1); }
  const client = getClient();
  const workflows = await client.workflows.list(config.projectId);
  console.table(workflows.map((w: Record<string, unknown>) => ({
    id: (w.id as string).slice(0, 8),
    name: w.name,
    version: w.version,
  })));
}

async function runWorkflow(args: string[]) {
  const workflowId = args[0];
  if (!workflowId) { console.error("Usage: mas workflows run <workflowId>"); process.exit(1); }

  const inputFile = args.find(a => a.startsWith("--input="))?.split("=")[1];
  const input = inputFile && existsSync(inputFile) ? JSON.parse(readFileSync(inputFile, "utf-8")) : {};

  const client = getClient();
  const run = await client.runs.start(workflowId, input);
  console.log("Run started:", (run as Record<string, unknown>).id);
  console.log("Status:", (run as Record<string, unknown>).status);
}

async function runStatus(args: string[]) {
  const runId = args[0];
  if (!runId) { console.error("Usage: mas runs status <runId>"); process.exit(1); }

  const client = getClient();
  const run = await client.runs.get(runId);
  print(run);
}

async function exportWorkflow(args: string[]) {
  const workflowId = args[0];
  if (!workflowId) { console.error("Usage: mas workflows export <workflowId>"); process.exit(1); }

  const client = getClient();
  const data = await client.workflows.export(workflowId);
  const outFile = args.find(a => a.startsWith("--out="))?.split("=")[1];
  if (outFile) {
    writeFileSync(outFile, JSON.stringify(data, null, 2));
    console.log(`Exported to ${outFile}`);
  } else {
    print(data);
  }
}

async function listTools() {
  const client = getClient();
  const tools = await client.tools.list();
  console.table(tools.map((t: Record<string, unknown>) => ({
    id: (t.id as string).slice(0, 8),
    name: t.name,
    type: t.type,
    enabled: t.isEnabled,
  })));
}

async function showHelp() {
  console.log(`
Multi-Agent Studio CLI (mas)

Commands:
  mas login <email> <password>       Login to MAS
  mas project <projectId>            Set active project
  mas roles list                     List roles
  mas roles create --file=role.json  Create role from JSON file
  mas workflows list                 List workflows
  mas workflows run <id> [--input=file.json]  Run a workflow
  mas workflows export <id> [--out=file.json] Export workflow
  mas runs status <runId>            Get run status
  mas tools list                     List available tools
  mas help                           Show this help

Environment:
  MAS_BASE_URL   API base URL (default: http://localhost:4000)
  MAS_EMAIL      Login email
  MAS_PASSWORD   Login password

Config: ~/.mas/config.json
`);
}

// ─── Main ────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const subCommand = args[1];
  const restArgs = args.slice(2);

  try {
    switch (command) {
      case "login": await login(args.slice(1)); break;
      case "project": await setProject(args.slice(1)); break;
      case "roles":
        if (subCommand === "list") await listRoles();
        else if (subCommand === "create") await createRole(restArgs);
        else showHelp();
        break;
      case "workflows":
        if (subCommand === "list") await listWorkflows();
        else if (subCommand === "run") await runWorkflow(restArgs);
        else if (subCommand === "export") await exportWorkflow(restArgs);
        else showHelp();
        break;
      case "runs":
        if (subCommand === "status") await runStatus(restArgs);
        else showHelp();
        break;
      case "tools":
        if (subCommand === "list") await listTools();
        else showHelp();
        break;
      case "help":
      default:
        await showHelp();
    }
  } catch (err) {
    console.error("Error:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

main();
