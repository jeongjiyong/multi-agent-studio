"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api-client";

interface ExportDialogProps {
  runId: string;
  defaultDir?: string;
  onClose: () => void;
}

interface ExportResult {
  outputDir: string;
  filesWritten: string[];
  extractedSources: number;
  agentMarkdowns: number;
  totalBytes: number;
  scaffold: boolean;
  bundle: boolean;
  bundleWarnings?: string[];
}

export function ExportDialog({ runId, defaultDir, onClose }: ExportDialogProps) {
  // Default exports OUTSIDE the monorepo so pnpm doesn't treat the scaffold as a
  // workspace member (that prevents Vite from installing into a local node_modules).
  const [outputDir, setOutputDir] = useState(defaultDir ?? `D:/exports/run-${runId.slice(0, 8)}`);
  const [scaffold, setScaffold] = useState(true);
  const [bundle, setBundle] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function doExport() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<ExportResult>(`/api/v1/runs/${runId}/export`, { outputDir, scaffold, bundle });
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="w-[560px] max-w-[90vw] rounded-lg bg-[var(--background)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">Export Run</h2>
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
          Writes README.md, per-agent markdown files, and extracts source files from fenced code blocks.
        </p>

        <div className="mt-4 space-y-2">
          <Label htmlFor="outputDir">Output directory (absolute path)</Label>
          <Input
            id="outputDir"
            value={outputDir}
            onChange={(e) => setOutputDir(e.target.value)}
            placeholder="D:/exports/my-run"
            disabled={busy || !!result}
          />
        </div>

        <div className="mt-4 space-y-2 text-sm">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={scaffold}
              onChange={(e) => setScaffold(e.target.checked)}
              disabled={busy || !!result}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              <span className="font-medium">Scaffold (Vite project)</span>
              <span className="block text-xs text-[var(--muted-foreground)]">
                Writes package.json, tsconfig.json, vite.config.ts, index.html at root and moves sources under <code>src/</code>. Run <code>pnpm install && pnpm dev</code>.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={bundle}
              onChange={(e) => setBundle(e.target.checked)}
              disabled={busy || !!result}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              <span className="font-medium">Bundle (single HTML)</span>
              <span className="block text-xs text-[var(--muted-foreground)]">
                Emits <code>bundle.html</code> with all modules inlined as JS (best-effort type stripping — open directly in a browser).
              </span>
            </span>
          </label>
        </div>

        {error && (
          <div className="mt-4 rounded bg-red-50 p-3 text-xs text-red-700">{error}</div>
        )}

        {result && (
          <div className="mt-4 rounded bg-green-50 p-3 text-xs text-green-800">
            <p className="font-semibold">Export complete</p>
            <p className="mt-1">Dir: <code>{result.outputDir}</code></p>
            <p>
              Agent files: {result.agentMarkdowns} · Source files: {result.extractedSources} · Total: {(result.totalBytes / 1024).toFixed(1)} KB
              {result.scaffold && " · scaffold ✓"}
              {result.bundle && " · bundle ✓"}
            </p>
            {result.bundleWarnings && result.bundleWarnings.length > 0 && (
              <div className="mt-2 text-amber-700">
                <p className="font-medium">Bundle warnings:</p>
                <ul className="ml-4 list-disc">
                  {result.bundleWarnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>
            )}
            <details className="mt-2">
              <summary className="cursor-pointer">File list ({result.filesWritten.length})</summary>
              <ul className="mt-1 ml-4 list-disc">
                {result.filesWritten.map((f) => (
                  <li key={f}><code>{f}</code></li>
                ))}
              </ul>
            </details>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            {result ? "Close" : "Cancel"}
          </Button>
          {!result && (
            <Button size="sm" onClick={doExport} disabled={busy || !outputDir.trim()}>
              {busy ? "Exporting..." : "Export"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
