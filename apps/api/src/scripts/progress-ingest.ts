/**
 * Ingest docs/progress/*.md into agent_memory as embedded progress notes.
 *
 * Usage:
 *   pnpm --filter @mas/api progress:ingest
 *   pnpm --filter @mas/api progress:ingest path/to/one.md
 *   pnpm --filter @mas/api progress:ingest --project <uuid>
 *
 * Exit codes: 0 ok, 1 failure.
 */

import { resolve, isAbsolute } from "path";
import { existsSync, statSync } from "fs";
import { runMigrations } from "../db/migrate.js";
import {
  ingestMarkdownFile,
  ingestProgressDir,
  resolveDefaultProjectId,
  progressStats,
} from "../services/progress.service.js";

function parseArgs(argv: string[]) {
  const args = { project: undefined as string | undefined, target: undefined as string | undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--project" || a === "-p") args.project = argv[++i];
    else if (!a.startsWith("-") && !args.target) args.target = a;
  }
  return args;
}

const REPO_ROOT = resolve(process.cwd(), "../..");
const DEFAULT_DIR = resolve(REPO_ROOT, "docs/progress");

async function main() {
  const { project, target } = parseArgs(process.argv.slice(2));

  await runMigrations();
  const projectId = await resolveDefaultProjectId(project);

  const absTarget = target
    ? (isAbsolute(target) ? target : resolve(process.cwd(), target))
    : DEFAULT_DIR;

  if (!existsSync(absTarget)) {
    console.error(`Path not found: ${absTarget}`);
    process.exit(1);
  }

  const st = statSync(absTarget);
  let results: Awaited<ReturnType<typeof ingestMarkdownFile>>[];
  let pruned: string[] = [];
  if (st.isDirectory()) {
    const dirResult = await ingestProgressDir(projectId, absTarget, REPO_ROOT);
    results = dirResult.files;
    pruned = dirResult.prunedFiles;
  } else {
    results = [await ingestMarkdownFile(projectId, absTarget, REPO_ROOT)];
  }

  if (results.length === 0 && pruned.length === 0) {
    console.log("No markdown files found.");
    return;
  }

  if (pruned.length > 0) {
    console.log("Pruned stale progress notes (file removed from disk):");
    for (const f of pruned) console.log(`  ✗ ${f}`);
  }
  if (results.length > 0) {
    console.log("Ingested progress notes:");
    for (const r of results) {
      console.log(`  ✓ ${r.file} — ${r.chunksUpserted} chunk(s)  [${r.embedModel}]`);
    }
  }
  const stats = await progressStats(projectId);
  console.log(`\nProject ${projectId}: ${stats.totalChunks} chunk(s) across ${stats.totalFiles} file(s).`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
