import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { workflowDefinitions } from "../db/schema.js";
import * as runEngine from "./run-engine.service.js";

// ─── In-memory schedule store (replace with BullMQ repeatable jobs in production) ───

interface ScheduleEntry {
  workflowId: string;
  userId: string;
  cron: string;
  intervalMs: number;
  timer: ReturnType<typeof setInterval> | null;
  enabled: boolean;
}

const schedules = new Map<string, ScheduleEntry>();

// ─── Webhook triggers ────────────────────────────

export async function handleWebhook(workflowId: string, payload: Record<string, unknown>) {
  const [wf] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, workflowId)).limit(1);
  if (!wf) throw new Error("Workflow not found");

  const triggerConfig = wf.triggerConfig as { type: string } | null;
  if (!triggerConfig || triggerConfig.type !== "webhook") {
    throw new Error("Workflow is not configured for webhook triggers");
  }

  // Use the workflow creator as the triggeredBy user
  const run = await runEngine.startRun(workflowId, wf.createdBy, payload);
  return run;
}

// ─── Schedule triggers ───────────────────────────

function parseCronToMs(cron: string): number {
  // Simplified cron-to-interval: supports "every Xm", "every Xh", "every Xd"
  // or raw milliseconds. For real cron, use a library like node-cron.
  const match = cron.match(/^every\s+(\d+)(m|h|d|s)$/i);
  if (match) {
    const val = parseInt(match[1]);
    switch (match[2].toLowerCase()) {
      case "s": return val * 1000;
      case "m": return val * 60 * 1000;
      case "h": return val * 60 * 60 * 1000;
      case "d": return val * 24 * 60 * 60 * 1000;
    }
  }
  // Fallback: treat as milliseconds
  const ms = parseInt(cron);
  return isNaN(ms) ? 3600000 : ms; // default 1 hour
}

export function createSchedule(workflowId: string, userId: string, cron: string) {
  const intervalMs = parseCronToMs(cron);
  const entry: ScheduleEntry = { workflowId, userId, cron, intervalMs, timer: null, enabled: true };

  const timer = setInterval(async () => {
    if (!entry.enabled) return;
    try {
      await runEngine.startRun(workflowId, userId, { trigger: "schedule", cron });
      console.log(`[Schedule] Triggered workflow ${workflowId}`);
    } catch (err) {
      console.error(`[Schedule] Failed to trigger ${workflowId}:`, err);
    }
  }, intervalMs);

  entry.timer = timer;
  schedules.set(workflowId, entry);

  return { workflowId, cron, intervalMs, enabled: true };
}

export function removeSchedule(workflowId: string) {
  const entry = schedules.get(workflowId);
  if (entry?.timer) clearInterval(entry.timer);
  schedules.delete(workflowId);
}

export function listSchedules() {
  return Array.from(schedules.entries()).map(([id, entry]) => ({
    workflowId: id,
    cron: entry.cron,
    intervalMs: entry.intervalMs,
    enabled: entry.enabled,
  }));
}

export function toggleSchedule(workflowId: string, enabled: boolean) {
  const entry = schedules.get(workflowId);
  if (entry) entry.enabled = enabled;
  return entry ? { workflowId, enabled } : null;
}
