/**
 * Claude CLI wrapper — uses `claude -p` to call Claude via Claude Max subscription.
 * No API key required. Uses the authenticated Claude Code CLI session.
 */

import { spawn } from "child_process";

// Allow only safe chars; model names are like "claude-sonnet-4-6".
function shellEscape(v: string): string {
  if (!/^[A-Za-z0-9._:\-]+$/.test(v)) {
    throw new Error(`Unsafe shell argument: ${v}`);
  }
  return v;
}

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
    const args = ["-p", "--output-format", "json"];
    if (options?.model) {
      args.push("--model", shellEscape(options.model));
    }

    // System prompt is prepended to the user prompt
    const fullPrompt = options?.systemPrompt
      ? `[System Instructions]\n${options.systemPrompt}\n\n[User Message]\n${prompt}`
      : prompt;

    // Use single-string form to avoid DEP0190 (args array + shell:true).
    // shell:true is required on Windows so claude.cmd receives stdin correctly.
    // Drop empty auth env vars — an empty ANTHROPIC_API_KEY makes the CLI
    // attempt API-key auth (and 401) instead of falling back to the Claude Max session.
    const childEnv: NodeJS.ProcessEnv = { ...process.env };
    for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "GOOGLE_AI_API_KEY"]) {
      if (childEnv[k] === "") delete childEnv[k];
    }
    console.log("[claude-cli] child env check", {
      ANTHROPIC_API_KEY: childEnv.ANTHROPIC_API_KEY === undefined ? "unset" : `len=${childEnv.ANTHROPIC_API_KEY.length}`,
      ANTHROPIC_AUTH_TOKEN: childEnv.ANTHROPIC_AUTH_TOKEN === undefined ? "unset" : `len=${childEnv.ANTHROPIC_AUTH_TOKEN.length}`,
      HOME: childEnv.HOME,
      USERPROFILE: childEnv.USERPROFILE,
    });

    const fullCommand = `claude ${args.join(" ")}`;
    const proc = spawn(fullCommand, {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 120000, // 2 min timeout
      shell: true,
      env: childEnv,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => { stdout += data.toString(); });
    proc.stderr.on("data", (data) => { stderr += data.toString(); });

    proc.on("close", (code) => {
      if (code !== 0) {
        console.error("[claude-cli] non-zero exit", {
          code,
          promptBytes: Buffer.byteLength(fullPrompt, "utf8"),
          stderr: stderr.slice(0, 2000),
          stdout: stdout.slice(0, 2000),
        });
        reject(new Error(`Claude CLI exited with code ${code}: ${stderr || stdout || "(no output)"}`));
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
