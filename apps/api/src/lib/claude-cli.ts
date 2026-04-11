/**
 * Claude CLI wrapper — uses `claude -p` to call Claude via Claude Max subscription.
 * No API key required. Uses the authenticated Claude Code CLI session.
 */

import { spawn } from "child_process";

interface ClaudeCLIResponse {
  result: string;
  duration_ms: number;
  total_cost_usd: number;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
  modelUsage?: Record<string, {
    inputTokens: number;
    outputTokens: number;
    costUSD: number;
  }>;
  is_error: boolean;
}

export async function callClaudeCLI(
  prompt: string,
  options?: {
    systemPrompt?: string;
    maxTokens?: number;
    model?: string;
  },
): Promise<ClaudeCLIResponse> {
  return new Promise((resolve, reject) => {
    const args = [
      "-p",
      "--output-format", "json",
    ];

    if (options?.model) {
      args.push("--model", options.model);
    }

    if (options?.maxTokens) {
      args.push("--max-tokens", String(options.maxTokens));
    }

    // System prompt is prepended to the user prompt
    const fullPrompt = options?.systemPrompt
      ? `[System Instructions]\n${options.systemPrompt}\n\n[User Message]\n${prompt}`
      : prompt;

    const proc = spawn("claude", args, {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 120000, // 2 min timeout
      shell: true,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => { stdout += data.toString(); });
    proc.stderr.on("data", (data) => { stderr += data.toString(); });

    proc.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Claude CLI exited with code ${code}: ${stderr}`));
        return;
      }

      try {
        // Parse the JSON output — may have multiple lines, take the last JSON object
        const lines = stdout.trim().split("\n");
        const jsonLine = lines.filter(l => l.startsWith("{")).pop();
        if (!jsonLine) {
          reject(new Error("No JSON output from Claude CLI"));
          return;
        }

        const parsed = JSON.parse(jsonLine) as ClaudeCLIResponse;
        resolve(parsed);
      } catch (err) {
        reject(new Error(`Failed to parse Claude CLI output: ${err}`));
      }
    });

    proc.on("error", (err) => {
      reject(new Error(`Failed to spawn Claude CLI: ${err.message}`));
    });

    // Write prompt to stdin
    proc.stdin.write(fullPrompt);
    proc.stdin.end();
  });
}
