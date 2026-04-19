/**
 * Export a workflow run to a local directory.
 *
 * Base layout (always written):
 *   <outputDir>/
 *     README.md                 — run metadata + per-agent summary
 *     agents/NN-<nodeId>.md     — each agent's full markdown output
 *     src/<path...>             — files extracted from fenced code blocks
 *                                 whose first line is a path comment
 *                                 (// path, <!-- path -->, # path)
 *
 * Options:
 *   scaffold: true — in addition to base layout, writes a Vite-ready project
 *                    at the root (index.html, src/main.ts, src/game/…, plus
 *                    package.json, tsconfig.json, vite.config.ts).
 *   bundle:   true — in addition to base layout, writes a single
 *                    self-contained `bundle.html` with all TS modules inlined
 *                    as JS (types stripped by regex — best-effort).
 */

import { promises as fs } from "fs";
import { dirname, join, normalize, resolve } from "path";
import { asc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { agentExecutions, roleDefinitions, workflowDefinitions, workflowRuns } from "../db/schema.js";

interface ExtractedFile {
  path: string;       // as-declared (e.g. "index.html", "main.ts", "src/game/tune.ts")
  lang: string;
  content: string;
  sourceNode: string;
}

export interface ExportOptions {
  scaffold?: boolean;
  bundle?: boolean;
}

export interface ExportResult {
  outputDir: string;
  filesWritten: string[];
  extractedSources: number;
  agentMarkdowns: number;
  totalBytes: number;
  scaffold: boolean;
  bundle: boolean;
  bundleWarnings?: string[];
}

export async function exportRun(
  runId: string,
  outputDir: string,
  options: ExportOptions = {},
): Promise<ExportResult> {
  const absOut = resolve(outputDir);

  const [run] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  if (!run) throw new Error(`Run ${runId} not found`);

  const [wf] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, run.workflowId)).limit(1);

  const execs = await db
    .select()
    .from(agentExecutions)
    .where(eq(agentExecutions.runId, runId))
    .orderBy(asc(agentExecutions.startedAt));

  const roleIds = Array.from(new Set(execs.map(e => e.roleId)));
  const roles = roleIds.length > 0
    ? await Promise.all(roleIds.map(id => db.select().from(roleDefinitions).where(eq(roleDefinitions.id, id)).limit(1).then(r => r[0])))
    : [];
  const roleById = new Map(roles.filter(Boolean).map(r => [r.id, r]));

  await fs.mkdir(absOut, { recursive: true });
  await fs.mkdir(join(absOut, "agents"), { recursive: true });

  const filesWritten: string[] = [];
  let totalBytes = 0;

  // 1) Agent markdown files
  for (let i = 0; i < execs.length; i++) {
    const ex = execs[i];
    const role = roleById.get(ex.roleId);
    const content = extractContentText(ex.output);
    const idx = String(i + 1).padStart(2, "0");
    const safeNode = ex.nodeId.replace(/[^a-z0-9_-]/gi, "_");
    const filePath = join(absOut, "agents", `${idx}-${safeNode}.md`);
    const md = buildAgentMarkdown(ex, role?.name ?? ex.roleId, content);
    await fs.writeFile(filePath, md, "utf8");
    filesWritten.push(filePath);
    totalBytes += Buffer.byteLength(md, "utf8");
  }

  // 2) Collect extracted files (last-writer wins on path collision)
  const extracted: ExtractedFile[] = [];
  const seen = new Map<string, number>();
  for (const ex of execs) {
    const text = extractContentText(ex.output);
    if (!text) continue;
    for (const f of extractFiles(text, ex.nodeId)) {
      const key = sanitizePath(f.path);
      if (!key) continue;
      const idx = seen.get(key);
      if (idx !== undefined) extracted[idx] = { ...f, path: key };
      else { seen.set(key, extracted.length); extracted.push({ ...f, path: key }); }
    }
  }

  // 3) Base layout — under src/ (no double prefix if path already starts with "src/")
  for (const f of extracted) {
    const dest = join(absOut, f.path.startsWith("src/") ? f.path : join("src", f.path));
    await fs.mkdir(dirname(dest), { recursive: true });
    await fs.writeFile(dest, f.content, "utf8");
    filesWritten.push(dest);
    totalBytes += Buffer.byteLength(f.content, "utf8");
  }

  // 4) Scaffold — Vite-ready project at root
  const scaffold = !!options.scaffold;
  if (scaffold) {
    const written = await writeScaffold(absOut, extracted, run, wf);
    filesWritten.push(...written.files);
    totalBytes += written.bytes;
  }

  // 5) Bundle — single self-contained HTML
  const bundle = !!options.bundle;
  const bundleWarnings: string[] = [];
  if (bundle) {
    const result = await writeBundle(absOut, extracted);
    if (result) {
      filesWritten.push(result.file);
      totalBytes += result.bytes;
      bundleWarnings.push(...result.warnings);
    } else {
      bundleWarnings.push("No index.html + entry script found; skipped bundle.html.");
    }
  }

  // 6) README summary (last so it can reflect scaffold/bundle outputs)
  const readme = buildReadme(run, wf, execs, roleById, extracted, { scaffold, bundle, bundleWarnings });
  const readmePath = join(absOut, "README.md");
  await fs.writeFile(readmePath, readme, "utf8");
  filesWritten.push(readmePath);
  totalBytes += Buffer.byteLength(readme, "utf8");

  return {
    outputDir: absOut,
    filesWritten,
    extractedSources: extracted.length,
    agentMarkdowns: execs.length,
    totalBytes,
    scaffold,
    bundle,
    ...(bundleWarnings.length > 0 ? { bundleWarnings } : {}),
  };
}

