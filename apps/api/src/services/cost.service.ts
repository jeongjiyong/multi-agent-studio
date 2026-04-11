import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { workflowRuns, agentExecutions } from "../db/schema.js";

// ─── Budget configuration (in-memory for MVP) ───

interface BudgetConfig {
  maxCostPerRun: number;      // USD
  maxCostPerDay: number;      // USD
  maxTokensPerRun: number;
  alertThresholdPercent: number; // e.g., 80 means alert at 80% of budget
}

const budgets = new Map<string, BudgetConfig>();

const DEFAULT_BUDGET: BudgetConfig = {
  maxCostPerRun: 10,
  maxCostPerDay: 100,
  maxTokensPerRun: 1_000_000,
  alertThresholdPercent: 80,
};

export function setBudget(orgId: string, config: Partial<BudgetConfig>) {
  const existing = budgets.get(orgId) || { ...DEFAULT_BUDGET };
  budgets.set(orgId, { ...existing, ...config });
  return budgets.get(orgId);
}

export function getBudget(orgId: string): BudgetConfig {
  return budgets.get(orgId) || { ...DEFAULT_BUDGET };
}

// ─── Cost checking ───────────────────────────────

export interface CostAlert {
  type: "warning" | "exceeded";
  message: string;
  currentCost: number;
  limit: number;
}

export async function checkRunBudget(runId: string, orgId: string): Promise<CostAlert | null> {
  const budget = getBudget(orgId);
  const [run] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  if (!run) return null;

  const runCost = parseFloat(String(run.costUsd)) || 0;

  if (runCost >= budget.maxCostPerRun) {
    return { type: "exceeded", message: `Run cost ($${runCost.toFixed(4)}) exceeded limit ($${budget.maxCostPerRun})`, currentCost: runCost, limit: budget.maxCostPerRun };
  }

  const threshold = budget.maxCostPerRun * (budget.alertThresholdPercent / 100);
  if (runCost >= threshold) {
    return { type: "warning", message: `Run cost ($${runCost.toFixed(4)}) reached ${budget.alertThresholdPercent}% of limit ($${budget.maxCostPerRun})`, currentCost: runCost, limit: budget.maxCostPerRun };
  }

  return null;
}

export async function getDailyCost(orgId: string): Promise<{ totalCost: number; totalTokens: number; runCount: number }> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const runs = await db.select({
    costUsd: workflowRuns.costUsd,
    totalTokens: workflowRuns.totalTokens,
  }).from(workflowRuns).where(
    sql`${workflowRuns.createdAt} >= ${today.toISOString()}`
  );

  let totalCost = 0;
  let totalTokens = 0;
  for (const run of runs) {
    totalCost += parseFloat(String(run.costUsd)) || 0;
    totalTokens += run.totalTokens || 0;
  }

  return { totalCost, totalTokens, runCount: runs.length };
}

export async function getCostReport(orgId: string) {
  const budget = getBudget(orgId);
  const daily = await getDailyCost(orgId);

  return {
    budget,
    daily,
    dailyBudgetUsedPercent: (daily.totalCost / budget.maxCostPerDay) * 100,
    alerts: daily.totalCost >= budget.maxCostPerDay
      ? [{ type: "exceeded" as const, message: `Daily cost limit exceeded: $${daily.totalCost.toFixed(4)} / $${budget.maxCostPerDay}` }]
      : daily.totalCost >= budget.maxCostPerDay * (budget.alertThresholdPercent / 100)
        ? [{ type: "warning" as const, message: `Daily cost at ${((daily.totalCost / budget.maxCostPerDay) * 100).toFixed(0)}% of limit` }]
        : [],
  };
}
