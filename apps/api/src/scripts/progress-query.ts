/**
 * Semantic search over stored progress notes.
 *
 * Usage:
 *   pnpm --filter @mas/api progress:query "BullMQ 상태"
 *   pnpm --filter @mas/api progress:query -k 10 "pgvector"
 *   pnpm --filter @mas/api progress:query --project <uuid> "auth"
 *   pnpm --filter @mas/api progress:query --json "query"
 */

import { runMigrations } from "../db/migrate.js";
import { queryProgress, resolveDefaultProjectId } from "../services/progress.service.js";

function parseArgs(argv: string[]) {
  const args = { project: undefined as string | undefined, k: 5, json: false, query: "" };
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--project" || a === "-p") args.project = argv[++i];
    else if (a === "-k" || a === "--limit") args.k = parseInt(argv[++i], 10) || 5;
    else if (a === "--json") args.json = true;
    else rest.push(a);
  }
  args.query = rest.join(" ").trim();
  return args;
}

async function main() {
  const { project, k, json, query } = parseArgs(process.argv.slice(2));
  if (!query) {
    console.error('Usage: pnpm --filter @mas/api progress:query "<query text>"');
    process.exit(2);
  }

  await runMigrations();
  const projectId = await resolveDefaultProjectId(project);
  const hits = await queryProgress(projectId, query, k);

  if (json) {
    console.log(JSON.stringify(hits, null, 2));
    return;
  }

  if (hits.length === 0) {
    console.log(`No progress notes matched "${query}". Run progress:ingest first?`);
    return;
  }

  console.log(`Top ${hits.length} result(s) for: "${query}"\n`);
  for (const [i, h] of hits.entries()) {
    const pct = (h.score * 100).toFixed(1);
    const head = h.title ? `${h.title} — ${h.section}` : h.section;
    console.log(`${i + 1}. [${pct}%] ${head}`);
    console.log(`   ${h.file}`);
    const snippet = h.content.replace(/\s+/g, " ").slice(0, 240);
    console.log(`   ${snippet}${h.content.length > 240 ? "…" : ""}\n`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
