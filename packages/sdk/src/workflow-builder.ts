/**
 * Fluent API for building Workflow definitions programmatically.
 *
 * Usage:
 *   const workflow = new WorkflowBuilder("Code Review Pipeline")
 *     .description("Automated code review")
 *     .addStart("start")
 *     .addAgent("pm", pmRoleId, { x: 0, y: 100 })
 *     .addAgent("reviewer", reviewerRoleId, { x: 0, y: 200 })
 *     .addEnd("end", { x: 0, y: 300 })
 *     .connect("start", "pm")
 *     .connect("pm", "reviewer")
 *     .connect("reviewer", "end")
 *     .build();
 */

export interface WorkflowNode {
  id: string;
  type: string;
  roleId?: string;
  config: Record<string, unknown>;
  position: { x: number; y: number };
  label: string;
}

export interface WorkflowEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  condition?: { expression: string; operator: string; value: unknown };
  priority: number;
}

export interface WorkflowSpec {
  name: string;
  description?: string;
  graph: { nodes: WorkflowNode[]; edges: WorkflowEdge[] };
  variables: Record<string, unknown>;
  settings: Record<string, unknown>;
  triggerConfig?: { type: string; config: Record<string, unknown> };
}

let edgeCounter = 0;

export class WorkflowBuilder {
  private spec: WorkflowSpec;

  constructor(name: string) {
    this.spec = {
      name,
      graph: { nodes: [], edges: [] },
      variables: {},
      settings: {},
    };
  }

  description(desc: string) { this.spec.description = desc; return this; }

  // Node builders
  addStart(id: string, position = { x: 250, y: 0 }) {
    this.spec.graph.nodes.push({ id, type: "start", config: {}, position, label: "Start" });
    return this;
  }

  addEnd(id: string, position = { x: 250, y: 500 }) {
    this.spec.graph.nodes.push({ id, type: "end", config: {}, position, label: "End" });
    return this;
  }

  addAgent(id: string, roleId: string, position: { x: number; y: number }, label?: string) {
    this.spec.graph.nodes.push({ id, type: "agent", roleId, config: {}, position, label: label || id });
    return this;
  }

  addCondition(id: string, position: { x: number; y: number }, config: Record<string, unknown> = {}) {
    this.spec.graph.nodes.push({ id, type: "condition", config, position, label: "Condition" });
    return this;
  }

  addHumanGate(id: string, position: { x: number; y: number }, prompt = "Approval required") {
    this.spec.graph.nodes.push({ id, type: "human_gate", config: { prompt }, position, label: "Human Gate" });
    return this;
  }

  addFanOut(id: string, position: { x: number; y: number }) {
    this.spec.graph.nodes.push({ id, type: "fan_out", config: {}, position, label: "Fan Out" });
    return this;
  }

  addFanIn(id: string, position: { x: number; y: number }) {
    this.spec.graph.nodes.push({ id, type: "fan_in", config: {}, position, label: "Fan In" });
    return this;
  }

  addLoop(id: string, position: { x: number; y: number }, maxIterations = 5) {
    this.spec.graph.nodes.push({ id, type: "loop", config: { maxIterations }, position, label: "Loop" });
    return this;
  }

  addSubWorkflow(id: string, workflowId: string, position: { x: number; y: number }) {
    this.spec.graph.nodes.push({ id, type: "sub_workflow", config: { workflowId }, position, label: "Sub-Workflow" });
    return this;
  }

  // Edge builders
  connect(sourceId: string, targetId: string, condition?: { expression: string; operator: string; value: unknown }) {
    this.spec.graph.edges.push({
      id: `edge-${++edgeCounter}`,
      sourceNodeId: sourceId,
      targetNodeId: targetId,
      condition,
      priority: 0,
    });
    return this;
  }

  // Settings
  timeout(ms: number) { this.spec.settings.timeout = ms; return this; }
  maxCost(usd: number) { this.spec.settings.maxCost = usd; return this; }
  variable(key: string, value: unknown) { this.spec.variables[key] = value; return this; }

  webhookTrigger() { this.spec.triggerConfig = { type: "webhook", config: {} }; return this; }
  scheduleTrigger(cron: string) { this.spec.triggerConfig = { type: "schedule", config: { cron } }; return this; }

  build(): WorkflowSpec { return { ...this.spec }; }
}