// ─── Scaffold (Vite-ready project) ───────────────

async function writeScaffold(
  absOut: string,
  extracted: ExtractedFile[],
  run: typeof workflowRuns.$inferSelect,
  wf: typeof workflowDefinitions.$inferSelect | undefined,
): Promise<{ files: string[]; bytes: number }> {
  const files: string[] = [];
  let bytes = 0;

  const indexFile = extracted.find(f => f.path === "index.html" || f.path.endsWith("/index.html"));
  const mainFile = extracted.find(f => f.path === "main.ts" || f.path === "src/main.ts");

  // Write root-level index.html pointing at /src/main.ts
  if (indexFile) {
    const html = rewriteIndexHtml(indexFile.content);
    const p = join(absOut, "index.html");
    await fs.writeFile(p, html, "utf8");
    files.push(p); bytes += Buffer.byteLength(html, "utf8");
  }

  // Rewrite main.ts imports from "./src/game/X" to "./game/X" (since main.ts now lives under src/)
  if (mainFile) {
    const rewritten = mainFile.content.replace(/(["'])\.\/src\//g, "$1./");
    const p = join(absOut, "src", "main.ts");
    await fs.mkdir(dirname(p), { recursive: true });
    await fs.writeFile(p, rewritten, "utf8");
    files.push(p); bytes += Buffer.byteLength(rewritten, "utf8");
  }

  // Other src files (skip main.ts since handled above; skip index.html; skip non-src root files as-is)
  for (const f of extracted) {
    if (f.path === "index.html" || f.path.endsWith("/index.html")) continue;
    if (f.path === "main.ts" || f.path === "src/main.ts") continue;
    const rel = f.path.startsWith("src/") ? f.path : join("src", f.path);
    const p = join(absOut, rel);
    await fs.mkdir(dirname(p), { recursive: true });
    await fs.writeFile(p, f.content, "utf8");
    files.push(p); bytes += Buffer.byteLength(f.content, "utf8");
  }

  const projectName = (wf?.name ?? `run-${run.id.slice(0, 8)}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "exported-run";

  const pkgJson = {
    name: projectName,
    private: true,
    version: "0.0.1",
    type: "module",
    scripts: {
      dev: "vite",
      build: "vite build",
      preview: "vite preview",
    },
    devDependencies: {
      typescript: "^5.4.0",
      vite: "^5.2.0",
    },
  };
  await writeJson(join(absOut, "package.json"), pkgJson, files); bytes += approxJsonBytes(pkgJson);

  const tsconfig = {
    compilerOptions: {
      target: "ES2020",
      useDefineForClassFields: true,
      module: "ESNext",
      lib: ["ES2020", "DOM", "DOM.Iterable"],
      skipLibCheck: true,
      moduleResolution: "bundler",
      allowImportingTsExtensions: true,
      resolveJsonModule: true,
      isolatedModules: true,
      noEmit: true,
      strict: true,
    },
    include: ["src"],
  };
  await writeJson(join(absOut, "tsconfig.json"), tsconfig, files); bytes += approxJsonBytes(tsconfig);

  const viteCfg = `import { defineConfig } from "vite";\n\nexport default defineConfig({\n  root: ".",\n  base: "./",\n  build: { outDir: "dist", target: "es2020" },\n});\n`;
  const viteCfgPath = join(absOut, "vite.config.ts");
  await fs.writeFile(viteCfgPath, viteCfg, "utf8");
  files.push(viteCfgPath); bytes += Buffer.byteLength(viteCfg, "utf8");

  const gitignore = "node_modules\ndist\n.vite\n*.log\n";
  const giPath = join(absOut, ".gitignore");
  await fs.writeFile(giPath, gitignore, "utf8");
  files.push(giPath); bytes += Buffer.byteLength(gitignore, "utf8");

  // Stop pnpm from treating this scaffold as a member of a parent monorepo
  // (happens when the user exports into a folder nested inside another workspace).
  // This file makes pnpm treat `absOut` as its own workspace root.
  const pnpmWs = "packages:\n  - '.'\n";
  const pnpmWsPath = join(absOut, "pnpm-workspace.yaml");
  await fs.writeFile(pnpmWsPath, pnpmWs, "utf8");
  files.push(pnpmWsPath); bytes += Buffer.byteLength(pnpmWs, "utf8");

  const runMd = [
    "# How to run",
    "",
    "```bash",
    "pnpm install      # or: npm install / yarn",
    "pnpm dev          # http://localhost:5173",
    "pnpm build        # outputs dist/",
    "```",
    "",
  ].join("\n");
  const runMdPath = join(absOut, "HOW_TO_RUN.md");
  await fs.writeFile(runMdPath, runMd, "utf8");
  files.push(runMdPath); bytes += Buffer.byteLength(runMd, "utf8");

  return { files, bytes };
}

function rewriteIndexHtml(html: string): string {
  // Point <script src="./main.ts"> to "/src/main.ts" (Vite convention)
  return html.replace(
    /<script\s+([^>]*?)src\s*=\s*["'](?:\.\/)?(?:src\/)?main\.(?:ts|js|mjs)["']([^>]*)>/i,
    `<script $1src="/src/main.ts"$2>`,
  );
}

async function writeJson(p: string, obj: unknown, files: string[]) {
  const body = JSON.stringify(obj, null, 2) + "\n";
  await fs.writeFile(p, body, "utf8");
  files.push(p);
}
function approxJsonBytes(obj: unknown) { return Buffer.byteLength(JSON.stringify(obj, null, 2), "utf8"); }

// ─── Bundle (single self-contained HTML) ─────────

async function writeBundle(
  absOut: string,
  extracted: ExtractedFile[],
): Promise<{ file: string; bytes: number; warnings: string[] } | null> {
  const warnings: string[] = [];
  const indexFile = extracted.find(f => f.path === "index.html" || f.path.endsWith("/index.html"));
  if (!indexFile) return null;

  // Find the script entry referenced by index.html
  const scriptMatch = indexFile.content.match(/<script[^>]*src\s*=\s*["']([^"']+)["'][^>]*>/i);
  if (!scriptMatch) return null;
  const entryRef = scriptMatch[1].replace(/^\.?\//, "");
  const entry = findByRef(extracted, entryRef);
  if (!entry) {
    warnings.push(`Entry script "${entryRef}" not found among extracted files.`);
    return null;
  }

  // Walk import graph from entry, topologically order (deps first)
  const files = new Map<string, ExtractedFile>();
  for (const f of extracted) files.set(normalizeKey(f.path), f);

  const order: ExtractedFile[] = [];
  const visited = new Set<string>();
  const stack = new Set<string>();

  function visit(f: ExtractedFile) {
    const key = normalizeKey(f.path);
    if (visited.has(key)) return;
    if (stack.has(key)) { warnings.push(`Import cycle detected at ${f.path}.`); return; }
    stack.add(key);
    for (const imp of findImports(f.content)) {
      const target = resolveImport(f.path, imp, files);
      if (target) visit(target);
      else warnings.push(`Unresolved import "${imp}" in ${f.path} — dropped.`);
    }
    stack.delete(key);
    visited.add(key);
    order.push(f);
  }
  visit(entry);

  // Concatenate stripped modules
  const stripped = order.map(f => `// ─── ${f.path} ──────────\n${stripTypescript(f.content)}`).join("\n\n");

  // Replace <script ... src="..."> in the original HTML with inline <script> block
  const inlineTag = `<script>\n${stripped}\n</script>`;
  const html = indexFile.content.replace(
    /<script[^>]*src\s*=\s*["'][^"']+["'][^>]*>\s*<\/script>/i,
    inlineTag,
  );

  const p = join(absOut, "bundle.html");
  await fs.writeFile(p, html, "utf8");
  return { file: p, bytes: Buffer.byteLength(html, "utf8"), warnings };
}

function findImports(source: string): string[] {
  const out: string[] = [];
  const re = /(?:^|\n)\s*import\s+(?:[^"';]+\s+from\s+)?["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) out.push(m[1]);
  return out;
}

function resolveImport(fromPath: string, spec: string, files: Map<string, ExtractedFile>): ExtractedFile | null {
  if (!spec.startsWith(".")) return null; // only relative imports are inlined; bare specifiers ignored
  const base = dirname(fromPath);
  const joined = normalize(join(base, spec)).replace(/\\/g, "/");
  const candidates = spec.endsWith(".ts") || spec.endsWith(".js") || spec.endsWith(".mjs")
    ? [joined]
    : [`${joined}.ts`, `${joined}.js`, `${joined}/index.ts`, `${joined}/index.js`];
  for (const c of candidates) {
    const hit = files.get(normalizeKey(c));
    if (hit) return hit;
  }
  return null;
}

function findByRef(files: ExtractedFile[], ref: string): ExtractedFile | null {
  const target = normalizeKey(ref);
  for (const f of files) if (normalizeKey(f.path) === target) return f;
  // Allow "main.ts" to match a file declared at bare root
  for (const f of files) if (f.path === ref) return f;
  return null;
}

function normalizeKey(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "");
}

// Best-effort TypeScript → JavaScript stripper.
// Handles the subset typical agent-generated game code uses:
//   - strips `import` / `export ` keywords and type-only imports
//   - removes `interface X { ... }` blocks and `type X = ...;` aliases
//   - removes simple type annotations `: Foo`, `: Foo<Bar>`, `: { a: b }`
//   - removes `as Foo` casts and non-null assertions `!` before `.` / `(` / `[`
// NOT a general TS compiler. Agents producing advanced TS (enums, decorators,
// namespaces, generics on functions) may need manual touch-up.
function stripTypescript(src: string): string {
  let s = src;

  // Remove import statements entirely (do first so `import type {...}` goes too)
  s = s.replace(/^\s*import\s+type\s+[^;]+;\s*$/gm, "");
  s = s.replace(/^\s*import\s+[^;]+;\s*$/gm, "");

  // Strip `export ` keyword BEFORE block removals so `export interface`/`export type` match
  s = s.replace(/\bexport\s+(default\s+)?/g, "");

  // interface X { ... } — balance braces
  s = removeBlocks(s, /^\s*interface\s+[A-Za-z_$][\w$]*\s*(?:<[^{>]*>)?\s*(?:extends[^{]+)?\s*\{/gm);

  // type X = ...; — supports multi-line unions/intersections until a trailing `;`
  s = s.replace(/^\s*type\s+[A-Za-z_$][\w$]*\s*(?:<[^=]*>)?\s*=[\s\S]*?;\s*$/gm, "");

  // `as Foo` / `as const` / `as 1` / `as "x"` casts (incl. unions of literals/types).
  {
    const AS_ATOM = "(?:const|[A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*|-?\\d+(?:\\.\\d+)?|['\"`][^'\"`]*['\"`])";
    const AS_TYPE = `${AS_ATOM}(?:\\s*<[^<>]*>)?(?:\\[\\])*(?:\\s*[|&]\\s*${AS_ATOM}(?:\\s*<[^<>]*>)?(?:\\[\\])*)*`;
    s = s.replace(new RegExp(`\\s+as\\s+${AS_TYPE}`, "g"), "");
  }

  // Non-null assertions before `.`, `(`, `[`, or before a statement terminator
  s = s.replace(/!(?=[.\[(])/g, "");
  s = s.replace(/!;/g, ";");

  // Type pattern: primitives OR plain PascalCase names (no dotted paths — those are
  // almost always JS property access like `TUNE.ROUND_MS`, not type references).
  const PRIM = "(?:string|number|boolean|void|any|unknown|null|undefined|never|object|symbol|bigint)";
  const ATOM = `(?:readonly\\s+)?(?:${PRIM}|[A-Z][\\w$]*)(?:<[^<>]*>)?(?:\\[\\])*`;
  const TYPE = `${ATOM}(?:\\s*[|&]\\s*${ATOM})*`;

  // Function return type: `(...): Ret {` → `(...) {`
  s = s.replace(new RegExp(`(\\)\\s*):\\s*${TYPE}(?=\\s*\\{)`, "g"), "$1");

  // Param / variable type annotations: `name: Type` in decls/params (not object literals).
  s = s.replace(new RegExp(`([)\\]\\w])\\s*:\\s*${TYPE}(?=\\s*[=,;)\\n])`, "g"), "$1");

  // Clean up stray blank lines produced by the above.
  s = s.replace(/\n{3,}/g, "\n\n");

  return s;
}

// Remove a block whose header matches `startRe` (with `{` at end) plus its matching `}`.
function removeBlocks(src: string, startRe: RegExp): string {
  let out = "";
  let idx = 0;
  const source = src;
  const re = new RegExp(startRe.source, startRe.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    // append everything up to header start (ltrim newlines)
    out += source.slice(idx, m.index);
    // find matching brace
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < source.length && depth > 0) {
      const ch = source[i++];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
    }
    // Skip trailing whitespace/semicolons after the closing brace
    while (i < source.length && /[\s;]/.test(source[i])) i++;
    idx = i;
    re.lastIndex = i;
  }
  out += source.slice(idx);
  return out;
}

// ─── Helpers ─────────────────────────────────────

function extractContentText(output: unknown): string {
  if (!output || typeof output !== "object") return "";
  const o = output as Record<string, unknown>;
  if (typeof o.content === "string") return o.content;
  return "";
}

function buildAgentMarkdown(ex: typeof agentExecutions.$inferSelect, roleName: string, content: string): string {
  const started = ex.startedAt ? new Date(ex.startedAt).toISOString() : "-";
  const completed = ex.completedAt ? new Date(ex.completedAt).toISOString() : "-";
  return [
    `# ${roleName} — \`${ex.nodeId}\``,
    "",
    `- **Status**: ${ex.status}`,
    `- **Started**: ${started}`,
    `- **Completed**: ${completed}`,
    `- **Tokens**: ${ex.totalTokens}`,
    `- **Cost (USD)**: ${ex.costUsd}`,
    "",
    "---",
    "",
    content || "_(no content)_",
    "",
  ].join("\n");
}

function buildReadme(
  run: typeof workflowRuns.$inferSelect,
  wf: typeof workflowDefinitions.$inferSelect | undefined,
  execs: (typeof agentExecutions.$inferSelect)[],
  roleById: Map<string, typeof roleDefinitions.$inferSelect>,
  extracted: ExtractedFile[],
  opts: { scaffold: boolean; bundle: boolean; bundleWarnings: string[] },
): string {
  const lines: string[] = [];
  lines.push(`# Run ${run.id}`);
  lines.push("");
  lines.push(`- **Workflow**: ${wf?.name ?? run.workflowId}`);
  lines.push(`- **Status**: ${run.status}`);
  lines.push(`- **Started**: ${run.startedAt ? new Date(run.startedAt).toISOString() : "-"}`);
  lines.push(`- **Completed**: ${run.completedAt ? new Date(run.completedAt).toISOString() : "-"}`);
  lines.push(`- **Total Cost (USD)**: ${run.costUsd}`);
  lines.push(`- **Total Tokens**: ${run.totalTokens}`);
  lines.push("");
  lines.push("## Input");
  lines.push("```json");
  lines.push(JSON.stringify(run.input, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("## Agents (in execution order)");
  lines.push("");
  lines.push("| # | Node | Role | Status | Tokens | Cost |");
  lines.push("|---|------|------|--------|-------:|-----:|");
  for (let i = 0; i < execs.length; i++) {
    const ex = execs[i];
    const role = roleById.get(ex.roleId);
    lines.push(`| ${i + 1} | \`${ex.nodeId}\` | ${role?.name ?? "-"} | ${ex.status} | ${ex.totalTokens} | ${ex.costUsd} |`);
  }
  lines.push("");
  if (extracted.length > 0) {
    lines.push("## Extracted Source Files");
    lines.push("");
    const grouped = new Map<string, ExtractedFile[]>();
    for (const f of extracted) {
      const arr = grouped.get(f.sourceNode) ?? [];
      arr.push(f);
      grouped.set(f.sourceNode, arr);
    }
    for (const [node, files] of grouped) {
      lines.push(`### from \`${node}\``);
      for (const f of files) {
        const target = f.path.startsWith("src/") ? f.path : `src/${f.path}`;
        lines.push(`- \`${target}\` (${f.lang})`);
      }
      lines.push("");
    }
  }
  if (opts.scaffold) {
    lines.push("## Scaffold (Vite)");
    lines.push("");
    lines.push("A ready-to-run Vite project has been written at the export root.");
    lines.push("");
    lines.push("```bash");
    lines.push("pnpm install      # or npm / yarn");
    lines.push("pnpm dev          # http://localhost:5173");
    lines.push("pnpm build        # outputs dist/");
    lines.push("```");
    lines.push("");
  }
  if (opts.bundle) {
    lines.push("## Bundle");
    lines.push("");
    lines.push("`bundle.html` is a single self-contained file (no build required). Open directly in a browser.");
    lines.push("");
    lines.push("> Note: bundling uses a best-effort TS→JS stripper. If the page errors, prefer the Vite scaffold above and run `pnpm build`.");
    lines.push("");
    if (opts.bundleWarnings.length > 0) {
      lines.push("Warnings from bundling:");
      for (const w of opts.bundleWarnings) lines.push(`- ${w}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

function extractFiles(md: string, sourceNode: string): ExtractedFile[] {
  const out: ExtractedFile[] = [];
  const fence = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = fence.exec(md)) !== null) {
    const lang = m[1] || "";
    const body = m[2];
    const nl = body.indexOf("\n");
    if (nl < 0) continue;
    const firstLine = body.slice(0, nl).trim();
    const rest = body.slice(nl + 1);
    const path = parsePathComment(firstLine);
    if (!path) continue;
    out.push({ path, lang, content: rest, sourceNode });
  }
  return out;
}

function parsePathComment(line: string): string | null {
  let m = line.match(/^\/\/\s*(.+\.[a-zA-Z0-9]+)\s*$/);
  if (m) return m[1].trim();
  m = line.match(/^<!--\s*(.+?)\s*-->$/);
  if (m && /\.[a-zA-Z0-9]+$/.test(m[1])) return m[1].trim();
  m = line.match(/^#\s*(.+\.[a-zA-Z0-9]+)\s*$/);
  if (m) return m[1].trim();
  return null;
}

function sanitizePath(p: string): string | null {
  const cleaned = normalize(p.replace(/\\/g, "/")).replace(/\\/g, "/");
  if (cleaned.startsWith("/") || /^[a-zA-Z]:/.test(cleaned)) return null;
  if (cleaned.split("/").some(seg => seg === "..")) return null;
  return cleaned;
}
