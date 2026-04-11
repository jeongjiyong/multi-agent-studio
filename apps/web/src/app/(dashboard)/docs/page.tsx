"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "quickstart", label: "Quick Start" },
  { id: "roles", label: "Roles" },
  { id: "workflows", label: "Workflows" },
  { id: "runs", label: "Runs & Monitoring" },
  { id: "tools", label: "Tools" },
  { id: "settings", label: "Settings" },
  { id: "sdk", label: "SDK & CLI" },
  { id: "faq", label: "FAQ" },
];

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState("overview");

  return (
    <div className="flex gap-8">
      {/* Sidebar TOC */}
      <nav className="w-48 shrink-0 sticky top-8 self-start">
        <h2 className="mb-3 text-sm font-bold text-[var(--muted-foreground)]">MANUAL</h2>
        <ul className="space-y-1">
          {sections.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => {
                  setActiveSection(s.id);
                  document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" });
                }}
                className={cn(
                  "block w-full text-left rounded px-2 py-1 text-sm transition-colors",
                  activeSection === s.id ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "hover:bg-[var(--muted)]",
                )}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Content */}
      <article className="flex-1 max-w-3xl prose-sm">
        {/* ── Overview ─────────────────────── */}
        <section id="overview" className="mb-12">
          <h1 className="text-3xl font-bold">Multi-Agent Studio Manual</h1>
          <p className="mt-2 text-[var(--muted-foreground)]">
            AI agent based team definition and workflow orchestration platform
          </p>

          <div className="mt-6 rounded-lg border border-[var(--border)] p-4">
            <h3 className="font-semibold">What is Multi-Agent Studio?</h3>
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              AI agent to <strong>role</strong> units of definition, which combines a visual workflow to build complex multi-agent systems.
              No coding required - anyone can create AI teams through drag-and-drop.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-[var(--border)] p-3">
              <div className="text-2xl">🎭</div>
              <h4 className="mt-1 text-sm font-semibold">Role definition</h4>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">Persona, prompts, model settings, behavioral rules</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-3">
              <div className="text-2xl">🔀</div>
              <h4 className="mt-1 text-sm font-semibold">Visual workflow</h4>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">Drag & drop node arrangement, conditional branch, parallel execution</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-3">
              <div className="text-2xl">📊</div>
              <h4 className="mt-1 text-sm font-semibold">Real-time monitoring</h4>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">Agent status, cost tracking, CoT viewer</p>
            </div>
          </div>
        </section>

        {/* ── Quick Start ─────────────────── */}
        <section id="quickstart" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">Quick Start</h2>

          <div className="mt-4 space-y-6">
            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]">1</div>
              <div>
                <h3 className="font-semibold">Login</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  Default account <code className="rounded bg-[var(--muted)] px-1">admin@mas.io</code> / <code className="rounded bg-[var(--muted)] px-1">admin1234</code> with log in.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]">2</div>
              <div>
                <h3 className="font-semibold">Check roles</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  Left <strong>Roles</strong> Click menu. 10 basic roles (PM, Backend Developer, Code Reviewer etc.) are already created.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]">3</div>
              <div>
                <h3 className="font-semibold">Create workflow</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  <strong>Workflows</strong> → <strong>New Workflow</strong> → Created workflow <strong>Edit</strong> click → Visual builder entry.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]">4</div>
              <div>
                <h3 className="font-semibold">Team assembly</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  On the left side palette <strong>Agent</strong> Drag to the canvas and connect with lines. Start → PM → Developer → Code Reviewer → End.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]">5</div>
              <div>
                <h3 className="font-semibold">Save & Execute</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  Top right <strong>Save</strong> → <strong>Run</strong> click. <strong>Runs</strong> You can monitor the results on the page.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-lg bg-blue-50 p-4">
            <p className="text-sm text-blue-800">
              💡 <strong>Tip:</strong> Once you create the team, you can run it repeatedly by just changing the input data. You can also automate it with Webhook/Schedule triggers.
            </p>
          </div>
        </section>

        {/* ── Roles ───────────────────────── */}
        <section id="roles" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">Roles</h2>

          <p className="mt-4 text-sm text-[var(--muted-foreground)]">
            Role is the identity of the AI agent. Define persona, system prompts, LLM model, tool permissions, and behavioral rules.
          </p>

          <h3 className="mt-6 text-lg font-semibold">Role list</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            Left menu <strong>Roles</strong> Click to see the list. You can see the name, persona, and model information of each role.
          </p>

          <h3 className="mt-6 text-lg font-semibold">Create new role</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            <strong>New Role</strong> Click the button and enter information in each tab:
          </p>

          <div className="mt-3 space-y-2">
            <div className="rounded border border-[var(--border)] p-3">
              <h4 className="text-sm font-semibold">📋 Persona tab</h4>
              <p className="text-xs text-[var(--muted-foreground)]">Role name and persona description. e.g. "10-year senior backend developer who specializes in security and performance"</p>
            </div>
            <div className="rounded border border-[var(--border)] p-3">
              <h4 className="text-sm font-semibold">💬 System Prompt tab</h4>
              <p className="text-xs text-[var(--muted-foreground)]">Detailed instructions for the agent. You can use {"{{variable}}"} syntax for template variables.</p>
            </div>
            <div className="rounded border border-[var(--border)] p-3">
              <h4 className="text-sm font-semibold">🤖 Model tab</h4>
              <p className="text-xs text-[var(--muted-foreground)]">LLM provider selection (Claude CLI/Anthropic/OpenAI/Google/Ollama), model, Temperature, Max Tokens setting.</p>
            </div>
            <div className="rounded border border-[var(--border)] p-3">
              <h4 className="text-sm font-semibold">⚙️ Rules tab</h4>
              <p className="text-xs text-[var(--muted-foreground)]">Maximum tokens per turn, forbidden topics setting.</p>
            </div>
          </div>

          <h3 className="mt-6 text-lg font-semibold">Sandbox chat (role test)</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            Role edit page right side <strong>Sandbox Chat</strong> You can have a multi-turn conversation to test the role before deploying.
          </p>

          <h3 className="mt-6 text-lg font-semibold">Role clone & import</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            Existing role <strong>Edit</strong> → Upper <strong>Clone</strong> to create variants quickly.
            JSON format import is also supported (API: <code className="rounded bg-[var(--muted)] px-1">POST /projects/:id/roles/import</code>).
          </p>
        </section>

        {/* ── Workflows ───────────────────── */}
        <section id="workflows" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">Workflows</h2>

          <p className="mt-4 text-sm text-[var(--muted-foreground)]">
            A workflow is a DAG (directed acyclic graph) that defines the collaboration flow of agents.
            Combine roles into a team, define execution order, and run with one click.
          </p>

          {/* ── Creating a workflow ─── */}
          <h3 className="mt-8 text-lg font-semibold">Creating a Workflow</h3>
          <ol className="mt-2 space-y-2 text-sm text-[var(--muted-foreground)] list-decimal list-inside">
            <li>Go to <strong>Workflows</strong> page from the left menu</li>
            <li>Click <strong>New Workflow</strong> button — a new workflow is created and you enter the visual builder immediately</li>
            <li>The canvas starts with a <strong>Start</strong> node and an <strong>End</strong> node</li>
            <li>Drag nodes from the left palette onto the canvas</li>
            <li>Connect nodes by dragging from the bottom handle (●) of one node to the top handle of another</li>
            <li>Click <strong>Save</strong> to save your work, or <strong>Run</strong> to save and execute</li>
          </ol>

          {/* ── Node Types Detail ──── */}
          <h3 className="mt-8 text-lg font-semibold">Node Types — Detailed Reference</h3>

          {/* Start / End */}
          <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-green-500" />
              <h4 className="font-semibold text-green-800">Start Node / End Node</h4>
            </div>
            <p className="mt-2 text-sm text-green-700">
              Entry and exit points of the workflow. Every workflow needs at least one Start and one End node.
            </p>
            <div className="mt-2 rounded bg-white p-2 text-xs">
              <strong>Start:</strong> Receives workflow input data and passes it to the next node.<br/>
              <strong>End:</strong> Collects the final output. All execution paths must eventually reach End.<br/>
              <strong>Handles:</strong> Start has output only (●bottom). End has input only (●top).
            </div>
          </div>

          {/* Agent */}
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-blue-500" />
              <h4 className="font-semibold text-blue-800">Agent Node</h4>
            </div>
            <p className="mt-2 text-sm text-blue-700">
              The core node. Executes an AI agent using an assigned Role. The agent receives context from previous nodes, calls the LLM, and passes output to the next node.
            </p>
            <div className="mt-2 rounded bg-white p-2 text-xs space-y-1">
              <div><strong>Role assignment:</strong> Each Agent node must have a Role assigned (PM, Developer, etc.)</div>
              <div><strong>Input:</strong> Receives accumulated results from all previous nodes as context</div>
              <div><strong>Execution:</strong> Constructs system prompt + context → calls LLM → returns response</div>
              <div><strong>Retry:</strong> Automatically retries up to 3 times on failure (exponential backoff)</div>
              <div><strong>Output:</strong> LLM response text + token usage + cost</div>
            </div>
            <div className="mt-2 rounded bg-white p-2 text-xs">
              <strong>Example:</strong> Agent with &quot;Code Reviewer&quot; role receives code from Developer agent, reviews it, and outputs approval or change requests.
            </div>
          </div>

          {/* Condition */}
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-amber-500" />
              <h4 className="font-semibold text-amber-800">Condition Node</h4>
            </div>
            <p className="mt-2 text-sm text-amber-700">
              Branches the workflow based on the output of the previous node. Routes to different paths depending on whether a condition is met.
            </p>
            <div className="mt-2 rounded bg-white p-2 text-xs space-y-1">
              <div><strong>How it works:</strong> Evaluates conditions on outgoing edges, not on the node itself</div>
              <div><strong>Edge conditions:</strong> Each outgoing edge can have a condition (expression + operator + value)</div>
              <div><strong>Operators:</strong> equals, not equals, contains, greater than, less than, regex match</div>
              <div><strong>Fallback:</strong> Edges without conditions always pass (used as default path)</div>
            </div>
            <div className="mt-2 rounded bg-white p-2 text-xs">
              <strong>Example:</strong> After Code Review → Condition node with two edges:<br/>
              &nbsp;&nbsp;Edge 1: <code>expression=&quot;content&quot; operator=&quot;contains&quot; value=&quot;APPROVE&quot;</code> → goes to End<br/>
              &nbsp;&nbsp;Edge 2: (no condition, default) → goes back to Developer for fixes
            </div>
          </div>

          {/* Human Gate */}
          <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-violet-500" />
              <h4 className="font-semibold text-violet-800">Human Gate Node</h4>
            </div>
            <p className="mt-2 text-sm text-violet-700">
              Pauses the workflow and waits for human approval. The workflow resumes only after a person approves, rejects, or provides input.
            </p>
            <div className="mt-2 rounded bg-white p-2 text-xs space-y-1">
              <div><strong>Pause:</strong> Workflow status changes to &quot;paused&quot; when this node is reached</div>
              <div><strong>Notification:</strong> An event is emitted so the UI can show an approval request</div>
              <div><strong>Actions:</strong> approve / reject / comment with optional data</div>
              <div><strong>Resume:</strong> After human input, workflow continues to the next node</div>
              <div><strong>Timeout:</strong> Auto-resolves after 24 hours if no response</div>
            </div>
            <div className="mt-2 rounded bg-white p-2 text-xs">
              <strong>Example:</strong> After PM creates a plan → Human Gate asks manager to approve → if approved, proceeds to development. Check in <strong>Runs</strong> page for pending approvals.
            </div>
          </div>

          {/* Fan Out / Fan In */}
          <div className="mt-3 rounded-lg border border-cyan-200 bg-cyan-50 p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-cyan-500" />
              <h4 className="font-semibold text-cyan-800">Fan Out Node / Fan In Node</h4>
            </div>
            <p className="mt-2 text-sm text-cyan-700">
              Fan Out splits execution into parallel branches. Fan In waits for all branches to complete and merges the results.
            </p>
            <div className="mt-2 rounded bg-white p-2 text-xs space-y-1">
              <div><strong>Fan Out:</strong> Duplicates the current context to all connected successor nodes</div>
              <div><strong>Parallel execution:</strong> All successor agents run simultaneously (not sequentially)</div>
              <div><strong>Fan In:</strong> Waits until ALL incoming predecessor nodes are completed</div>
              <div><strong>Merge:</strong> Collects all parallel results into a single array</div>
              <div><strong>Must be paired:</strong> Always use Fan Out and Fan In together</div>
            </div>
            <div className="mt-2 rounded bg-white p-2 text-xs">
              <strong>Example:</strong><br/>
              <code>Fan Out</code> → <code>Backend Dev</code> + <code>Frontend Dev</code> + <code>DB Designer</code> (all run at the same time)<br/>
              → <code>Fan In</code> (waits for all 3 to finish, merges results) → <code>Code Reviewer</code>
            </div>
          </div>

          {/* Loop */}
          <div className="mt-3 rounded-lg border border-pink-200 bg-pink-50 p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 rounded-full bg-pink-500" />
              <h4 className="font-semibold text-pink-800">Loop Node</h4>
            </div>
            <p className="mt-2 text-sm text-pink-700">
              Repeats a section of the workflow until a condition is met or maximum iterations are reached.
            </p>
            <div className="mt-2 rounded bg-white p-2 text-xs space-y-1">
              <div><strong>Max iterations:</strong> Default 5, configurable. Prevents infinite loops.</div>
              <div><strong>Exit condition:</strong> Optional expression that stops the loop when true</div>
              <div><strong>Each iteration:</strong> Receives the output of the previous iteration as input</div>
              <div><strong>Use cases:</strong> Retry on failure, iterative refinement, processing lists</div>
            </div>
            <div className="mt-2 rounded bg-white p-2 text-xs">
              <strong>Example:</strong> Developer writes code → Reviewer checks → if rejected, Loop back to Developer (max 3 times) → if approved or max retries, exit loop → End
            </div>
          </div>

          {/* ── Step-by-step guide ─── */}
          <h3 className="mt-8 text-lg font-semibold">Step-by-Step: Building Your First Workflow</h3>

          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-[var(--border)] p-4">
              <h4 className="font-semibold">Step 1 — Create Workflow</h4>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Workflows → <strong>New Workflow</strong>. You are now in the visual builder with Start and End nodes.
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border)] p-4">
              <h4 className="font-semibold">Step 2 — Add Agent Nodes</h4>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                From the left palette, drag <strong>Agent</strong> onto the canvas. Position it between Start and End.
                Each Agent needs a Role — the role determines what the agent does.
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border)] p-4">
              <h4 className="font-semibold">Step 3 — Connect Nodes</h4>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Drag from the <strong>bottom handle (●)</strong> of Start to the <strong>top handle (●)</strong> of your first Agent.
                Continue connecting Agent → Agent → End.
                The line (edge) defines the execution order.
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border)] p-4">
              <h4 className="font-semibold">Step 4 — Save and Run</h4>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Click <strong>Save</strong> (top right) to save. Click <strong>Run</strong> to execute immediately.
                Go to <strong>Runs</strong> page to monitor progress.
              </p>
            </div>
          </div>

          {/* ── Examples ───────────── */}
          <h3 className="mt-8 text-lg font-semibold">Workflow Examples</h3>

          {/* Example 1 */}
          <div className="mt-4 rounded-lg border border-[var(--border)] p-4">
            <h4 className="font-semibold">Example 1: Simple Code Review Pipeline</h4>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">3 agents in sequence. Best for small tasks.</p>
            <pre className="mt-2 rounded bg-[var(--muted)] p-3 text-xs overflow-auto">
{`[Start]
   │
[PM]  ──── Analyze requirements, create task spec
   │
[Backend Developer]  ──── Implement the code
   │
[Code Reviewer]  ──── Review for bugs & security
   │
[End]`}
            </pre>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">
              <strong>How to build:</strong> Drag 3 Agent nodes. Assign PM, Backend Developer, Code Reviewer roles respectively. Connect Start → PM → Dev → Reviewer → End.
            </p>
          </div>

          {/* Example 2 */}
          <div className="mt-3 rounded-lg border border-[var(--border)] p-4">
            <h4 className="font-semibold">Example 2: Parallel Development Team</h4>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">Frontend and Backend work simultaneously. Fan Out/In for parallelism.</p>
            <pre className="mt-2 rounded bg-[var(--muted)] p-3 text-xs overflow-auto">
{`[Start]
   │
[PM]  ──── Requirements → task breakdown
   │
[Fan Out]  ──── Split into parallel tracks
   ├── [Backend Developer]  ──── API & DB
   └── [Frontend Developer]  ──── UI components
   │
[Fan In]  ──── Wait for both, merge results
   │
[Code Reviewer]  ──── Review all code
   │
[End]`}
            </pre>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">
              <strong>How to build:</strong> Start → PM → Fan Out. Connect Fan Out to both Backend Dev AND Frontend Dev. Connect both to Fan In. Fan In → Code Reviewer → End.
            </p>
          </div>

          {/* Example 3 */}
          <div className="mt-3 rounded-lg border border-[var(--border)] p-4">
            <h4 className="font-semibold">Example 3: Review Loop with Human Approval</h4>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">Code gets reviewed, and if rejected, goes back to the developer. Manager gives final approval.</p>
            <pre className="mt-2 rounded bg-[var(--muted)] p-3 text-xs overflow-auto">
{`[Start]
   │
[PM]  ──── Create task spec
   │
[Backend Developer]  ──── Write code
   │
[Code Reviewer]  ──── Review
   │
[Condition]  ──── Check: approved?
   ├── (contains "APPROVE") → [Human Gate]  ──── Manager approval
   │                              │
   │                           [End]
   │
   └── (default) → [Loop]  ──── Back to developer (max 3 times)
                      │
               [Backend Developer]  ──── Fix code`}
            </pre>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">
              <strong>How to build:</strong> Start → PM → Dev → Reviewer → Condition. Add two edges from Condition: one with condition (contains &quot;APPROVE&quot;) to Human Gate → End, another (no condition) to Loop → Dev (creates a feedback cycle with max iterations).
            </p>
          </div>

          {/* Example 4 */}
          <div className="mt-3 rounded-lg border border-[var(--border)] p-4">
            <h4 className="font-semibold">Example 4: Content Production Pipeline</h4>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">Full content creation from research to publishing.</p>
            <pre className="mt-2 rounded bg-[var(--muted)] p-3 text-xs overflow-auto">
{`[Start]
   │
[Data Analyst]  ──── Research topic, gather data
   │
[Technical Writer]  ──── Write first draft
   │
[Code Reviewer]  ──── Edit & proofread (reuse as editor)
   │
[Human Gate]  ──── Editor approval
   │
[End]  ──── Final article ready`}
            </pre>
          </div>

          {/* Example 5 */}
          <div className="mt-3 rounded-lg border border-[var(--border)] p-4">
            <h4 className="font-semibold">Example 5: Full Development Team (All Features)</h4>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">Uses all node types: parallel execution, conditions, loops, and human approval.</p>
            <pre className="mt-2 rounded bg-[var(--muted)] p-3 text-xs overflow-auto">
{`[Start]
   │
[PM]  ──── Analyze & plan
   │
[UX Designer]  ──── Design UI spec
   │
[Human Gate]  ──── Approve design?
   │
[Fan Out]  ──── Parallel development
   ├── [Backend Developer]
   ├── [Frontend Developer]
   └── [DevOps Engineer]  ──── CI/CD setup
   │
[Fan In]  ──── Merge all work
   │
[QA Engineer]  ──── Test everything
   │
[Condition]  ──── Tests pass?
   ├── (pass) → [Security Specialist]  ──── Final security audit
   │                    │
   │              [Human Gate]  ──── Release approval
   │                    │
   │                 [End]
   │
   └── (fail) → [Loop]  ──── Fix & retest (max 3)
                   │
            [Backend Developer]`}
            </pre>
            <p className="mt-2 text-xs text-[var(--muted-foreground)]">
              This example uses all 10 default roles and all node types. Build it step by step, save frequently!
            </p>
          </div>

          {/* ── Canvas controls ────── */}
          <h3 className="mt-8 text-lg font-semibold">Canvas Controls</h3>
          <div className="mt-2 space-y-1 text-sm text-[var(--muted-foreground)]">
            <div className="flex gap-3"><strong className="w-32">Pan:</strong> Click and drag on empty canvas area</div>
            <div className="flex gap-3"><strong className="w-32">Zoom:</strong> Mouse scroll wheel or pinch gesture</div>
            <div className="flex gap-3"><strong className="w-32">Select node:</strong> Click on a node</div>
            <div className="flex gap-3"><strong className="w-32">Move node:</strong> Drag a selected node</div>
            <div className="flex gap-3"><strong className="w-32">Connect:</strong> Drag from bottom ● to top ● of another node</div>
            <div className="flex gap-3"><strong className="w-32">Delete:</strong> Select node/edge → press Delete key</div>
            <div className="flex gap-3"><strong className="w-32">Multi-select:</strong> Hold Shift + click multiple nodes</div>
            <div className="flex gap-3"><strong className="w-32">Fit view:</strong> Use the controls at bottom-left corner</div>
            <div className="flex gap-3"><strong className="w-32">MiniMap:</strong> Bottom-right shows overview of the entire graph</div>
          </div>

          {/* ── Validation ─────────── */}
          <h3 className="mt-8 text-lg font-semibold">Validation</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            When you save, the workflow is automatically validated:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-[var(--muted-foreground)] list-disc list-inside">
            <li><strong>Cycle detection</strong> — Ensures no infinite loops in the graph structure</li>
            <li><strong>Disconnected nodes</strong> — Warns if any node has no connections</li>
            <li><strong>Role assignment</strong> — Errors if an Agent node has no role assigned</li>
            <li><strong>Start/End check</strong> — Warns if missing Start or End node</li>
          </ul>

          {/* ── Export / Import ────── */}
          <h3 className="mt-8 text-lg font-semibold">Export / Import</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            Workflows can be exported as JSON and imported into other projects.
            This enables version control (save in git) and sharing across teams.
          </p>
          <pre className="mt-2 rounded bg-[var(--muted)] p-2 text-xs">
{`# Export via CLI
mas workflows export <workflowId> --out=my-workflow.json

# Import via API
POST /api/v1/projects/:projectId/workflows/import
Body: { "name": "Imported WF", "graph": { ... } }`}
          </pre>
        </section>

        {/* ── Runs ────────────────────────── */}
        <section id="runs" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">Runs & Monitoring</h2>

          <h3 className="mt-6 text-lg font-semibold">Execution list</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            Left <strong>Runs</strong> Click menu to see all workflow executions. You can check the status, cost, and token usage.
          </p>

          <h3 className="mt-6 text-lg font-semibold">Execution detail (Run Monitor)</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            Click each run for detailed information:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-[var(--muted-foreground)] list-disc list-inside">
            <li><strong>KPI cards</strong> — Status, duration, cost, token</li>
            <li><strong>Agent execution list</strong> — Click each agent for detailed output</li>
            <li><strong>CoT viewer</strong> — Agent's chain-of-thought output</li>
            <li><strong>LLM call details</strong> — Model, token count, latency</li>
            <li><strong>Auto refresh</strong> — Automatic refresh every 3 seconds while running</li>
          </ul>

          <h3 className="mt-6 text-lg font-semibold">Execution control</h3>
          <ul className="mt-2 space-y-1 text-sm text-[var(--muted-foreground)] list-disc list-inside">
            <li><strong>Cancel</strong> — Cancel running execution</li>
            <li><strong>Pause/Resume</strong> — Temporary pause</li>
            <li><strong>Human Gate</strong> — Approve/reject when waiting for approval</li>
          </ul>

          <h3 className="mt-6 text-lg font-semibold">Monitoring dashboard</h3>
          <p className="text-sm text-[var(--muted-foreground)]">
            <strong>Monitoring</strong> KPI dashboard on the page: total executions, running, completed, failed count, total cost, total tokens.
          </p>
        </section>

        {/* ── Tools ───────────────────────── */}
        <section id="tools" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">Tools</h2>

          <p className="mt-4 text-sm text-[var(--muted-foreground)]">
            Tools that agents can use. 5 built-in tools are provided, and custom tools can also be registered.
          </p>

          <h4 className="mt-4 text-sm font-semibold">Built-in tools</h4>
          <div className="mt-2 space-y-1 text-sm">
            <div className="rounded border border-[var(--border)] p-2"><code>http_request</code> — External API call (GET/POST/PUT/DELETE)</div>
            <div className="rounded border border-[var(--border)] p-2"><code>web_search</code> — Web search</div>
            <div className="rounded border border-[var(--border)] p-2"><code>code_execute</code> — JavaScript code sandbox execution</div>
            <div className="rounded border border-[var(--border)] p-2"><code>file_read</code> — File read</div>
            <div className="rounded border border-[var(--border)] p-2"><code>file_write</code> — File write</div>
          </div>

          <h4 className="mt-4 text-sm font-semibold">Custom tool registration</h4>
          <p className="text-sm text-[var(--muted-foreground)]">
            <strong>Register Tool</strong> Click to add a custom tool. Supports OpenAPI spec, MCP server, and custom function types.
          </p>
        </section>

        {/* ── Settings ────────────────────── */}
        <section id="settings" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">Settings</h2>

          <h3 className="mt-6 text-lg font-semibold">LLM Provider setting</h3>
          <div className="mt-2 space-y-2 text-sm text-[var(--muted-foreground)]">
            <p><strong>Claude CLI (Max)</strong> — API key not required. Uses the Claude Max subscription. Select "Claude CLI (Max)" as the role's provider.</p>
            <p><strong>Anthropic API</strong> — <code>ANTHROPIC_API_KEY</code> Enter in .env file</p>
            <p><strong>OpenAI</strong> — <code>OPENAI_API_KEY</code> Enter in .env file</p>
            <p><strong>Google AI</strong> — <code>GOOGLE_AI_API_KEY</code> Enter in .env file (free)</p>
            <p><strong>Ollama</strong> — Install from ollama.com and run <code>ollama pull llama3</code>. API key not required.</p>
          </div>
        </section>

        {/* ── SDK & CLI ───────────────────── */}
        <section id="sdk" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">SDK & CLI</h2>

          <h3 className="mt-6 text-lg font-semibold">TypeScript SDK</h3>
          <pre className="mt-2 rounded-lg bg-[var(--muted)] p-3 text-xs overflow-auto">
{`import { MASClient, RoleBuilder, WorkflowBuilder } from "@mas/sdk";

const client = new MASClient({ baseUrl: "http://localhost:4000" });
await client.auth.login("admin@mas.io", "admin1234");

// Role definition (Fluent API)
const role = new RoleBuilder("PM Agent")
  .persona("Senior project manager")
  .systemPrompt("Analyze requirements and create tasks")
  .model("claude_cli", "claude_cli")
  .temperature(0.5)
  .build();

// Workflow definition
const workflow = new WorkflowBuilder("Dev Pipeline")
  .addStart("s1")
  .addAgent("pm", roleId, { x: 0, y: 100 })
  .addAgent("dev", devRoleId, { x: 0, y: 200 })
  .addEnd("e1", { x: 0, y: 300 })
  .connect("s1", "pm")
  .connect("pm", "dev")
  .connect("dev", "e1")
  .build();`}
          </pre>

          <h3 className="mt-6 text-lg font-semibold">CLI command</h3>
          <pre className="mt-2 rounded-lg bg-[var(--muted)] p-3 text-xs overflow-auto">
{`# Login
mas login admin@mas.io admin1234

# Set project
mas project <projectId>

# Role list
mas roles list

# Workflow execution
mas workflows run <workflowId>

# Execution result check
mas runs status <runId>

# Workflow export
mas workflows export <workflowId> --out=workflow.json`}
          </pre>
        </section>

        {/* ── FAQ ─────────────────────────── */}
        <section id="faq" className="mb-12">
          <h2 className="text-2xl font-bold border-b border-[var(--border)] pb-2">FAQ</h2>

          <div className="mt-4 space-y-4">
            <div>
              <h4 className="text-sm font-semibold">Q: Can I use it without an API key?</h4>
              <p className="text-sm text-[var(--muted-foreground)]">A: Yes! Select "Claude CLI (Max)" as the provider in role settings. It uses the Claude Max subscription, so no API key is needed. Alternatively, install Ollama to use local models for free.</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Q: Is data lost when the server restarts?</h4>
              <p className="text-sm text-[var(--muted-foreground)]">A: In the current development environment, PGlite (in-memory DB) is used, so data is initialized on restart. When connected to a real PostgreSQL, data is persisted.</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Q: Can I reuse a created team?</h4>
              <p className="text-sm text-[var(--muted-foreground)]">A: Yes! It's the core design philosophy of this platform. Once you create a workflow, you can run it repeatedly by just changing the input. You can also automate it with Webhook/Schedule triggers.</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Q: How can I add a custom role?</h4>
              <p className="text-sm text-[var(--muted-foreground)]">A: Roles → New Role → Enter persona, system prompts, and model settings in each tab → Create Role. You can also clone and modify existing roles.</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">Q: Can I deploy to production?</h4>
              <p className="text-sm text-[var(--muted-foreground)]">A: Yes. Use the provided docker-compose.prod.yml for Docker-based deployment. Connect to PostgreSQL + Redis for data persistence and real-time features.</p>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
}
