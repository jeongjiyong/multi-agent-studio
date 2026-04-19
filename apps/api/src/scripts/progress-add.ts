/**
 * Scaffold a new progress note in docs/progress/ with today's date.
 *
 * Usage:
 *   pnpm --filter @mas/api progress:add "BullMQ worker wiring plan"
 *   → creates docs/progress/2026-04-19-bullmq-worker-wiring-plan.md
 *
 * Prints the path so editors can open it directly.
 */

import { resolve } from "path";
import { mkdirSync, writeFileSync, existsSync } from "fs";

const REPO_ROOT = resolve(process.cwd(), "../..");
const PROGRESS_DIR = resolve(REPO_ROOT, "docs/progress");

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function main() {
  const title = process.argv.slice(2).join(" ").trim();
  if (!title) {
    console.error('Usage: pnpm --filter @mas/api progress:add "<title>"');
    process.exit(2);
  }

  mkdirSync(PROGRESS_DIR, { recursive: true });
  const filename = `${today()}-${slugify(title)}.md`;
  const absPath = resolve(PROGRESS_DIR, filename);

  if (existsSync(absPath)) {
    console.log(`Already exists: ${absPath}`);
    return;
  }

  const body = `# ${title}

_Date: ${today()}_

## Context

(왜 이 작업을 하는가? 배경/동기)

## Decision

(어떤 방향으로 결정했나? 대안과 tradeoff)

## Status

(현재 상태: in_progress | done | blocked | abandoned)

## Next

(다음에 이어서 할 일 — 구체적으로)
`;

  writeFileSync(absPath, body, "utf-8");
  console.log(`Created: ${absPath}`);
  console.log(`Run: pnpm --filter @mas/api progress:ingest`);
}

main();
