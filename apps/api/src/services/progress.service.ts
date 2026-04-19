/**
 * Progress RAG Service — stores development progress notes as embedded
 * memories in agent_memory, so both humans and agents can semantically
 * query "what was decided/done on X?".
 *
 * Storage: reuses `agent_memory` table.
 *   metadata.type     = "progress_note"
 *   metadata.file     = relative path of source .md
 *   metadata.section  = H2 heading of the chunk (or "_intro")
 *   metadata.chunk    = ordinal within file
 *   metadata.embedding = number[]  (no schema change needed)
 *   metadata.embedModel = "openai:text-embedding-3-small" | "local:hash-384"
 *   scope             = "global" (project-scoped via projectId)
 */

import { and, eq, sql } from "drizzle-orm";
import { readFileSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";
import { db } from "../db/index.js";
import { agentMemory, projects } from "../db/schema.js";
import { embedText, cosine } from "../lib/embeddings.js";

// ─── Chunking ────────────────────────────────────

export interface Chunk {
  section: string;
  content: string;
  ordinal: number;
}

/**
 * Split markdown by `## H2` headings. Each chunk keeps its heading as
 * `section`. Anything before the first H2 becomes `_intro`. H1 (`# `)
 * is treated as the document title and included in every chunk as a
 * prefix for better retrieval.
 */
export function chunkMarkdown(md: string): { title: string; chunks: Chunk[] } {
  const lines = md.split(/\r?\n/);
  let title = "";
  const chunks: Chunk[] = [];
  let current: { section: string; body: string[] } = { section: "_intro", body: [] };
  let ordinal = 0;

  const push = () => {
    const body = current.body.join("\n").trim();
    if (body.length === 0) return;
    chunks.push({ section: current.section, content: body, ordinal: ordinal++ });
  };

  for (const line of lines) {
    if (line.startsWith("# ") && !title) {
      title = line.replace(/^#\s+/, "").trim();
      continue;
    }
    if (line.startsWith("## ")) {
      push();
      current = { section: line.replace(/^##\s+/, "").trim(), body: [] };
      continue;
    }
    current.body.push(line);
  }
  push();

  return { title, chunks };
}

// ─── Resolve default project ─────────────────────

export async function resolveDefaultProjectId(explicit?: string): Promise<string> {
  if (explicit) return explicit;
  const envId = process.env.PROGRESS_PROJECT_ID;
  if (envId) return envId;
  const [p] = await db
    .select({ id: projects.id })
    .from(projects)
    .orderBy(projects.createdAt)
    .limit(1);
  if (!p) throw new Error("No project found. Start the API server once so the default project is seeded.");
  return p.id;
}

// ─── Ingest ──────────────────────────────────────

export interface IngestFileResult {
  file: string;
  title: string;
  chunksUpserted: number;
  chunksSkipped: number;
  embedModel: string;
}

/**
 * Ingest a single markdown file: chunk, embed, upsert into agent_memory.
 * Upsert strategy: delete existing notes with same metadata.file for
 * this project, then insert fresh — simplest correct behaviour for
 * "edit the file, re-run ingest".
 */
export async function ingestMarkdownFile(
  projectId: string,
  absPath: string,
  repoRoot: string,
): Promise<IngestFileResult> {
  const raw = readFileSync(absPath, "utf-8");
  const { title, chunks } = chunkMarkdown(raw);
  const relPath = relative(repoRoot, absPath).replace(/\\/g, "/");

  // Wipe previous chunks for this file (project-scoped)
  await db.delete(agentMemory).where(
    and(
      eq(agentMemory.projectId, projectId),
      sql`${agentMemory.metadata}->>'type' = 'progress_note'`,
      sql`${agentMemory.metadata}->>'file' = ${relPath}`,
    ),
  );

  let embedModel = "";
  const rows = [];
  for (const chunk of chunks) {
    const textForEmbedding = title ? `${title}\n## ${chunk.section}\n${chunk.content}` : chunk.content;
    const { vector, model } = await embedText(textForEmbedding);
    embedModel = model;
    rows.push({
      projectId,
      scope: "global" as const,
      content: chunk.content,
      metadata: {
        type: "progress_note",
        file: relPath,
        title,
        section: chunk.section,
        chunk: chunk.ordinal,
        embedding: vector,
        embedModel: model,
      },
    });
  }

  if (rows.length > 0) {
    await db.insert(agentMemory).values(rows);
  }

  return {
    file: relPath,
    title,
    chunksUpserted: rows.length,
    chunksSkipped: 0,
    embedModel,
  };
}

function walkMarkdown(dir: string): string[] {
  const out: string[] = [];
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walkMarkdown(p));
    else if (st.isFile() && (name.endsWith(".md") || name.endsWith(".markdown")) && name.toLowerCase() !== "readme.md") {
      out.push(p);
    }
  }
  return out;
}

export interface IngestDirResult {
  files: IngestFileResult[];
  prunedFiles: string[];
}

export async function ingestProgressDir(
  projectId: string,
  absDir: string,
  repoRoot: string,
): Promise<IngestDirResult> {
  const files = walkMarkdown(absDir);
  const currentRel = new Set(files.map((f) => relative(repoRoot, f).replace(/\\/g, "/")));

  // Find stored progress_note files that no longer exist on disk, delete them.
  const stored = await db
    .select({ metadata: agentMemory.metadata })
    .from(agentMemory)
    .where(
      and(
        eq(agentMemory.projectId, projectId),
        sql`${agentMemory.metadata}->>'type' = 'progress_note'`,
      ),
    );
  const storedFiles = new Set<string>();
  for (const r of stored) {
    const f = (r.metadata as Record<string, unknown>).file;
    if (typeof f === "string") storedFiles.add(f);
  }
  const prunedFiles: string[] = [];
  for (const storedFile of storedFiles) {
    if (currentRel.has(storedFile)) continue;
    await db.delete(agentMemory).where(
      and(
        eq(agentMemory.projectId, projectId),
        sql`${agentMemory.metadata}->>'type' = 'progress_note'`,
        sql`${agentMemory.metadata}->>'file' = ${storedFile}`,
      ),
    );
    prunedFiles.push(storedFile);
  }

  const results: IngestFileResult[] = [];
  for (const file of files) {
    results.push(await ingestMarkdownFile(projectId, file, repoRoot));
  }
  return { files: results, prunedFiles };
}

// ─── Query ───────────────────────────────────────

export interface ProgressHit {
  score: number;
  content: string;
  file: string;
  section: string;
  title: string;
  createdAt: Date;
}

export async function queryProgress(
  projectId: string,
  query: string,
  limit = 5,
): Promise<ProgressHit[]> {
  const rows = await db
    .select()
    .from(agentMemory)
    .where(
      and(
        eq(agentMemory.projectId, projectId),
        sql`${agentMemory.metadata}->>'type' = 'progress_note'`,
      ),
    );

  if (rows.length === 0) return [];

  const { vector: qVec } = await embedText(query);

  const scored = rows.map((r) => {
    const meta = r.metadata as Record<string, unknown>;
    const emb = Array.isArray(meta.embedding) ? (meta.embedding as number[]) : null;
    const score = emb ? cosine(qVec, emb) : 0;
    return {
      score,
      content: r.content,
      file: (meta.file as string) || "",
      section: (meta.section as string) || "",
      title: (meta.title as string) || "",
      createdAt: r.createdAt,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score > 0).slice(0, limit);
}

// ─── Stats ───────────────────────────────────────

export async function progressStats(projectId: string) {
  const rows = await db
    .select({ metadata: agentMemory.metadata, createdAt: agentMemory.createdAt })
    .from(agentMemory)
    .where(
      and(
        eq(agentMemory.projectId, projectId),
        sql`${agentMemory.metadata}->>'type' = 'progress_note'`,
      ),
    );

  const fileSet = new Set<string>();
  let embedModel = "";
  let lastAt: Date | null = null;
  for (const r of rows) {
    const meta = r.metadata as Record<string, unknown>;
    if (meta.file) fileSet.add(meta.file as string);
    if (meta.embedModel) embedModel = meta.embedModel as string;
    if (!lastAt || r.createdAt > lastAt) lastAt = r.createdAt;
  }
  return {
    totalChunks: rows.length,
    totalFiles: fileSet.size,
    embedModel,
    lastIngestedAt: lastAt,
  };
}
