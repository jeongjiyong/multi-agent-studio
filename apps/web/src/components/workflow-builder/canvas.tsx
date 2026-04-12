"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import {
  ReactFlow,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
  type Connection,
  type Node,
  type Edge,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AgentNode } from "./nodes/agent-node";
import {
  StartNode,
  EndNode,
  ConditionNode,
  HumanGateNode,
  FanOutNode,
  FanInNode,
  LoopNode,
} from "./nodes/index";
import { NodePalette } from "./node-palette";
import { WorkflowChat } from "./workflow-chat";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";

const nodeTypes = {
  agent: AgentNode,
  start: StartNode,
  end: EndNode,
  condition: ConditionNode,
  humanGate: HumanGateNode,
  fanOut: FanOutNode,
  fanIn: FanInNode,
  loop: LoopNode,
};

let nodeId = 100;
function getNextId() { return `node-${++nodeId}`; }

interface WorkflowCanvasProps {
  workflowId: string;
}

function WorkflowCanvas({ workflowId }: WorkflowCanvasProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [rfInstance, setRfInstance] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [loaded, setLoaded] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [projectId, setProjectId] = useState<string>("");

  // Load workflow from backend
  useEffect(() => {
    async function load() {
      try {
        const wf = await api.get<{ projectId: string; graph: { nodes: Node[]; edges: Edge[] } }>(`/api/v1/workflows/${workflowId}`);
        if (wf.projectId) setProjectId(wf.projectId);
        const graph = wf.graph || { nodes: [], edges: [] };
        if (graph.nodes.length > 0) {
          setNodes(graph.nodes.map((n: Record<string, unknown>) => ({
            id: n.id as string,
            type: n.type as string,
            position: n.position as { x: number; y: number },
            data: { label: (n as Record<string, unknown>).label || n.type, role: (n as Record<string, unknown>).roleId },
          })));
          setEdges(graph.edges.map((e: Record<string, unknown>) => ({
            id: e.id as string,
            source: (e as Record<string, unknown>).sourceNodeId as string,
            target: (e as Record<string, unknown>).targetNodeId as string,
          })));
        } else {
          setNodes([
            { id: "start-1", type: "start", position: { x: 250, y: 0 }, data: { label: "Start" } },
            { id: "end-1", type: "end", position: { x: 250, y: 400 }, data: { label: "End" } },
          ]);
        }
      } catch {
        setNodes([
          { id: "start-1", type: "start", position: { x: 250, y: 0 }, data: { label: "Start" } },
          { id: "end-1", type: "end", position: { x: 250, y: 400 }, data: { label: "End" } },
        ]);
      }
      setLoaded(true);
    }
    load();
  }, [workflowId, setNodes, setEdges]);

  // Save workflow to backend
  const handleSave = useCallback(async () => {
    setSaving(true);
    setStatus("");
    try {
      const graphNodes = nodes.map(n => ({
        id: n.id, type: n.type || "agent",
        roleId: (n.data as Record<string, unknown>)?.role || undefined,
        config: {}, position: n.position, label: (n.data as Record<string, string>)?.label || n.type || "",
      }));
      const graphEdges = edges.map(e => ({
        id: e.id, sourceNodeId: e.source, targetNodeId: e.target, priority: 0,
      }));
      await api.put(`/api/v1/workflows/${workflowId}`, { graph: { nodes: graphNodes, edges: graphEdges } });
      setStatus("Saved!");
      setTimeout(() => setStatus(""), 2000);
    } catch (err) {
      setStatus("Save failed");
    } finally { setSaving(false); }
  }, [nodes, edges, workflowId]);

  const [showRunInput, setShowRunInput] = useState(false);
  const [runInput, setRunInput] = useState("");

  // Run workflow
  const handleRun = useCallback(async (inputData?: Record<string, unknown>) => {
    try {
      await handleSave();
      const run = await api.post<{ id: string }>(`/api/v1/workflows/${workflowId}/runs`, { input: inputData || {} });
      setStatus(`Run started: ${run.id.slice(0, 8)}...`);
      setShowRunInput(false);
      setRunInput("");
    } catch { setStatus("Run failed"); }
  }, [handleSave, workflowId]);

  const onConnect = useCallback((conn: Connection) => setEdges(eds => addEdge(conn, eds)), [setEdges]);

  const onDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData("application/reactflow");
    if (!type || !rfInstance) return;
    const position = (rfInstance as { screenToFlowPosition: (p: { x: number; y: number }) => { x: number; y: number } }).screenToFlowPosition({ x: e.clientX, y: e.clientY });
    setNodes(nds => [...nds, { id: getNextId(), type, position, data: { label: type.charAt(0).toUpperCase() + type.slice(1) } }]);
  }, [rfInstance, setNodes]);

  // Apply graph from chat assistant
  const handleApplyGraph = useCallback((graph: { nodes: Record<string, unknown>[]; edges: Record<string, unknown>[] }) => {
    setNodes(graph.nodes.map((n) => ({
      id: n.id as string,
      type: n.type as string,
      position: n.position as { x: number; y: number },
      data: { label: (n.label as string) || n.type, role: n.roleId },
    })));
    setEdges(graph.edges.map((e) => ({
      id: e.id as string,
      source: e.sourceNodeId as string,
      target: e.targetNodeId as string,
    })));
    setStatus("Graph applied from chat!");
    setTimeout(() => setStatus(""), 3000);
  }, [setNodes, setEdges]);

  // Current graph for chat context
  const currentGraphForChat = {
    nodes: nodes.map(n => ({
      id: n.id, type: n.type, roleId: (n.data as Record<string, unknown>)?.role,
      config: {}, position: n.position, label: (n.data as Record<string, string>)?.label || n.type,
    })),
    edges: edges.map(e => ({ id: e.id, sourceNodeId: e.source, targetNodeId: e.target, priority: 0 })),
  };

  if (!loaded) return <div className="flex items-center justify-center h-64"><p>Loading...</p></div>;

  return (
    <div className="flex h-[calc(100vh-130px)]">
      <NodePalette />
      <div className="flex-1 relative" ref={reactFlowWrapper}>
        <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-2">
          <div className="flex gap-2 items-center">
            {status && <span className="text-xs text-[var(--muted-foreground)]">{status}</span>}
            <Button size="sm" variant="ghost" onClick={() => setShowChat(!showChat)}>
              {showChat ? "Hide Chat" : "💬 AI Assistant"}
            </Button>
            <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button size="sm" onClick={() => setShowRunInput(!showRunInput)}>
              Run ▾
            </Button>
          </div>
          {showRunInput && (
            <div className="w-96 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3 shadow-lg">
              <p className="text-xs font-semibold mb-2">Workflow Input</p>
              <p className="text-xs text-[var(--muted-foreground)] mb-2">
                Enter the task or requirements for agents to work on:
              </p>
              <textarea
                className="w-full rounded border border-[var(--border)] bg-transparent p-2 text-xs min-h-[80px] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                placeholder={"e.g. Create a user management REST API with signup, login, and profile features.\nTech stack: Spring Boot + MongoDB\nDeadline: 2 weeks"}
                value={runInput}
                onChange={(e) => setRunInput(e.target.value)}
              />
              <div className="flex gap-2 mt-2">
                <Button size="sm" onClick={() => {
                  const input = runInput.trim() ? { requirement: runInput.trim() } : {};
                  handleRun(input);
                }}>
                  {runInput.trim() ? "Run with Input" : "Run Empty"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowRunInput(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </div>
        <ReactFlow
          nodes={nodes} edges={edges}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
          onConnect={onConnect} onInit={setRfInstance}
          onDragOver={onDragOver} onDrop={onDrop}
          nodeTypes={nodeTypes} fitView snapToGrid snapGrid={[15, 15]} deleteKeyCode="Delete"
        >
          <Controls />
          <MiniMap nodeStrokeWidth={3} zoomable pannable />
          <Background gap={15} size={1} />
        </ReactFlow>
      </div>
      {showChat && projectId && (
        <div className="w-80">
          <WorkflowChat
            projectId={projectId}
            currentGraph={currentGraphForChat}
            onApplyGraph={handleApplyGraph}
          />
        </div>
      )}
    </div>
  );
}

export function WorkflowBuilder({ workflowId }: { workflowId: string }) {
  return (
    <ReactFlowProvider>
      <WorkflowCanvas workflowId={workflowId} />
    </ReactFlowProvider>
  );
}
